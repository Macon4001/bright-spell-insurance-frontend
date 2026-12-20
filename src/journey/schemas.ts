import { z } from 'zod';
import { PREMISES_OPTIONS, TODAY, priceForEmployees } from '@/data/fixtures';
import { addDays } from '@/lib/format';
import type { AnswersDraft, SectionId } from './types';

/** Customers type money and counts freely ("£180,000"); we keep their text and parse it here. */
export function parseMoneyToPence(raw: string): number | undefined {
  const cleaned = raw.replace(/[£,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return undefined;
  return Math.round(Number(cleaned) * 100);
}

/**
 * Returns an error message for a count that isn't a valid answer (blank, not a number, negative,
 * or not whole), or undefined. A valid count we can't price instantly is not an error: see
 * employeesNeedReferral.
 */
export function employeesError(raw: string): string | undefined {
  const value = raw.trim();
  if (value === '') return 'Enter the number of employees.';
  if (!/^-?\d*\.?\d+$/.test(value)) return 'Enter the number of employees as a number, like 2.';
  const n = Number(value);
  if (n < 0) return "The number of employees can't be negative.";
  if (!Number.isInteger(n)) return 'Enter a whole number of employees, like 2.';
  return undefined;
}

/** A valid whole number with no instant price, like 3: our team would quote it instead. */
export function employeesNeedReferral(raw: string): boolean {
  return !employeesError(raw) && priceForEmployees(Number(raw.trim())) === undefined;
}

const required = (message: string) => z.string().trim().min(1, { error: message });

const activitySchema = z.object({
  activity: required('Tell us what your business does.').max(200, { error: 'Keep this under 200 characters.' }),
});

const currentYear = Number(TODAY.slice(0, 4));

const businessSchema = z.object({
  businessName: required("Enter your business's name."),
  addressLine1: required('Enter the first line of your business address.'),
  town: required('Enter the town or city.'),
  postcode: required('Enter your postcode.').regex(/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i, {
    error: 'Enter a full UK postcode, like BS1 4QA.',
  }),
  contactName: required('Enter the name of the main contact.'),
  email: required('Enter an email address.').pipe(z.email({ error: 'Enter an email address like name@example.com.' })),
  tradingSince: required('Enter the year you started trading.')
    .regex(/^\d{4}$/, { error: 'Enter a 4-digit year, like 2023.' })
    .refine((y) => Number(y) <= currentYear, { error: "The year you started trading can't be in the future." })
    .refine((y) => Number(y) >= 1900, { error: 'Enter a year after 1900.' }),
  turnover: required('Enter your yearly turnover.').refine((v) => parseMoneyToPence(v) !== undefined, {
    error: 'Enter your turnover in pounds, like 180,000.',
  }),
});

const coverSchema = z
  .object({ coverPublicLiability: z.boolean(), coverEquipment: z.boolean() })
  .superRefine((v, ctx) => {
    if (!v.coverPublicLiability && !v.coverEquipment) {
      ctx.addIssue({ code: 'custom', path: ['cover'], message: 'Choose the cover you need.' });
    } else if (!v.coverPublicLiability || !v.coverEquipment) {
      ctx.addIssue({
        code: 'custom',
        path: ['cover'],
        message: 'We can only quote public liability and business equipment cover together online.',
      });
    }
  });

const latestStart = addDays(TODAY, 90);

const detailsSchema = z.object({
  premises: z.enum(PREMISES_OPTIONS.map((o) => o.value) as [string, ...string[]], {
    error: 'Choose where you work.',
  }),
  employees: z.string().superRefine((v, ctx) => {
    const message = employeesError(v);
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  previousClaims: z
    .string()
    .refine((v) => v === 'none' || v === 'some', { error: 'Tell us about any claims in the last 5 years.' })
    .refine((v) => v !== 'some', {
      error: 'We can’t quote online if you’ve made a claim in the last 5 years. Our team can help by phone.',
    }),
  startDate: required('Enter the date you want cover to start.')
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Enter a real date.' })
    .refine((d) => d >= TODAY, { error: "Cover can't start in the past. The earliest date is today, 7 December 2026." })
    .refine((d) => d <= latestStart, { error: 'Cover must start within the next 90 days.' }),
});

export const SECTION_SCHEMAS = {
  activity: activitySchema,
  business: businessSchema,
  cover: coverSchema,
  details: detailsSchema,
} as const;

export const SECTION_FIELDS: Record<SectionId, (keyof AnswersDraft | 'cover')[]> = {
  activity: ['activity'],
  business: ['businessName', 'addressLine1', 'town', 'postcode', 'contactName', 'email', 'tradingSince', 'turnover'],
  cover: ['cover'],
  details: ['premises', 'employees', 'previousClaims', 'startDate'],
};

export type FieldErrors = Partial<Record<keyof AnswersDraft | 'cover', string>>;

/** Validates one section of the draft. Returns the first error for each field, in field order. */
export function validateSection(section: SectionId, draft: AnswersDraft): FieldErrors {
  const result = SECTION_SCHEMAS[section].safeParse(draft);
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof FieldErrors | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  // Keep the order the fields appear on screen, so the error summary reads top to bottom.
  const ordered: FieldErrors = {};
  for (const field of SECTION_FIELDS[section]) if (errors[field]) ordered[field] = errors[field];
  return ordered;
}

/** Every answer valid, and (for details) one we can price instantly. */
export function isSectionComplete(section: SectionId, draft: AnswersDraft): boolean {
  if (section === 'details' && employeesNeedReferral(draft.employees)) return false;
  return Object.keys(validateSection(section, draft)).length === 0;
}
