'use client';

import { useRef, useState } from 'react';
import { CoverSummary } from '@/components/CoverSummary';
import { PressureChart } from '@/components/PressureChart';
import { EDITABLE_ANSWERS, EditAnswersDialog, type EditAnswersHandle } from '@/components/EditAnswersDialog';
import { StepColumns } from '@/components/QuoteStep';
import {
  Badge,
  Button,
  InfoIcon,
  ButtonLink,
  ClockIcon,
  DetailRows,
  Masthead,
  Notice,
  PageHeading,
  Paper,
  Spinner,
  WarningIcon,
  cx,
} from '@/components/ui';
import { CHECKOUT, TODAY } from '@/data/fixtures';
import { formatDate, formatMoney } from '@/lib/format';
import {
  STEP_PATHS,
  checkoutBlockReason,
  coverDates,
  premisesLabel,
  priceChangeExplanation,
} from '@/journey/selectors';
import { parseMoneyToPence } from '@/journey/schemas';
import type { AnswersDraft } from '@/journey/types';
import { useStep } from '@/journey/useStep';

export default function ReviewPage() {
  const { state, ops, reachable } = useStep('review');
  const editRef = useRef<EditAnswersHandle>(null);
  const [notice, setNotice] = useState<string>();

  if (!reachable || !state.quote || state.quote.monthlyPence === undefined) return null;

  const q = state.quote;
  const price = q.monthlyPence!;
  const a = state.answers;
  const dates = coverDates(a);
  const explanation = priceChangeExplanation(state);
  const recalculated = q.status === 'ready' && q.previousMonthlyPence !== undefined;
  const blocked = checkoutBlockReason(state);
  const canContinue = q.status === 'ready';
  const turnover = parseMoneyToPence(a.turnover);

  const onSave = async (next: AnswersDraft) => {
    setNotice(undefined);
    // Details that don't affect the price are saved straight away. The employee count goes
    // through the recalculation, which saves it, reprices, and explains the change.
    const details: Partial<AnswersDraft> = {};
    for (const key of EDITABLE_ANSWERS) {
      if (key !== 'employees' && next[key] !== a[key]) Object.assign(details, { [key]: next[key] });
    }
    const detailsChanged = Object.keys(details).length > 0;
    if (detailsChanged) ops.saveAnswers(details);
    const repriced = await ops.changeEmployees(next.employees);
    if (!repriced) {
      setNotice(
        detailsChanged
          ? 'Your details are updated. Your price hasn’t changed.'
          : 'Nothing changed. Your quote is as it was.',
      );
    }
  };

  // One live region announces every price change, so screen-reader users hear the result.
  const liveMessage =
    q.status === 'recalculating'
      ? `Updating your price for ${a.employees.trim()} employees.`
      : q.status === 'stale'
        ? `We couldn't update your price. Your price of ${formatMoney(price)} is out of date.`
        : (notice ?? (recalculated ? `Your price is now ${formatMoney(price)} a month. ${explanation}` : ''));

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>
      <StepColumns
        aside={
          <Paper as="aside" className="px-6 py-7 sm:px-8 sm:py-8" aria-labelledby="covered-title">
            <Masthead left="The detailed forecast" />
            <h2 id="covered-title" className="mt-5 text-3xl">
              What you&rsquo;re covered for
            </h2>
            <p className="mt-2 italic text-ink-soft">The same whatever you change below.</p>
            <CoverSummary start={dates.start} end={dates.end} />

            <h2 className="mt-8 text-3xl">What we priced</h2>
            <p className="mt-2 italic text-ink-soft">From what you told us.</p>
            <DetailRows
              rows={[
                { label: 'Business', value: a.businessName },
                { label: 'Activity', value: a.activity },
                { label: 'Premises', value: premisesLabel(a.premises) },
                {
                  label: 'Employees',
                  value: (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {a.employees.trim()}
                      {q.status === 'stale' && (
                        <Badge tone="review" icon={<ClockIcon />}>
                          Not priced yet
                        </Badge>
                      )}
                    </span>
                  ),
                },
                { label: 'Turnover', value: turnover !== undefined ? formatMoney(turnover) : a.turnover },
                { label: 'Claims, last 5 years', value: 'None' },
              ]}
            />
          </Paper>
        }
      >
        <Paper className="receipt-edge px-5 pt-7 sm:px-10 sm:pt-10">
          <Masthead
            left={recalculated ? 'Revised · your price, updated' : 'Breaking · your price is in'}
            right={`Quote version ${q.version}`}
          />
          <PageHeading className="!text-2xl sm:!text-3xl">Your quote for {a.businessName}</PageHeading>

          {/* The price */}
          <div className={cx('mt-6', q.status !== 'ready' && 'opacity-70')}>
            <p className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <span
                className={cx(
                  'font-display text-[4.5rem] leading-none tracking-tight sm:text-[6.5rem]',
                  q.status === 'stale' && 'line-through decoration-2',
                )}
              >
                {formatMoney(price)}
              </span>
              <span className="label-caps pb-2 text-xl">a month</span>
            </p>
            {q.status === 'stale' && (
              <p className="mt-3">
                <Badge tone="review" icon={<ClockIcon />}>
                  Out of date
                </Badge>{' '}
                <span className="italic text-ink-soft">This price was for {q.employees} employees.</span>
              </p>
            )}
            {recalculated && (
              <p className="mt-3 flex flex-wrap items-center gap-3 text-xl">
                <span className="text-ink-soft">
                  <span className="sr-only">Previous price: </span>
                  <s>{formatMoney(q.previousMonthlyPence!)}</s> a month before
                </span>
                <Badge tone="info">Updated</Badge>
              </p>
            )}
          </div>

          {q.status === 'recalculating' && (
            <Notice
              tone="info"
              className="mt-6"
              title={
                <span className="inline-flex items-center gap-3">
                  <Spinner /> Updating your price for {a.employees.trim()} employees…
                </span>
              }
            >
              <p>Your cover stays the same. This takes a couple of seconds.</p>
            </Notice>
          )}

          {recalculated && explanation && (
            <Notice tone="info" className="mt-6" title={explanation}>
              <p className="text-ink-soft">
                Was {formatMoney(q.previousMonthlyPence!)} a month for {q.previousEmployees} employees. Now{' '}
                {formatMoney(price)} a month for {q.employees} employees.
              </p>
            </Notice>
          )}

          {q.status === 'stale' && (
            <Notice tone="warning" className="mt-6" icon={<WarningIcon />} title="We couldn’t update your price">
              <p>
                {q.error} You told us you have {a.employees.trim()} employees, and we&rsquo;ve kept that. You
                can&rsquo;t buy until we&rsquo;ve updated the price.
              </p>
              <div className="mt-4">
                <Button onClick={() => void ops.retryRecalculation()}>Try again</Button>
              </div>
            </Notice>
          )}

          {notice && q.status === 'ready' && <Notice tone="info" className="mt-6" title={notice} />}

          {state.reacceptNeeded && q.status === 'ready' && (
            <Notice
              tone="info"
              role="status"
              className="mt-6"
              icon={<InfoIcon className="text-action" />}
              title="You changed your details, so please check and accept your quote again."
            />
          )}

          <p className="mt-6 text-lg text-ink-soft">
            Cover from {dates.start === TODAY ? 'today, ' : ''}
            {formatDate(dates.start)}. {CHECKOUT.instalments} monthly payments, no fees.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {canContinue ? (
              <ButtonLink href={STEP_PATHS.accept} variant="primary">
                Continue to buy
              </ButtonLink>
            ) : (
              <Button disabled aria-describedby="buy-blocked">
                Continue to buy
              </Button>
            )}
            <Button variant="secondary" onClick={() => editRef.current?.open()} disabled={q.status === 'recalculating'}>
              Change your answers
            </Button>
          </div>
          {!canContinue && blocked && (
            <p id="buy-blocked" className="mt-3 flex items-center gap-2 italic text-ink-soft">
              <ClockIcon /> {blocked}
            </p>
          )}
          <p className="mt-4 italic text-ink-soft">
            Spotted a mistake? Change your answers here; you won&rsquo;t lose anything.
          </p>
        </Paper>
        {/* Under the price, at the sidebar's height, so it never competes with it. */}
        <PressureChart />
      </StepColumns>

      <EditAnswersDialog ref={editRef} answers={a} onSave={(next) => void onSave(next)} />
    </>
  );
}
