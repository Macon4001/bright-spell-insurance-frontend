'use client';

import { AnswersForecast, QuestionCard, StepColumns, useQuestionStep } from '@/components/QuoteStep';
import { ReferralNotice } from '@/components/ReferralNotice';
import { ChoiceCards, PageHeading, Standfirst, TextField, WhyWeAsk } from '@/components/ui';
import { PREMISES_OPTIONS, TODAY } from '@/data/fixtures';
import { addDays, formatDate } from '@/lib/format';
import { employeesNeedReferral } from '@/journey/schemas';

const LABELS = { premises: 'Premises', employees: 'Employees', previousClaims: 'Claims', startDate: 'Start date' };

const CLAIM_OPTIONS = [
  { value: 'none', label: 'No claims', hint: 'Nothing in the last 5 years' },
  { value: 'some', label: 'One or more claims', hint: 'Any business insurance claim' },
] as const;

export default function DetailsPage() {
  const q = useQuestionStep('details');
  if (!q.reachable) return null;
  const a = q.state.answers;
  const referral = employeesNeedReferral(a.employees);

  return (
    <StepColumns aside={<AnswersForecast answers={a} />}>
      <QuestionCard
        kicker={`About ${a.businessName.trim() || 'your business'}`}
        kickerRight="Last few questions"
        stepNumber={4}
        onSubmit={q.submit}
        attempt={q.attempt}
        submittedErrors={q.submittedErrors}
        errorLabels={LABELS}
        backHref={q.backHref}
        continueDisabled={referral ? { describedBy: 'employees-referral' } : undefined}
        fromSummary={q.fromSummary}
        nextCaption="Continued on page 5"
      >
        <PageHeading>Your premises and your team</PageHeading>
        <Standfirst>Four quick questions. Each one explains why we ask.</Standfirst>

        <ChoiceCards
          name="premises"
          legend="Where do you work?"
          options={PREMISES_OPTIONS}
          value={a.premises}
          onChange={(v) => q.set('premises', v)}
          error={q.errors.premises}
          columns={3}
        />

        <TextField
          name="employees"
          label="How many employees do you have?"
          hint="Count everyone on the payroll, including part-time staff."
          inputMode="numeric"
          autoComplete="off"
          value={a.employees}
          onChange={(e) => q.set('employees', e.target.value)}
          error={q.errors.employees}
          className="mt-8"
          inputClassName="sm:max-w-[12rem]"
        />
        {referral && <ReferralNotice id="employees-referral" employees={Number(a.employees.trim())} className="mt-3" />}
        <WhyWeAsk>Why we ask: more people at work means more chance of an accident, so your team size affects your price.</WhyWeAsk>

        <ChoiceCards
          name="previousClaims"
          legend="Any insurance claims in the last 5 years?"
          options={CLAIM_OPTIONS}
          value={a.previousClaims}
          onChange={(v) => q.set('previousClaims', v)}
          error={q.errors.previousClaims}
        />

        <TextField
          name="startDate"
          label="When should cover start?"
          hint={`Today, ${formatDate(TODAY)}, or any day in the next 90 days.`}
          type="date"
          min={TODAY}
          max={addDays(TODAY, 90)}
          value={a.startDate}
          onChange={(e) => q.set('startDate', e.target.value)}
          error={q.errors.startDate}
          className="mt-8"
          inputClassName="sm:max-w-[16rem]"
        />
      </QuestionCard>
    </StepColumns>
  );
}
