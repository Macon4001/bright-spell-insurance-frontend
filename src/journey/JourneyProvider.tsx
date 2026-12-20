'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useSyncExternalStore } from 'react';
import { TODAY } from '@/data/fixtures';
import { useDemo } from '@/demo/DemoProvider';
import { newId } from '@/lib/format';
import { ServiceError, generateQuote, issuePolicy, recalculateQuote, takePayment, type CardDetails } from '@/services';
import type { JourneyAction } from './reducer';
import { employeesError, employeesNeedReferral } from './schemas';
import { canCheckout, questionnaireComplete, ratingAnswers } from './selectors';
import { journeyStore } from './store';
import type { AnswersDraft, Journey } from './types';

export { JOURNEY_STORAGE_KEY } from './store';

/** Timestamps use the demo's fixed "today" with the real time of day. */
const demoNow = () => `${TODAY}T${new Date().toISOString().slice(11)}`;

const messageFrom = (err: unknown, fallback: string) => (err instanceof ServiceError ? err.message : fallback);

type Ops = {
  saveAnswers: (values: Partial<AnswersDraft>) => void;
  /** Start (or retry) quote generation. Safe to call repeatedly: at most one request is in flight. */
  requestQuote: () => Promise<void>;
  /** Change the employee count from the review page and reprice. Returns false if nothing changed. */
  changeEmployees: (raw: string) => Promise<boolean>;
  retryRecalculation: () => Promise<void>;
  accept: () => void;
  pay: (card: CardDetails) => Promise<void>;
  finishPolicy: () => Promise<void>;
  startOver: () => void;
};

type JourneyContextValue = { state: Journey; dispatch: React.Dispatch<JourneyAction>; ops: Ops };

const JourneyContext = createContext<JourneyContextValue | null>(null);

const dispatch: React.Dispatch<JourneyAction> = (action) => journeyStore.dispatch(action);

/** The latest journey, for async operations: always current, even mid-click. */
const latest = () => journeyStore.getState();

/**
 * Provides the saved journey. Until it has loaded in the browser (on the server, and during
 * hydration) this renders `fallback`, a stable placeholder, instead of the pages: nothing reads
 * localStorage or window while rendering.
 */
