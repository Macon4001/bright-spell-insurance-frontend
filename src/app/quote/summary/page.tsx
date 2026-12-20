'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnswersForecast, StepColumns } from '@/components/QuoteStep';
import { ActionRow, Button, ButtonLink, DetailRows, Masthead, PageHeading, Paper, Standfirst } from '@/components/ui';
import { STEP_PATHS, answerSummary } from '@/journey/selectors';
import { useStep } from '@/journey/useStep';

export default function SummaryPage() {
  const { state, ops, reachable } = useStep('summary');
  const router = useRouter();
  if (!reachable) return null;

  const sections = answerSummary(state.answers);

  const submit = () => {
    void ops.requestQuote();
    router.push(STEP_PATHS.generating);
  };

  return (
    <StepColumns aside={<AnswersForecast answers={state.answers} />}>
      <Paper className="px-5 py-7 sm:px-12 sm:py-12">
        <Masthead left="Proof · before we go to press" right="Check your answers" />
        <div className="mt-3 flex items-center gap-3">
          <span className="label-caps shrink-0 text-ink-soft">Step 5 of 5</span>
          <div
            className="flex h-1.5 flex-1 gap-1"
            role="progressbar"
            aria-label="Quote progress"
            aria-valuemin={1}
            aria-valuemax={5}
            aria-valuenow={5}
            aria-valuetext="Step 5 of 5"
          >
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className="h-full flex-1 bg-action" />
            ))}
          </div>
        </div>
        <PageHeading>Proofread your answers</PageHeading>
        <Standfirst>Your price depends on these being right. Spot a mistake? Every section has an edit link.</Standfirst>

        {sections.map((section) => (
          <section key={section.id} aria-labelledby={`summary-${section.id}`} className="mt-10">
            <div className="flex items-baseline justify-between gap-4 border-b border-rule-strong pb-2">
              <h2 id={`summary-${section.id}`} className="text-2xl">
                {section.title}
              </h2>
              <Link
                href={`${STEP_PATHS[section.id]}?from=summary`}
                className="text-lg italic text-action underline underline-offset-4 hover:text-action-hover"
              >
                Edit<span className="sr-only"> {section.title.toLowerCase()}</span>
              </Link>
            </div>
            <DetailRows rows={section.rows} />
          </section>
        ))}

        <ActionRow caption="Takes a moment. Continued on the next page.">
          <Button onClick={submit}>Get my price</Button>
          <ButtonLink href={STEP_PATHS.details}>Back</ButtonLink>
        </ActionRow>
      </Paper>
    </StepColumns>
  );
}
