'use client';

import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { PREMISES_OPTIONS, TODAY } from '@/data/fixtures';
import { addDays, formatDate } from '@/lib/format';
import { employeesNeedReferral, validateSection, type FieldErrors } from '@/journey/schemas';
import { answerSummary } from '@/journey/selectors';
import type { AnswersDraft } from '@/journey/types';
import { ReferralNotice } from './ReferralNotice';
import { Button, ChoiceCards, DetailRows, ErrorSummary, TextField, WhyWeAsk } from './ui';

export type EditAnswersHandle = { open: () => void };

/** The answers a customer can correct from their quote. Cover and claims are fixed in this demo. */
export const EDITABLE_ANSWERS = [
  'employees',
  'businessName',
  'activity',
  'addressLine1',
  'town',
  'postcode',
  'contactName',
  'email',
  'tradingSince',
  'turnover',
  'premises',
  'startDate',
] as const satisfies readonly (keyof AnswersDraft)[];

type EditableKey = (typeof EDITABLE_ANSWERS)[number];

const LABELS: Record<EditableKey, string> = {
  employees: 'Employees',
  businessName: 'Business name',
  activity: 'What your business does',
  addressLine1: 'Building and street',
  town: 'Town or city',
  postcode: 'Postcode',
  contactName: 'Contact name',
  email: 'Email',
  tradingSince: 'Trading since',
  turnover: 'Yearly turnover',
  premises: 'Premises',
  startDate: 'Cover start',
};

/** Field ids are prefixed so they never clash with a form on the page underneath. */
const fieldName = (key: EditableKey) => `edit-${key}`;

function validate(draft: AnswersDraft): Partial<Record<EditableKey, string>> {
  const all: FieldErrors = {
    ...validateSection('activity', draft),
    ...validateSection('business', draft),
    ...validateSection('details', draft),
  };
  const errors: Partial<Record<EditableKey, string>> = {};
  for (const key of EDITABLE_ANSWERS) if (all[key]) errors[key] = all[key];
  return errors;
}

/**
 * The saved answers, opened in context from the quote. Every answer about the business can be
 * corrected here; only the employee count changes the price. Cancel changes nothing: the draft
 * lives only in this component until it is saved.
 */
export const EditAnswersDialog = forwardRef<
  EditAnswersHandle,
  { answers: AnswersDraft; onSave: (next: AnswersDraft) => void }
