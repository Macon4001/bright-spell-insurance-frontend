'use client';

import { useEffect, useState } from 'react';
import { PressureChart } from '@/components/PressureChart';
import { StepColumns } from '@/components/QuoteStep';
import {
  ActionRow,
  Button,
  ButtonLink,
  ErrorSummary,
  ForecastBox,
  Masthead,
  Notice,
  PageHeading,
  Paper,
  Spinner,
  Standfirst,
  TextField,
  WarningIcon,
} from '@/components/ui';
import { CHECKOUT, TEST_CARDS, TODAY } from '@/data/fixtures';
import { FILL_CARD_EVENT } from '@/demo/DemoControls';
import { formatMoney } from '@/lib/format';
import { STEP_PATHS } from '@/journey/selectors';
import { useStep } from '@/journey/useStep';
import type { CardDetails } from '@/services';

type CardErrors = Partial<Record<keyof CardDetails, string>>;

const digits = (s: string) => s.replace(/\D/g, '');
/** The Luhn check every real card number passes: catches a mistyped digit before paying. */
function luhn(number: string) {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let d = Number(number[number.length - 1 - i]);
    if (i % 2 === 1) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

/** 4242424242424242 → "4242 4242 4242 4242". */
const formatCardNumber = (s: string) =>
  digits(s)
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

/** 1228 → "12 / 28". A first digit above 1 can only be a single-digit month, so 4 → "04". */
const formatExpiry = (s: string) => {
  let d = digits(s).slice(0, 4);
  if (/^[2-9]/.test(d)) d = `0${d}`.slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
};

const FORMATTERS: Partial<Record<keyof CardDetails, (s: string) => string>> = {
  number: formatCardNumber,
  expiry: formatExpiry,
  cvc: (s) => digits(s).slice(0, 4),
};

/**
 * Reformatting moves the caret to the end. Put it back after the same number of digits it had
 * before, so editing in the middle of a card number doesn't throw the cursor around.
 */
function restoreCaret(input: HTMLInputElement, raw: string, formatted: string) {
  const caret = input.selectionStart ?? raw.length;
  const digitsBefore = digits(raw.slice(0, caret)).length;
  let pos = 0;
  for (let seen = 0; pos < formatted.length && seen < digitsBefore; pos++) if (/\d/.test(formatted[pos])) seen++;
  requestAnimationFrame(() => {
    if (document.activeElement === input) input.setSelectionRange(pos, pos);
  });
}

function validateCard(card: CardDetails): CardErrors {
  const errors: CardErrors = {};
  if (!card.name.trim()) errors.name = 'Enter the name on the card.';
  const number = digits(card.number);
  if (!number) errors.number = 'Enter the card number.';
  else if (number.length !== 16) errors.number = 'Enter the 16-digit card number.';
  else if (!luhn(number)) errors.number = 'Check your card number. One of the digits looks wrong.';
  const m = card.expiry.replace(/\s/g, '').match(/^(\d{1,2})\/(\d{2})$/);
  if (!card.expiry.trim()) errors.expiry = 'Enter the expiry date.';
  else if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) errors.expiry = 'Enter the expiry as MM / YY, like 12 / 28.';
  else {
    const [ty, tm] = [Number(TODAY.slice(2, 4)), Number(TODAY.slice(5, 7))];
    const [ey, em] = [Number(m[2]), Number(m[1])];
    if (ey < ty || (ey === ty && em < tm)) errors.expiry = 'This card has expired. Use a future date.';
  }
  if (!card.cvc.trim()) errors.cvc = 'Enter the security code.';
  else if (!/^\d{3,4}$/.test(card.cvc.trim())) errors.cvc = 'Enter the 3 digits on the back of the card.';
  return errors;
}

const LABELS = { name: 'Name on card', number: 'Card number', expiry: 'Expiry', cvc: 'Security code' };

