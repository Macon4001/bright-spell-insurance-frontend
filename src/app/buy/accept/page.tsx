'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CoverSummary } from '@/components/CoverSummary';
import {
  ActionRow,
  Badge,
  Button,
  ButtonLink,
  CheckIcon,
  Checkbox,
  ClockIcon,
  DetailRows,
  ErrorSummary,
  InfoIcon,
  Masthead,
  Notice,
  PageHeading,
  Paper,
  Standfirst,
} from '@/components/ui';
import { CHECKOUT, TODAY } from '@/data/fixtures';
import { formatDate, formatMoney } from '@/lib/format';
import { STEP_PATHS, acceptanceIsCurrent, coverDates, premisesLabel } from '@/journey/selectors';
import { useStep } from '@/journey/useStep';

export default function AcceptPage() {
  const { state, ops, reachable } = useStep('accept');
  const router = useRouter();
  const alreadyAccepted = acceptanceIsCurrent(state);
  const [agreed, setAgreed] = useState(alreadyAccepted);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();

  if (!reachable || !state.quote || state.quote.monthlyPence === undefined) return null;
  const q = state.quote;
  const a = state.answers;
  const monthly = q.monthlyPence!;
  const total = monthly * CHECKOUT.instalments;
  const dates = coverDates(a);
  const priceIsCurrent = q.status === 'ready';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setAttempt((n) => n + 1);
    if (!agreed) {
      setError('Tick the box to accept this quote before you pay.');
      return;
    }
    setError(undefined);
    ops.accept();
    router.push(STEP_PATHS.checkout);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Paper className="px-5 py-7 sm:px-12 sm:py-12">
        <Masthead left="Final proof · accept your quote" right={`Quote version ${q.version}`} />
        <PageHeading>Check and accept your quote</PageHeading>
        <Standfirst>
          {formatMoney(monthly)} a month for {a.businessName}. This is everything you&rsquo;re agreeing to, in one place.
        </Standfirst>

        {state.reacceptNeeded && priceIsCurrent && (
          <Notice
            tone="info"
            role="status"
            className="mt-6"
            icon={<InfoIcon className="text-action" />}
            title="You changed your details, so please check and accept your quote again."
          />
        )}

        {!priceIsCurrent ? (
          <Notice tone="warning" role="alert" className="mt-8" icon={<ClockIcon />} title="Your price is out of date">
            <p>We need to update your price before you can accept it.</p>
            <div className="mt-4">
              <ButtonLink href={STEP_PATHS.review} variant="primary">
                Back to your quote
              </ButtonLink>
            </div>
          </Notice>
        ) : (
          <form noValidate onSubmit={submit}>
            <ErrorSummary key={attempt} errors={{ accept: error }} />

            <section aria-labelledby="price-title" className="mt-10">
              <h2 id="price-title" className="border-b border-rule-strong pb-2 text-2xl">
                Your price and payments
              </h2>
              <DetailRows
                rows={[
                  {
                    label: 'Monthly price',
                    value: (
                      <span className="inline-flex flex-wrap items-center gap-3">
                        <span className="text-2xl">{formatMoney(monthly)} a month</span>
                        {alreadyAccepted && (
                          <Badge tone="covered" icon={<CheckIcon />}>
                            Accepted
                          </Badge>
                        )}
                      </span>
                    ),
                  },
                  {
                    label: 'Payment schedule',
                    value: `${CHECKOUT.instalments} equal monthly payments of ${formatMoney(monthly)}`,
                  },
                  { label: 'Total for the year', value: formatMoney(total) },
                  { label: 'Due today', value: `${formatMoney(monthly)}, the first payment (${formatDate(TODAY)})` },
                  {
                    label: 'Fees',
                    value: CHECKOUT.additionalFeesPence === 0 ? 'No additional fees' : formatMoney(CHECKOUT.additionalFeesPence),
                  },
                ]}
              />
            </section>

            <section aria-labelledby="cover-title" className="mt-10">
              <h2 id="cover-title" className="border-b border-rule-strong pb-2 text-2xl">
                Your cover
              </h2>
              <CoverSummary start={dates.start} end={dates.end} />
            </section>

            <section aria-labelledby="business-title" className="mt-10">
              <h2 id="business-title" className="border-b border-rule-strong pb-2 text-2xl">
                Your business
              </h2>
              <DetailRows
                rows={[
                  { label: 'Business', value: a.businessName },
                  { label: 'Address', value: `${a.addressLine1}, ${a.town}, ${a.postcode.toUpperCase()}` },
                  { label: 'Contact', value: `${a.contactName}, ${a.email}` },
                  { label: 'Premises', value: premisesLabel(a.premises) },
                  { label: 'Employees', value: a.employees.trim() },
                ]}
              />
              <p className="mt-3 italic text-ink-soft">
                Something wrong? <a href={STEP_PATHS.review} className="text-action underline underline-offset-4">Go back to your quote</a> to
                change it.
              </p>
            </section>

            <div className="mt-10 border-t-2 border-ink pt-6" id="field-accept">
              <Checkbox id="accept-quote" checked={agreed} onChange={setAgreed} error={error}>
                I&rsquo;ve checked these details and I accept this quote: {formatMoney(monthly)} a month for{' '}
                {CHECKOUT.instalments} months, {formatDate(dates.start)} to {formatDate(dates.end)}.
              </Checkbox>
            </div>

            <ActionRow caption="Next: payment">
              <Button type="submit">Accept and continue to payment</Button>
              <ButtonLink href={STEP_PATHS.review}>Back</ButtonLink>
            </ActionRow>
          </form>
        )}
      </Paper>
    </div>
  );
}
