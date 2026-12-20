import { COVER, PREMISES_OPTIONS, CHECKOUT } from '@/data/fixtures';
import { coverEndFor, formatDate, formatMoney } from '@/lib/format';
import { acceptanceIsCurrent } from './reducer';
import { employeesError, isSectionComplete, parseMoneyToPence } from './schemas';
import { INITIAL_JOURNEY, type AnswersDraft, type Journey, type SectionId, type StepId } from './types';

export { acceptanceIsCurrent };

export const QUOTE_SECTIONS: SectionId[] = ['activity', 'business', 'cover', 'details'];

export const STEP_PATHS: Record<StepId, string> = {
  activity: '/quote/activity',
  business: '/quote/business',
  cover: '/quote/cover',
  details: '/quote/details',
  summary: '/quote/summary',
  generating: '/quote/generating',
  review: '/quote/review',
  accept: '/buy/accept',
  checkout: '/buy/checkout',
  confirmation: '/buy/confirmation',
};

export function parsedEmployees(answers: AnswersDraft): number | undefined {
  return employeesError(answers.employees) ? undefined : Number(answers.employees.trim());
}

/** The answers the rating API needs, parsed. Only call once the questionnaire is complete. */
export function ratingAnswers(answers: AnswersDraft) {
  return {
    activity: answers.activity.trim(),
    businessName: answers.businessName.trim(),
    employees: Number(answers.employees.trim()),
    turnoverPence: parseMoneyToPence(answers.turnover) ?? 0,
    previousClaims: 'none' as const,
    coverPublicLiability: true as const,
    coverEquipment: true as const,
    startDate: answers.startDate,
  };
}

export function questionnaireComplete(j: Journey): boolean {
  return QUOTE_SECTIONS.every((s) => isSectionComplete(s, j.answers));
}

/** Has the quote been priced (whether or not the price is current)? */
export function hasPricedQuote(j: Journey): boolean {
  const s = j.quote?.status;
  return (s === 'ready' || s === 'stale' || s === 'recalculating') && j.quote?.monthlyPence !== undefined;
}

/** Rule 3 and 4: checkout needs the latest price, accepted. */
export function checkoutBlockReason(j: Journey): string | undefined {
  const q = j.quote;
  if (!q || q.monthlyPence === undefined) return 'You need a quote before you can buy.';
  if (q.status === 'recalculating') return 'We are still updating your price.';
  if (q.status === 'stale') return 'Your price is out of date. Update it before you buy.';
  if (q.status !== 'ready') return 'You need a quote before you can buy.';
  if (!acceptanceIsCurrent(j)) return 'Accept your latest quote before you pay.';
  return undefined;
}

export function canCheckout(j: Journey): boolean {
  return checkoutBlockReason(j) === undefined;
}

/** Where a returning customer should land: the next step they haven't finished. */
export function nextUnfinishedStep(j: Journey): StepId {
  if (j.policy) return 'confirmation';
  if (j.payment?.status === 'succeeded') return 'checkout';
  const q = j.quote;
  if (q) {
    if (q.status === 'generating' || q.status === 'failed') return 'generating';
    if (acceptanceIsCurrent(j)) return 'checkout';
    return 'review';
  }
  for (const s of QUOTE_SECTIONS) if (!isSectionComplete(s, j.answers)) return s;
  return 'summary';
}

/** Can the customer open this step right now? If not, we send them to nextUnfinishedStep. */
export function isStepReachable(j: Journey, step: StepId): boolean {
  if (j.policy) return step === 'confirmation';
  if (j.payment?.status === 'succeeded') return step === 'checkout';
  // Once priced (or while pricing), answers change only through the edit panel on the review page.
  const locked = hasPricedQuote(j) || j.quote?.status === 'generating';
  const priced = hasPricedQuote(j);
  switch (step) {
    case 'activity':
      return !locked;
    case 'business':
      return !locked && isSectionComplete('activity', j.answers);
    case 'cover':
      return !locked && isSectionComplete('business', j.answers) && isSectionComplete('activity', j.answers);
    case 'details':
      return !locked && QUOTE_SECTIONS.slice(0, 3).every((s) => isSectionComplete(s, j.answers));
    case 'summary':
      return !locked && questionnaireComplete(j);
    case 'generating':
      return !!j.quote && (j.quote.status === 'generating' || j.quote.status === 'failed');
    case 'review':
      return priced;
    case 'accept':
      return priced;
    case 'checkout':
      return canCheckout(j);
    case 'confirmation':
      return false;
  }
}

