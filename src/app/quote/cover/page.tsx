'use client';

import { AnswersForecast, QuestionCard, StepColumns, useQuestionStep } from '@/components/QuoteStep';
import { Badge, DetailRows, FieldError, Notice, PageHeading, Standfirst, SunIcon, WarningIcon, cx } from '@/components/ui';
import { COVER } from '@/data/fixtures';
import { formatMoney } from '@/lib/format';

export default function CoverPage() {
  const q = useQuestionStep('cover');
  if (!q.reachable) return null;
  const a = q.state.answers;
  const name = a.businessName.trim();
  const isBakery = /bak|cake|pastr|bread/i.test(a.activity);
  const error = q.errors.cover;

  const options = [
    {
      key: 'coverPublicLiability' as const,
      title: 'Public liability',
      limit: `Up to ${formatMoney(COVER.publicLiabilityLimitPence)}`,
      plain: isBakery
        ? 'If a customer slips on a dusting of flour and is hurt, or you damage someone’s property, we pay their claim and the legal costs.'
        : 'If a customer is hurt at your business, or you damage someone’s property, we pay their claim and the legal costs.',
      badge: (
        <Badge tone="editor" icon={<SunIcon />}>
          Editor&rsquo;s pick
        </Badge>
      ),
    },
    {
      key: 'coverEquipment' as const,
      title: 'Business equipment',
      limit: `${formatMoney(COVER.equipmentCoverPence)} of cover`,
      plain: isBakery
        ? `Ovens, mixers and tills. If they’re stolen or damaged, we repair or replace them. You pay the first ${formatMoney(COVER.equipmentExcessPence)} of each equipment claim.`
        : `Tools, machines and tills. If they’re stolen or damaged, we repair or replace them. You pay the first ${formatMoney(COVER.equipmentExcessPence)} of each equipment claim.`,
      badge: <Badge tone="outline">{isBakery ? 'Popular with bakeries' : 'Popular with shops'}</Badge>,
    },
  ];

  return (
    <StepColumns aside={<AnswersForecast answers={a} />}>
      <QuestionCard
        kicker="Your cover"
        kickerRight="Choose what to protect"
        stepNumber={3}
        onSubmit={q.submit}
        attempt={q.attempt}
        submittedErrors={q.submittedErrors}
        errorLabels={{ cover: 'Cover' }}
        backHref={q.backHref}
        fromSummary={q.fromSummary}
        nextCaption="Continued on page 4"
      >
        <PageHeading>What we&rsquo;d protect{name ? ` at ${name}` : ''}</PageHeading>
        <Standfirst>Two kinds of cover, in plain words. We quote these together online, so choose both to see your price.</Standfirst>

        <fieldset id="field-cover" className="mt-8" aria-describedby={error ? 'field-cover-error' : undefined}>
          <legend className="label-caps text-ink">Choose your cover</legend>
          <FieldError id="field-cover-error">{error}</FieldError>
          <div className={cx('mt-3 border-t', error ? 'border-warning' : 'border-rule')}>
            {options.map((o) => (
              <label
                key={o.key}
                className="flex cursor-pointer items-start gap-4 border-b border-rule py-5 has-[:focus-visible]:bg-haze"
              >
                <input
                  type="checkbox"
                  checked={a[o.key]}
                  onChange={(e) => q.set(o.key, e.target.checked)}
                  aria-describedby={`${o.key}-desc`}
                  className="mt-2 h-6 w-6 shrink-0 accent-[var(--t-action)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                    <span className="text-2xl">{o.title}</span>
                    {o.badge}
                  </span>
                  <span id={`${o.key}-desc`} className="mt-1 block">
                    <span className="figures mr-2 text-lg text-ink">{o.limit}.</span>
                    <span className="italic text-ink-soft">{o.plain}</span>
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <Notice tone="sun" title="Not covered: stock spoilage" icon={<WarningIcon />} className="mt-6">
          <p>
            If your fridge or freezer fails and food or stock spoils, this policy won&rsquo;t pay for the lost stock.
          </p>
        </Notice>

        <h2 className="mt-10 text-2xl">Your cover at a glance</h2>
        <DetailRows
          className="mt-2"
          rows={[
            { label: 'Public liability', value: `Up to ${formatMoney(COVER.publicLiabilityLimitPence)}` },
            { label: 'Business equipment', value: `${formatMoney(COVER.equipmentCoverPence)} of cover` },
            { label: 'Equipment excess', value: `${formatMoney(COVER.equipmentExcessPence)} per equipment claim` },
            { label: 'Not covered', value: COVER.exclusions.join(', ') },
          ]}
        />
      </QuestionCard>
    </StepColumns>
  );
}
