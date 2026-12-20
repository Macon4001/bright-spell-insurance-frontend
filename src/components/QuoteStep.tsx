'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { COVER } from '@/data/fixtures';
import { formatMoney } from '@/lib/format';
import { isSectionComplete, validateSection, type FieldErrors } from '@/journey/schemas';
import { STEP_PATHS } from '@/journey/selectors';
import type { AnswersDraft, SectionId, StepId } from '@/journey/types';
import { useStep } from '@/journey/useStep';
import { PressureChart } from './PressureChart';
import { ActionRow, Button, ButtonLink, ErrorSummary, ForecastBox, Masthead, Paper } from './ui';

/**
 * Running "Your forecast" box. It fills in as answers arrive, but only with answers that are
 * valid: a half-typed or rejected value (like 2.5 employees) never appears here.
 * The price only appears after rating.
 */
export function AnswersForecast({ answers }: { answers: AnswersDraft }) {
  const pending = (v: string | undefined) => (v ? { value: v } : { value: 'pending', tone: 'pending' as const });
  const invalid = {
    ...validateSection('activity', answers),
    ...validateSection('business', answers),
    ...validateSection('cover', answers),
    ...validateSection('details', answers),
  };
  const valid = (key: keyof FieldErrors) => !invalid[key];
  const businessName = answers.businessName.trim();
  return (
    <>
      <ForecastBox
        title="Your forecast"
        aside={businessName && valid('businessName') ? businessName : undefined}
        rows={[
          { label: 'Your business', ...pending(valid('activity') ? 'Noted' : undefined) },
          {
            label: 'Public liability',
            ...pending(answers.coverPublicLiability ? formatMoney(COVER.publicLiabilityLimitPence) : undefined),
          },
          {
            label: 'Equipment cover',
            ...pending(answers.coverEquipment ? formatMoney(COVER.equipmentCoverPence) : undefined),
          },
          { label: 'Cover chosen', ...pending(valid('cover') ? 'Both' : undefined) },
          { label: 'Employees', ...pending(valid('employees') ? answers.employees.trim() : undefined) },
        ]}
        outlook={<span className="text-xl italic text-ink-soft">After your answers</span>}
        footnote="We work out your price once you've answered everything."
      />
      <PressureChart />
    </>
  );
}

/** Two columns on desktop (step and forecast), stacked on mobile. */
export function StepColumns({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
      <div className="min-w-0">{children}</div>
      {aside && <div className="min-w-0">{aside}</div>}
    </div>
  );
}

const NEXT: Record<SectionId, StepId> = {
  activity: 'business',
  business: 'cover',
  cover: 'details',
  details: 'summary',
};
const PREV: Partial<Record<SectionId, StepId>> = { business: 'activity', cover: 'business', details: 'cover' };

/**
 * Shared behaviour for questionnaire steps: answers save as they're typed (so leaving and coming back
 * keeps them), errors appear after the first Continue, and the summary's Edit links return there.
 */
export function useQuestionStep(section: SectionId) {
  const step = useStep(section);
  const router = useRouter();
  const fromSummary = useSearchParams().get('from') === 'summary';
  const [attempt, setAttempt] = useState(0);

  const liveErrors = attempt > 0 ? validateSection(section, step.state.answers) : {};

  const set = <K extends keyof AnswersDraft>(field: K, value: AnswersDraft[K]) =>
    step.ops.saveAnswers({ [field]: value } as Partial<AnswersDraft>);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateSection(section, step.state.answers);
    setAttempt((a) => a + 1);
    // No errors but not complete means a referral (an employee count with no instant price):
    // the step explains that in place, so stay here.
    if (Object.keys(errors).length === 0 && isSectionComplete(section, step.state.answers))
      router.push(STEP_PATHS[fromSummary ? 'summary' : NEXT[section]]);
  };

  const backHref = fromSummary ? STEP_PATHS.summary : PREV[section] ? STEP_PATHS[PREV[section]!] : undefined;

  // The summary lists what is still wrong now, so it shrinks as each field is fixed.
  return { ...step, errors: liveErrors, submittedErrors: liveErrors, attempt, set, submit, fromSummary, backHref };
}

export function QuestionCard({
  kicker,
  kickerRight,
  stepNumber,
  children,
  onSubmit,
  attempt,
  submittedErrors,
  errorLabels,
  continueLabel = 'Continue',
  backHref,
  fromSummary,
  nextCaption,
  continueDisabled,
}: {
  kicker: React.ReactNode;
  kickerRight?: React.ReactNode;
  stepNumber: number;
  children: React.ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  attempt: number;
  submittedErrors: FieldErrors;
  errorLabels?: Record<string, string>;
  continueLabel?: string;
  backHref?: string;
  fromSummary?: boolean;
  nextCaption?: string;
  /** Points at the reason the customer can't go on yet. */
  continueDisabled?: { describedBy: string };
}) {
  return (
    <Paper className="px-5 py-7 sm:px-12 sm:py-12">
      <Masthead left={kicker} right={kickerRight} />
      <ProgressBar step={stepNumber} />
      <form noValidate onSubmit={onSubmit}>
        <ErrorSummary key={attempt} errors={submittedErrors} labels={errorLabels} />
        {children}
        <ActionRow caption={fromSummary ? 'Returns you to your answers' : nextCaption}>
          <Button type="submit" disabled={!!continueDisabled} aria-describedby={continueDisabled?.describedBy}>
            {fromSummary ? 'Save and return' : continueLabel}
          </Button>
          {backHref && <ButtonLink href={backHref}>Back</ButtonLink>}
        </ActionRow>
      </form>
    </Paper>
  );
}

function ProgressBar({ step }: { step: number }) {
  return (
    <div className="mt-3 flex items-center gap-3">
      <span className="label-caps shrink-0 text-ink-soft">Step {step} of 5</span>
      <div
        className="flex h-1.5 flex-1 gap-1"
        role="progressbar"
        aria-label="Quote progress"
        aria-valuemin={1}
        aria-valuemax={5}
        aria-valuenow={step}
        aria-valuetext={`Step ${step} of 5`}
      >
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={i < step ? 'h-full flex-1 bg-action' : 'h-full flex-1 bg-haze'} />
        ))}
      </div>
    </div>
  );
}
