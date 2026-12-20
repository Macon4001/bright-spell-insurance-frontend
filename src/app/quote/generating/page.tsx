'use client';

import { useEffect } from 'react';
import { ActionRow, Button, ButtonLink, DetailRows, Masthead, Notice, PageHeading, Paper, Standfirst, WarningIcon } from '@/components/ui';
import { COVER } from '@/data/fixtures';
import { formatMoney } from '@/lib/format';
import { STEP_PATHS } from '@/journey/selectors';
import { useStep } from '@/journey/useStep';

export default function GeneratingPage() {
  const { state, ops, reachable } = useStep('generating');
  const status = state.quote?.status;

  // Resume after a reload: the quote id is saved, so this repeats the same request and can't create a duplicate.
  useEffect(() => {
    if (reachable && status === 'generating') void ops.requestQuote();
  }, [reachable, status, ops]);

  if (!reachable || !state.quote) return null;
  const a = state.answers;
  const failed = status === 'failed';

  return (
    <div className="mx-auto max-w-3xl">
      <Paper className="px-5 py-7 sm:px-12 sm:py-12">
        <Masthead left={failed ? 'Delayed edition' : 'Going to press'} right={a.businessName} />

        {!failed ? (
          <>
            <PageHeading>Working out your price</PageHeading>
            <Standfirst>This usually takes a couple of seconds. Your answers are saved, so you can leave and come back.</Standfirst>
            <div className="mt-8 h-1.5 overflow-hidden bg-haze" aria-hidden="true">
              <div className="press-line h-full w-2/5 bg-action" />
            </div>
            <p role="status" aria-live="polite" className="label-caps mt-3 text-ink-soft">
              Pricing your cover…
            </p>
          </>
        ) : (
          <>
            <PageHeading>We couldn&rsquo;t work out your price</PageHeading>
            <Notice tone="warning" role="alert" icon={<WarningIcon />} title={state.quote.error} className="mt-6">
              <p>
                {state.quote.unpriceable
                  ? 'Change your answer and we’ll try again.'
                  : 'Nothing you entered has been lost. Trying again uses the same quote, so you won’t end up with two.'}
              </p>
            </Notice>
            <ActionRow>
              {state.quote.unpriceable ? (
                <ButtonLink href={`${STEP_PATHS.details}?from=summary`} variant="primary">
                  Change your answers
                </ButtonLink>
              ) : (
                <Button onClick={() => void ops.requestQuote()}>Try again</Button>
              )}
              <ButtonLink href={STEP_PATHS.summary}>Back to your answers</ButtonLink>
            </ActionRow>
          </>
        )}

        <h2 className="mt-10 text-2xl">What we&rsquo;re pricing</h2>
        <DetailRows
          className="mt-2"
          rows={[
            { label: 'Business', value: `${a.businessName}, ${a.activity}` },
            { label: 'Employees', value: a.employees },
            { label: 'Public liability', value: `Up to ${formatMoney(COVER.publicLiabilityLimitPence)}` },
            { label: 'Business equipment', value: `${formatMoney(COVER.equipmentCoverPence)} of cover` },
          ]}
        />
      </Paper>
    </div>
  );
}