>(function EditAnswersDialog({ answers, onSave }, ref) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const employeesRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(answers);
  const [attempted, setAttempted] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useImperativeHandle(ref, () => ({
    open: () => {
      setDraft(answers);
      setAttempted(false);
      dialogRef.current?.showModal();
      requestAnimationFrame(() => employeesRef.current?.select());
    },
  }));

  const close = () => dialogRef.current?.close();
  const errors = attempted ? validate(draft) : {};
  const employeesChanged = draft.employees.trim() !== answers.employees.trim();
  // A valid count we can't price instantly: explained in place, and nothing can be saved with it.
  const referral = employeesNeedReferral(draft.employees);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(draft);
    setAttempted(true);
    setAttempt((n) => n + 1);
    if (Object.keys(found).length || referral) return;
    close();
    onSave(draft);
  };

  const field = (key: EditableKey) => ({
    name: fieldName(key),
    value: draft[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, [key]: e.target.value })),
    error: errors[key],
  });

  // The error summary links to each field by id, so key its errors by the prefixed name.
  const summaryErrors = Object.fromEntries(Object.entries(errors).map(([k, v]) => [fieldName(k as EditableKey), v]));
  const summaryLabels = Object.fromEntries(EDITABLE_ANSWERS.map((k) => [fieldName(k), LABELS[k]]));

  const fixed = answerSummary(answers)
    .flatMap((s) => s.rows)
    .filter((r) => r.label === 'Cover' || r.label === 'Equipment cover amount' || r.label.startsWith('Claims'));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="edit-answers-title"
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-xl overflow-y-auto bg-paper p-0 text-ink shadow-paper backdrop:bg-ink/60 sm:max-w-2xl"
    >
      <form onSubmit={submit} noValidate className="px-5 pt-7 sm:px-10 sm:pt-10">
        <div className="rule-double flex items-baseline justify-between gap-4 border-b border-rule-strong pt-2 pb-2">
          <span className="label-caps">Corrections</span>
          <button type="button" onClick={close} className="label-caps underline underline-offset-4">
            Close<span className="sr-only"> without changing anything</span>
          </button>
        </div>
        <h2 id="edit-answers-title" className="mt-6 text-4xl">
          Your answers
        </h2>
        <p className="mt-3 text-lg italic text-ink-soft">
          Correct anything below. Only your number of employees changes your price; everything else is saved as it is.
        </p>

        <ErrorSummary key={attempt} errors={summaryErrors} labels={summaryLabels} />

        <TextField
          ref={employeesRef}
          label="How many employees do you have?"
          hint="Count everyone on the payroll, including part-time staff."
          inputMode="numeric"
          autoComplete="off"
          className="mt-8"
          inputClassName="sm:max-w-[12rem]"
          {...field('employees')}
        />
        {referral && <ReferralNotice id="edit-employees-referral" employees={Number(draft.employees.trim())} className="mt-3" />}
        <WhyWeAsk>Your team size affects your price. Your cover doesn&rsquo;t change.</WhyWeAsk>

        <fieldset className="mt-10">
          <legend className="w-full border-b border-rule-strong pb-1 text-2xl">Your business</legend>
          <TextField label="Business name" autoComplete="organization" className="mt-4" {...field('businessName')} />
          <TextField label="What does your business do?" autoComplete="off" {...field('activity')} />
          <TextField label="Building and street" autoComplete="address-line1" {...field('addressLine1')} />
          <div className="grid items-start gap-x-4 sm:grid-cols-[1fr_10rem]">
            <TextField label="Town or city" autoComplete="address-level2" {...field('town')} />
            <TextField label="Postcode" autoComplete="postal-code" inputClassName="uppercase" {...field('postcode')} />
          </div>
          <div className="grid items-start gap-x-4 sm:grid-cols-[10rem_1fr]">
            <TextField label="Trading since" inputMode="numeric" autoComplete="off" maxLength={4} {...field('tradingSince')} />
            <TextField label="Yearly turnover" prefix="£" inputMode="decimal" autoComplete="off" {...field('turnover')} />
          </div>
        </fieldset>

        <fieldset className="mt-10">
          <legend className="w-full border-b border-rule-strong pb-1 text-2xl">Who we should contact</legend>
          <TextField label="Full name" autoComplete="name" className="mt-4" {...field('contactName')} />
          <TextField label="Email" type="email" autoComplete="email" {...field('email')} />
        </fieldset>

        <fieldset className="mt-10">
          <legend className="w-full border-b border-rule-strong pb-1 text-2xl">Premises and start date</legend>
          <ChoiceCards
            name={fieldName('premises')}
            legend="Where do you work?"
            options={PREMISES_OPTIONS}
            value={draft.premises}
            onChange={(v) => setDraft((d) => ({ ...d, premises: v }))}
            error={errors.premises}
          />
          <TextField
            label="When should cover start?"
            hint={`Today, ${formatDate(TODAY)}, or any day in the next 90 days.`}
            type="date"
            min={TODAY}
            max={addDays(TODAY, 90)}
            className="mt-8"
            inputClassName="sm:max-w-[16rem]"
            {...field('startDate')}
          />
        </fieldset>

        <h3 className="label-caps mt-10 text-ink-soft">Fixed for this quote</h3>
        <p className="mt-1 italic text-ink-soft">
          Your cover and claims history shape the whole quote. To change these, start a new quote.
        </p>
        <DetailRows rows={fixed} />

        {/* Pinned to the bottom of the drawer, so saving never needs a scroll to the end. */}
        <div className="sticky bottom-0 -mx-5 mt-10 flex flex-col gap-3 border-t border-rule-strong bg-paper px-5 py-4 sm:-mx-10 sm:flex-row sm:px-10">
          <Button
            type="submit"
            disabled={referral}
            aria-describedby={referral ? 'edit-employees-referral' : undefined}
          >
            {employeesChanged ? 'Update my price' : 'Save my changes'}
          </Button>
          <Button type="button" variant="secondary" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </dialog>
  );
});
