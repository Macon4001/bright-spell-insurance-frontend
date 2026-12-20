'use client';

import { QuestionCard, useQuestionStep } from '@/components/QuoteStep';
import { PageHeading, Standfirst, TextField } from '@/components/ui';
import { TODAY } from '@/data/fixtures';
import { formatWeekdayDate } from '@/lib/format';

export default function ActivityPage() {
  const q = useQuestionStep('activity');
  if (!q.reachable) return null;
  const { answers } = q.state;

  return (
    <div className="mx-auto max-w-3xl">
      <QuestionCard
        kicker={`Morning edition · ${formatWeekdayDate(TODAY)}`}
        kickerRight="About three minutes"
        stepNumber={1}
        onSubmit={q.submit}
        attempt={q.attempt}
        submittedErrors={q.submittedErrors}
        continueLabel="Start my forecast"
        fromSummary={q.fromSummary}
        nextCaption="No card needed for a price. We never sell your details."
      >
        <PageHeading size="xl">Running a business brings storms. Let&rsquo;s clear things up.</PageHeading>
        <Standfirst>
          A few plain questions about your business. With every answer the sky clears, and so does your price.
        </Standfirst>
        <TextField
          name="activity"
          label="What does your business do?"
          hint="In a few words, for example: café serving coffee and sandwiches."
          autoComplete="off"
          value={answers.activity}
          onChange={(e) => q.set('activity', e.target.value)}
          error={q.errors.activity}
          className="mt-8"
        />
      </QuestionCard>
    </div>
  );
}