export function JourneyProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const demo = useDemo();
  const state = useSyncExternalStore(journeyStore.subscribe, journeyStore.getSnapshot, journeyStore.getServerSnapshot);

  // Guards against double submits.
  const inFlight = useRef({ quote: false, recalc: false, payment: false, policy: false });

  /** Apply an action at once, so a second click in the same tick sees the new state. */
  const act = useCallback((action: JourneyAction) => journeyStore.dispatch(action), []);

  const requestQuote = useCallback(async () => {
    const s = latest();
    if (inFlight.current.quote || !questionnaireComplete(s)) return;
    if (s.quote && s.quote.status !== 'generating' && s.quote.status !== 'failed') return;

    const answers = ratingAnswers(s.answers);
    act({ type: 'QUOTE_REQUESTED', quoteId: s.quote?.id ?? newId('quote'), employees: answers.employees });
    const quoteId = latest().quote!.id;

    inFlight.current.quote = true;
    try {
      const quote = await generateQuote(quoteId, answers, { fail: demo.consume('quote') });
      act({
        type: 'QUOTE_SUCCEEDED',
        quoteId,
        version: quote.version,
        employees: quote.employees,
        monthlyPence: quote.monthlyPence,
      });
    } catch (err) {
      act({
        type: 'QUOTE_FAILED',
        quoteId,
        error: messageFrom(err, "We couldn't work out your price just now. Your answers are saved."),
        unpriceable: err instanceof ServiceError && err.code === 'UNPRICEABLE',
      });
    } finally {
      inFlight.current.quote = false;
    }
  }, [act, demo]);

  const recalc = useCallback(
    async (employeesRaw: string) => {
      const s = latest();
      const q = s.quote;
      if (inFlight.current.recalc || !q || q.monthlyPence === undefined) return;
      if (q.status !== 'ready' && q.status !== 'stale') return;
      const employees = Number(employeesRaw.trim());

      act({ type: 'RECALC_REQUESTED', employeesRaw, employees });
      inFlight.current.recalc = true;
      try {
        const answers = ratingAnswers({ ...s.answers, employees: employeesRaw });
        const result = await recalculateQuote(q.id, q.version, q.monthlyPence, answers, {
          fail: demo.consume('recalc'),
        });
        act({
          type: 'RECALC_SUCCEEDED',
          quoteId: q.id,
          version: result.version,
          employees: result.employees,
          monthlyPence: result.monthlyPence,
          previousMonthlyPence: result.previousMonthlyPence ?? q.monthlyPence,
        });
      } catch (err) {
        act({
          type: 'RECALC_FAILED',
          quoteId: q.id,
          error: messageFrom(err, "We couldn't update your price just now. Your change is saved."),
        });
      } finally {
        inFlight.current.recalc = false;
      }
    },
    [act, demo],
  );

  const changeEmployees = useCallback(
    async (raw: string) => {
      const s = latest();
      if (employeesError(raw) || employeesNeedReferral(raw)) return false;
      const q = s.quote;
      // Same count and the price is current: nothing to do.
      if (
        q &&
        q.status === 'ready' &&
        Number(raw.trim()) === q.employees &&
        raw.trim() === s.answers.employees.trim()
      ) {
        return false;
      }
      await recalc(raw.trim());
      return true;
    },
    [recalc],
  );

  const retryRecalculation = useCallback(() => recalc(latest().answers.employees.trim()), [recalc]);

  const finishPolicy = useCallback(async () => {
    const s = latest();
    const p = s.payment;
    const q = s.quote;
    if (inFlight.current.policy || s.policy || p?.status !== 'succeeded' || !p.paymentId || !q?.monthlyPence) return;
    inFlight.current.policy = true;
    try {
      const policy = await issuePolicy({
        paymentId: p.paymentId,
        quoteId: q.id,
        quoteVersion: p.quoteVersion,
        employees: q.employees,
        monthlyPence: q.monthlyPence,
        startDate: s.answers.startDate,
      });
      act({ type: 'POLICY_ISSUED', policy });
    } catch (err) {
      act({
        type: 'POLICY_FAILED',
        error: messageFrom(err, "Your payment went through, but we couldn't finish setting up your policy. Try again."),
      });
    } finally {
      inFlight.current.policy = false;
    }
  }, [act]);

  const pay = useCallback(
    async (card: CardDetails) => {
      const s = latest();
      if (inFlight.current.payment || !canCheckout(s)) return;
      if (s.payment?.status === 'processing' || s.payment?.status === 'succeeded') return;

      act({ type: 'PAYMENT_STARTED', idempotencyKey: newId('pay') });
      const after = latest();
      const payment = after.payment!;
      const q = after.quote!;

      inFlight.current.payment = true;
      try {
        const result = await takePayment(
          {
            idempotencyKey: payment.idempotencyKey,
            quoteId: q.id,
            quoteVersion: q.version,
            employees: q.employees,
            amountPence: q.monthlyPence!,
            card,
          },
          { fail: demo.consume('payment') },
        );
        act({
          type: 'PAYMENT_SUCCEEDED',
          paymentId: result.id,
          amountPence: result.amountPence,
          cardLast4: result.cardLast4,
          paidAt: result.paidAt,
        });
      } catch (err) {
        act({
          type: 'PAYMENT_FAILED',
          error: messageFrom(err, "Your payment didn't go through. You haven't been charged."),
        });
        return;
      } finally {
        inFlight.current.payment = false;
      }
      await finishPolicy();
    },
    [act, demo, finishPolicy],
  );

  const ops = useMemo<Ops>(
    () => ({
      saveAnswers: (values) => act({ type: 'SAVE_ANSWERS', values }),
      requestQuote,
      changeEmployees,
      retryRecalculation,
      accept: () => act({ type: 'ACCEPT', at: demoNow() }),
      pay,
      finishPolicy,
      startOver: () => {
        journeyStore.reset();
        demo.clear();
      },
    }),
    [act, requestQuote, changeEmployees, retryRecalculation, pay, finishPolicy, demo],
  );

  // Only read once the journey has loaded: the fallback renders until then.
  const value = useMemo(() => ({ state: state as Journey, dispatch, ops }), [state, ops]);
  if (state === null) return fallback;
  return <JourneyContext value={value}>{children}</JourneyContext>;
}

export function useJourney() {
  const ctx = useContext(JourneyContext);
  if (!ctx) throw new Error('useJourney must be used inside JourneyProvider');
  return ctx;
}
