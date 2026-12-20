'use client';

import { CoverSummary } from '@/components/CoverSummary';
import { PressureChart } from '@/components/PressureChart';
import { Badge, Button, CheckIcon, DetailRows, Paper } from '@/components/ui';
import { CHECKOUT, TODAY } from '@/data/fixtures';
import { formatDate, formatMoney, formatWeekdayDate } from '@/lib/format';
import { useStartOver } from '@/journey/useStartOver';
import { useStep } from '@/journey/useStep';
import { useEffect, useRef } from 'react';

export default function ConfirmationPage() {
  const { state, reachable } = useStep('confirmation');
  const startOver = useStartOver();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const policy = state.policy;
  const payment = state.payment;

  // "Save as PDF" names the file after the page title, so name it after the policy.
  const reference = policy?.reference;
  useEffect(() => {
    if (!reference) return;
    const before = document.title;
    document.title = `Bright Spell policy ${reference}`;
    return () => {
      document.title = before;
    };
  }, [reference]);
  if (!reachable && !policy) return null;
  if (!policy || !payment) return null;

  const a = state.answers;
  const remaining = CHECKOUT.instalments - 1;

  return (
    <div className="mx-auto max-w-4xl">
      {/* On paper the celebration gives way to a plain document heading. */}
      <div className="hidden print:block">
        <div className="flex items-baseline justify-between gap-6 border-b-2 border-ink pb-3">
          <p className="font-display text-3xl">Policy schedule</p>
          <p className="label-caps text-right">
            Issued {formatDate(TODAY)}
            <br />
            Policy {policy.reference}
          </p>
        </div>
        <p className="mt-2 text-base">
          {a.businessName}: public liability and business equipment cover, active from {formatDate(policy.coverStart)}.
        </p>
      </div>

      <div className="text-center text-paper print:hidden">
        {/* The sun sits right above this headline: a deep-sky band under the kicker and a tight dark
            halo round the headline keep white text readable against its white glow. */}
        <p className="label-caps inline-block border-y border-sun bg-ink/55 px-6 py-2 !font-semibold backdrop-blur-sm">
          Stop press · {formatWeekdayDate(TODAY)}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-5 text-[2.6rem] [text-shadow:0_1px_2px_rgb(14_34_53/0.6),0_2px_24px_rgb(14_34_53/0.5)] sm:text-7xl"
        >
          Clear skies ahead, {a.businessName}.
        </h1>
      </div>

      <Paper className="mx-auto mt-8 max-w-3xl px-5 py-7 sm:px-12 sm:py-10 print:hidden">
        <p className="text-xl">
          You&rsquo;re covered from {policy.coverStart === TODAY ? 'today' : formatDate(policy.coverStart)}. Your policy
          is active.{' '}
          <span className="italic text-ink-soft">
            Your policy documents are ready below: print them or save them as a PDF.
          </span>
        </p>
      </Paper>

      <Paper
        as="article"
        aria-labelledby="policy-title"
        className="receipt-edge print-sheet mx-auto mt-6 max-w-3xl px-5 pt-7 sm:px-12 sm:pt-10 print:mt-5 print:pt-0"
      >
        <div className="rule-double flex flex-wrap items-baseline justify-between gap-3 border-b border-rule-strong pt-2 pb-3">
          <h2 id="policy-title" className="text-3xl sm:text-4xl print:text-2xl">
            Your policy
          </h2>
          <span className="label-caps print:hidden">Edition no. {policy.reference}</span>
        </div>
        <DetailRows
          rows={[
            { label: 'Policy reference', value: <span className="figures text-2xl">{policy.reference}</span> },
            {
              label: 'Status',
              value: (
                <Badge tone="covered" icon={<CheckIcon />}>
                  Active
                </Badge>
              ),
            },
            {
              label: 'Policyholder',
              value: `${a.businessName}, ${a.addressLine1}, ${a.town}, ${a.postcode.toUpperCase()}`,
            },
            { label: 'Employees', value: String(policy.employees) },
          ]}
        />
        <CoverSummary start={policy.coverStart} end={policy.coverEnd} covered />
        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-rule-strong pt-4">
          <span className="label-caps">Per month</span>
          <span className="font-display text-5xl print:text-3xl">{formatMoney(policy.monthlyPence)}</span>
        </div>
      </Paper>

      <Paper
        as="section"
        aria-labelledby="receipt-title"
        className="print-sheet mx-auto mt-6 max-w-3xl px-5 py-7 sm:px-12 sm:py-10 print:mt-2 print:py-0"
      >
        <div className="rule-double border-b border-rule-strong pt-2 pb-3">
          <h2 id="receipt-title" className="text-3xl print:text-2xl">
            Payment receipt
          </h2>
        </div>
        <DetailRows
          rows={[
            {
              label: 'Paid today',
              value: `${formatMoney(payment.amountPence ?? policy.monthlyPence)} on ${formatDate(TODAY)}`,
            },
            { label: 'Card', value: `Card ending ${payment.cardLast4}` },
            { label: 'Payment reference', value: <span className="figures">{payment.paymentId}</span> },
            {
              label: 'Still to pay',
              value: `${remaining} monthly payments of ${formatMoney(policy.monthlyPence)}`,
            },
            { label: 'Total for the year', value: formatMoney(policy.monthlyPence * CHECKOUT.instalments) },
            { label: 'Fees', value: 'None' },
          ]}
        />
      </Paper>

      <p className="mt-4 hidden border-t border-rule pt-2 text-xs text-ink-soft print:block">
        A demonstration policy from the Bright Spell prototype. No real insurance cover is in place and no real payment
        was taken. Policy {policy.reference}, issued {formatDate(TODAY)}.
      </p>

      {/* After the policy and receipt, which are what they came for; left out of the printout. */}
      <PressureChart size="large" className="no-print mx-auto mt-6 max-w-3xl" />

      <div className="no-print mx-auto mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row">
        <Button variant="ink" onClick={() => window.print()} className="sm:flex-1">
          Print your policy
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={() => startOver()}>
          Start a new quote
        </Button>
      </div>
    </div>
  );
}
