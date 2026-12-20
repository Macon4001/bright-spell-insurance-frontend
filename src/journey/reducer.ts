import { INITIAL_JOURNEY, type AnswersDraft, type Journey, type Policy, type StepId } from './types';

export type JourneyAction =
  | { type: 'SAVE_ANSWERS'; values: Partial<AnswersDraft> }
  | { type: 'SET_STEP'; step: StepId }
  | { type: 'QUOTE_REQUESTED'; quoteId: string; employees: number }
  | { type: 'QUOTE_SUCCEEDED'; quoteId: string; version: number; employees: number; monthlyPence: number }
  | { type: 'QUOTE_FAILED'; quoteId: string; error: string; unpriceable?: boolean }
  | { type: 'RECALC_REQUESTED'; employeesRaw: string; employees: number }
  | {
      type: 'RECALC_SUCCEEDED';
      quoteId: string;
      version: number;
      employees: number;
      monthlyPence: number;
      previousMonthlyPence: number;
    }
  | { type: 'RECALC_FAILED'; quoteId: string; error: string }
  | { type: 'ACCEPT'; at: string }
  | { type: 'WITHDRAW_ACCEPTANCE' }
  | { type: 'PAYMENT_STARTED'; idempotencyKey: string }
  | { type: 'PAYMENT_SUCCEEDED'; paymentId: string; amountPence: number; cardLast4: string; paidAt: string }
  | { type: 'PAYMENT_FAILED'; error: string }
  | { type: 'POLICY_ISSUED'; policy: Policy }
  | { type: 'POLICY_FAILED'; error: string }
  | { type: 'RESET' }
  | { type: 'REPLACE'; journey: Journey };

/** Acceptance is for one exact quote version. Is it still for the latest one? */
export function acceptanceIsCurrent(j: Journey): boolean {
  return (
    !!j.acceptance &&
    !!j.quote &&
    j.quote.status === 'ready' &&
    j.acceptance.quoteId === j.quote.id &&
    j.acceptance.version === j.quote.version
  );
}

export function journeyReducer(state: Journey, action: JourneyAction): Journey {
  switch (action.type) {
    case 'SAVE_ANSWERS': {
      const answers = { ...state.answers, ...action.values };
      const changed = (Object.keys(action.values) as (keyof AnswersDraft)[]).some(
        (k) => state.answers[k] !== answers[k],
      );
      if (!changed) return state;
      // Rule 3: any edit after acceptance clears the acceptance, and we say why.
      return { ...state, answers, acceptance: undefined, reacceptNeeded: state.acceptance ? true : state.reacceptNeeded };
    }

    case 'SET_STEP':
      return state.currentStep === action.step ? state : { ...state, currentStep: action.step };

    case 'QUOTE_REQUESTED': {
      const q = state.quote;
      // Rule 2: no duplicate quotes. Ignore repeat submits while one is in flight or once priced.
      if (q && q.status !== 'failed') return state;
      return {
        ...state,
        quote: {
          // A retry after failure reuses the same id, so the server can't create a second quote.
          id: q?.id ?? action.quoteId,
          version: 0,
          employees: action.employees,
          status: 'generating',
        },
      };
    }

    case 'QUOTE_SUCCEEDED': {
      const q = state.quote;
      if (!q || q.id !== action.quoteId || q.status !== 'generating') return state;
      return {
        ...state,
        quote: {
          ...q,
          version: action.version,
          employees: action.employees,
          monthlyPence: action.monthlyPence,
          status: 'ready',
          error: undefined,
          unpriceable: undefined,
        },
      };
    }

    case 'QUOTE_FAILED': {
      const q = state.quote;
      if (!q || q.id !== action.quoteId || q.status !== 'generating') return state;
      return { ...state, quote: { ...q, status: 'failed', error: action.error, unpriceable: action.unpriceable } };
    }

    case 'RECALC_REQUESTED': {
      const q = state.quote;
      if (!q || q.monthlyPence === undefined) return state;
      if (q.status !== 'ready' && q.status !== 'stale') return state;
      return {
        ...state,
        answers: { ...state.answers, employees: action.employeesRaw },
        // Rule 3: the edit clears any acceptance; the new price must be accepted again.
        acceptance: undefined,
        reacceptNeeded: state.acceptance ? true : state.reacceptNeeded,
        quote: { ...q, status: 'recalculating', error: undefined },
      };
    }

    case 'RECALC_SUCCEEDED': {
      const q = state.quote;
      if (!q || q.id !== action.quoteId || q.status !== 'recalculating' || action.version <= q.version) return state;
      return {
        ...state,
        acceptance: undefined,
        quote: {
          ...q,
          version: action.version,
          previousEmployees: q.employees,
          employees: action.employees,
          previousMonthlyPence: action.previousMonthlyPence,
          monthlyPence: action.monthlyPence,
          status: 'ready',
          error: undefined,
        },
      };
    }

    case 'RECALC_FAILED': {
      const q = state.quote;
      if (!q || q.id !== action.quoteId || q.status !== 'recalculating') return state;
      // Rule 4: keep the corrected answer, keep the old price but mark it out of date.
      return { ...state, acceptance: undefined, quote: { ...q, status: 'stale', error: action.error } };
    }

    case 'ACCEPT': {
      const q = state.quote;
      if (!q || q.status !== 'ready' || q.monthlyPence === undefined) return state;
      if (state.payment?.status === 'succeeded') return state;
      return {
        ...state,
        acceptance: { quoteId: q.id, version: q.version, monthlyPence: q.monthlyPence, acceptedAt: action.at },
        reacceptNeeded: undefined,
      };
    }

    case 'WITHDRAW_ACCEPTANCE':
      if (state.payment?.status === 'processing' || state.payment?.status === 'succeeded') return state;
      return state.acceptance ? { ...state, acceptance: undefined } : state;

    case 'PAYMENT_STARTED': {
      if (!acceptanceIsCurrent(state)) return state;
      const q = state.quote!;
      const p = state.payment;
      // Rule 6: double clicks are ignored; a paid quote is never charged again.
      if (p?.status === 'processing' || p?.status === 'succeeded') return state;
      const sameVersion = p && p.quoteId === q.id && p.quoteVersion === q.version;
      return {
        ...state,
        payment: {
          // Retries for the same accepted quote reuse the key, so the provider charges at most once.
          idempotencyKey: sameVersion ? p.idempotencyKey : action.idempotencyKey,
          quoteId: q.id,
          quoteVersion: q.version,
          status: 'processing',
        },
      };
    }

    case 'PAYMENT_SUCCEEDED': {
      const p = state.payment;
      if (!p || p.status !== 'processing') return state;
      return {
        ...state,
        payment: {
          ...p,
          status: 'succeeded',
          error: undefined,
          paymentId: action.paymentId,
          amountPence: action.amountPence,
          cardLast4: action.cardLast4,
          paidAt: action.paidAt,
        },
      };
    }

    case 'PAYMENT_FAILED': {
      const p = state.payment;
      if (!p || p.status !== 'processing') return state;
      return { ...state, payment: { ...p, status: 'failed', error: action.error } };
    }

    case 'POLICY_ISSUED':
      if (state.payment?.status !== 'succeeded' || state.policy) return state;
      return { ...state, policy: action.policy, policyError: undefined, currentStep: 'confirmation' };

    case 'POLICY_FAILED':
      return { ...state, policyError: action.error };

    case 'RESET':
      return INITIAL_JOURNEY;

    case 'REPLACE':
      return action.journey;
  }
}
