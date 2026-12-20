'use client';

import { AnswersForecast, QuestionCard, StepColumns, useQuestionStep } from '@/components/QuoteStep';
import { PageHeading, Standfirst, TextField, WhyWeAsk } from '@/components/ui';

const LABELS = {
  businessName: 'Business name',
  addressLine1: 'Address',
  town: 'Town or city',
  postcode: 'Postcode',
  contactName: 'Contact name',
  email: 'Email',
  tradingSince: 'Trading since',
  turnover: 'Turnover',
};

export default function BusinessPage() {
  const q = useQuestionStep('business');
  if (!q.reachable) return null;
  const a = q.state.answers;

  return (
    <StepColumns aside={<AnswersForecast answers={a} />}>
      <QuestionCard
        kicker="About your business"
        kickerRight="Page 2"
        stepNumber={2}
        onSubmit={q.submit}
        attempt={q.attempt}
        submittedErrors={q.submittedErrors}
        errorLabels={LABELS}
        backHref={q.backHref}
        fromSummary={q.fromSummary}
        nextCaption="Continued on page 3"
      >
        <PageHeading>Tell us about your business</PageHeading>
        <Standfirst>
          You told us: <span className="not-italic text-ink">{a.activity.trim()}</span>. Now the details we need to set up
          your policy.
        </Standfirst>

        <TextField
          name="businessName"
          label="Business name"
          autoComplete="organization"
          value={a.businessName}
          onChange={(e) => q.set('businessName', e.target.value)}
          error={q.errors.businessName}
          className="mt-8"
        />

        <fieldset className="mt-8">
          <legend className="text-2xl">Business address</legend>
          <TextField
            name="addressLine1"
            label="Building and street"
            autoComplete="address-line1"
            value={a.addressLine1}
            onChange={(e) => q.set('addressLine1', e.target.value)}
            error={q.errors.addressLine1}
            className="mt-4"
          />
          <div className="grid gap-x-4 sm:grid-cols-[1fr_12rem]">
            <TextField
              name="town"
              label="Town or city"
              autoComplete="address-level2"
              value={a.town}
              onChange={(e) => q.set('town', e.target.value)}
              error={q.errors.town}
            />
            <TextField
              name="postcode"
              label="Postcode"
              autoComplete="postal-code"
              value={a.postcode}
              onChange={(e) => q.set('postcode', e.target.value)}
              error={q.errors.postcode}
              inputClassName="uppercase"
            />
          </div>
        </fieldset>

        <fieldset className="mt-8">
          <legend className="text-2xl">Who we should contact</legend>
          <TextField
            name="contactName"
            label="Full name"
            autoComplete="name"
            value={a.contactName}
            onChange={(e) => q.set('contactName', e.target.value)}
            error={q.errors.contactName}
            className="mt-4"
          />
          <TextField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            hint="We'll send your quote and policy documents here."
            value={a.email}
            onChange={(e) => q.set('email', e.target.value)}
            error={q.errors.email}
          />
        </fieldset>

        <fieldset className="mt-8">
          <legend className="text-2xl">Your trading</legend>
          <div className="grid gap-x-4 sm:grid-cols-[12rem_1fr]">
            <TextField
              name="tradingSince"
              label="Trading since"
              hint="The year you started"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={a.tradingSince}
              onChange={(e) => q.set('tradingSince', e.target.value)}
              error={q.errors.tradingSince}
              className="mt-4"
            />
            <TextField
              name="turnover"
              label="Yearly turnover"
              hint="Roughly, before costs"
              prefix="£"
              inputMode="decimal"
              autoComplete="off"
              value={a.turnover}
              onChange={(e) => q.set('turnover', e.target.value)}
              error={q.errors.turnover}
              className="mt-4"
            />
          </div>
          <WhyWeAsk>Why we ask: turnover and years trading help us understand the size of what we&rsquo;re protecting.</WhyWeAsk>
        </fieldset>
      </QuestionCard>
    </StepColumns>
  );
}