export default function CheckoutPage() {
  const { state, ops, reachable } = useStep('checkout');
  // Card details stay in this page only (never saved), and survive a failed attempt.
  const [card, setCard] = useState<CardDetails>({ name: state.answers.contactName, number: '', expiry: '', cvc: '' });
  const [attempt, setAttempt] = useState(0);

  const paymentStatus = state.payment?.status;
  const paid = paymentStatus === 'succeeded';

  useEffect(() => {
    const fill = () => setCard((c) => ({ ...c, number: TEST_CARDS.success.number, expiry: '12 / 28', cvc: '123' }));
    window.addEventListener(FILL_CARD_EVENT, fill);
    return () => window.removeEventListener(FILL_CARD_EVENT, fill);
  }, []);

  // Resume after a reload between payment and policy issue.
  useEffect(() => {
    if (paid && !state.policy && !state.policyError) void ops.finishPolicy();
  }, [paid, state.policy, state.policyError, ops]);

  if (!reachable || !state.quote?.monthlyPence) return null;
  const monthly = state.quote.monthlyPence;
  const processing = paymentStatus === 'processing';
  const liveErrors = attempt > 0 ? validateCard(card) : {};

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (processing || paid) return;
    const errors = validateCard(card);
    setAttempt((n) => n + 1);
    if (Object.keys(errors).length) return;
    void ops.pay({ ...card, number: digits(card.number) });
  };

  const field = (key: keyof CardDetails) => ({
    name: key,
    value: card[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      const format = FORMATTERS[key];
      const value = format ? format(raw) : raw;
      if (format && value !== raw) restoreCaret(e.target, raw, value);
      setCard((c) => ({ ...c, [key]: value }));
    },
    error: liveErrors[key],
    readOnly: processing || paid,
  });

  return (
    <StepColumns
      aside={
        <>
          <ForecastBox
            title="Your order"
            aside={state.answers.businessName}
            rows={[
              { label: 'Public liability and equipment cover', value: '' },
              { label: 'Due today', value: formatMoney(monthly) },
              { label: `Then ${CHECKOUT.instalments - 1} monthly payments of`, value: formatMoney(monthly) },
              {
                label: 'Fees',
                value: CHECKOUT.additionalFeesPence === 0 ? 'None' : formatMoney(CHECKOUT.additionalFeesPence),
              },
            ]}
            outlookLabel="Total for the year"
            outlook={formatMoney(monthly * CHECKOUT.instalments)}
            footnote={`Accepted quote, version ${state.quote.version}.`}
          />
          <PressureChart />
        </>
      }
    >
      <Paper className="px-5 py-7 sm:px-12 sm:py-12">
        <Masthead left="Subscription · monthly" right="Payment" />
        <PageHeading>Your subscription to clear skies</PageHeading>
        <Standfirst>
          {formatMoney(monthly)} a month, in {CHECKOUT.instalments} monthly payments. This is a demo checkout: no real
          payment is taken.
        </Standfirst>

        <section aria-labelledby="test-cards-title" className="mt-8 border border-dashed border-ink bg-haze p-4 sm:p-5">
          <h2 id="test-cards-title" className="label-caps !font-semibold">
            Test payment details
          </h2>
          <ul className="mt-2 space-y-1">
            {[TEST_CARDS.success, TEST_CARDS.decline].map((c) => (
              <li key={c.number} className="flex flex-wrap items-baseline gap-x-3">
                <span className="figures text-lg tracking-wider">{c.number}</span>
                <span className="italic text-ink-soft">{c.label}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-ink-soft">
            {TEST_CARDS.expiryHint}. {TEST_CARDS.cvcHint}.
          </p>
        </section>

        {paymentStatus === 'failed' && state.payment?.error && (
          <Notice
            tone="warning"
            role="alert"
            icon={<WarningIcon />}
            title="Your payment didn’t go through"
            className="mt-6"
          >
            <p>{state.payment.error}</p>
            <p className="mt-2">
              Your accepted quote of {formatMoney(monthly)} a month is still here, and so are the card details you
              entered. Trying again can&rsquo;t charge you twice.
            </p>
          </Notice>
        )}

        {paid && (
          <Notice
            tone={state.policyError ? 'warning' : 'info'}
            role={state.policyError ? 'alert' : 'status'}
            className="mt-6"
            title={
              state.policyError ? (
                'Payment received, but your policy isn’t ready yet'
              ) : (
                <span className="inline-flex items-center gap-3">
                  <Spinner /> Payment received. Printing your policy…
                </span>
              )
            }
          >
            {state.policyError && (
              <>
                <p>{state.policyError} You won&rsquo;t be charged again.</p>
                <div className="mt-4">
                  <Button onClick={() => void ops.finishPolicy()}>Try again</Button>
                </div>
              </>
            )}
          </Notice>
        )}

        <form noValidate onSubmit={submit} aria-busy={processing || undefined}>
          <ErrorSummary key={attempt} errors={liveErrors} labels={LABELS} />
          <TextField label="Name on card" autoComplete="cc-name" className="mt-8" {...field('name')} />
          <TextField
            label="Card number"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="1234 5678 9012 3456"
            maxLength={19}
            {...field('number')}
          />
          <div className="grid items-start gap-x-4 sm:grid-cols-2">
            <TextField
              label="Expiry"
              hint="MM / YY"
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="MM / YY"
              maxLength={7}
              {...field('expiry')}
            />
            <TextField
              label="Security code"
              hint="3 digits on the back"
              inputMode="numeric"
              autoComplete="cc-csc"
              maxLength={4}
              {...field('cvc')}
            />
          </div>

          <p className="sr-only" role="status" aria-live="polite">
            {processing ? 'Taking your payment. Please wait.' : ''}
          </p>

          <ActionRow caption={processing ? 'Usually two or three seconds.' : undefined}>
            <Button type="submit" variant="ink" busy={processing} busyLabel="Going to press…" disabled={paid}>
              {paymentStatus === 'failed'
                ? `Try again · pay ${formatMoney(monthly)}`
                : `Pay ${formatMoney(monthly)} and start cover`}
            </Button>
            {!processing && !paid && <ButtonLink href={STEP_PATHS.accept}>Back</ButtonLink>}
          </ActionRow>
        </form>
      </Paper>
    </StepColumns>
  );
}