/** After a reload, nothing is in flight any more. Turn interrupted work into states the customer can retry. */
export function normaliseRestoredJourney(j: Journey): Journey {
  let next = j;
  if (j.quote?.status === 'recalculating') {
    next = {
      ...next,
      quote: { ...j.quote, status: 'stale', error: "We couldn't finish updating your price. Try again." },
    };
  }
  if (j.payment?.status === 'processing') {
    next = {
      ...next,
      payment: {
        ...j.payment,
        status: 'failed',
        error: "We couldn't confirm your payment before the page closed. Try again: you won't be charged twice.",
      },
    };
  }
  return next;
}

const STORAGE_SHAPE_KEYS: (keyof Journey)[] = ['schema', 'answers', 'currentStep'];

export function deserializeJourney(raw: string | null): Journey {
  if (!raw) return INITIAL_JOURNEY;
  try {
    const parsed = JSON.parse(raw) as Journey;
    if (parsed?.schema !== 1 || !STORAGE_SHAPE_KEYS.every((k) => k in parsed)) return INITIAL_JOURNEY;
    return normaliseRestoredJourney({ ...parsed, answers: { ...INITIAL_JOURNEY.answers, ...parsed.answers } });
  } catch {
    return INITIAL_JOURNEY;
  }
}

export function serializeJourney(j: Journey): string {
  return JSON.stringify(j);
}

/* ---------- Read models: one source of answers, shown the same way everywhere (rule 1) ---------- */

export function premisesLabel(value: string): string {
  const option = PREMISES_OPTIONS.find((o) => o.value === value);
  return option ? `${option.label}, ${option.hint.toLowerCase()}` : 'Not answered';
}

export type SummaryRow = { label: string; value: string };
export type SummarySection = { id: SectionId; title: string; rows: SummaryRow[] };

export function answerSummary(answers: AnswersDraft): SummarySection[] {
  const turnover = parseMoneyToPence(answers.turnover);
  return [
    {
      id: 'activity',
      title: 'What you do',
      rows: [{ label: 'Business activity', value: answers.activity || 'Not answered' }],
    },
    {
      id: 'business',
      title: 'Your business',
      rows: [
        { label: 'Business name', value: answers.businessName || 'Not answered' },
        {
          label: 'Address',
          value: [answers.addressLine1, answers.town, answers.postcode.toUpperCase()].filter(Boolean).join(', ') || 'Not answered',
        },
        { label: 'Contact', value: [answers.contactName, answers.email].filter(Boolean).join(', ') || 'Not answered' },
        { label: 'Trading since', value: answers.tradingSince || 'Not answered' },
        { label: 'Yearly turnover', value: turnover !== undefined ? formatMoney(turnover) : 'Not answered' },
      ],
    },
    {
      id: 'cover',
      title: 'Your cover',
      rows: [
        {
          label: 'Cover',
          value:
            [answers.coverPublicLiability && 'Public liability', answers.coverEquipment && 'Business equipment']
              .filter(Boolean)
              .join(' and ') || 'Not answered',
        },
        { label: 'Equipment cover amount', value: formatMoney(COVER.equipmentCoverPence) },
      ],
    },
    {
      id: 'details',
      title: 'About your premises and team',
      rows: [
        { label: 'Premises', value: premisesLabel(answers.premises) },
        { label: 'Employees', value: answers.employees.trim() || 'Not answered' },
        {
          label: 'Claims in the last 5 years',
          value: answers.previousClaims === 'none' ? 'None' : answers.previousClaims === 'some' ? 'One or more' : 'Not answered',
        },
        { label: 'Cover starts', value: answers.startDate ? formatDate(answers.startDate) : 'Not answered' },
      ],
    },
  ];
}

export function coverDates(answers: AnswersDraft) {
  const start = answers.startDate || CHECKOUT.coverStart;
  return { start, end: coverEndFor(start) };
}

/** "Your price went up £17 because you now have 4 employees. Your cover hasn't changed." */
export function priceChangeExplanation(j: Journey): string | undefined {
  const q = j.quote;
  if (!q || q.status !== 'ready' || q.previousMonthlyPence === undefined || q.monthlyPence === undefined) return undefined;
  const diff = q.monthlyPence - q.previousMonthlyPence;
  if (diff === 0) return `Your price hasn't changed. Your cover hasn't changed either.`;
  const direction = diff > 0 ? 'up' : 'down';
  return `Your price went ${direction} ${formatMoney(Math.abs(diff))} because you now have ${q.employees} employees. Your cover hasn't changed.`;
}
