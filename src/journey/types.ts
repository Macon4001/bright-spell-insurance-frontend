/**
 * The journey is explicit data. Every screen reads from it; nothing important lives in component state.
 * Answers are kept as the customer typed them, so an invalid entry is never thrown away.
 */

export type SectionId = 'activity' | 'business' | 'cover' | 'details';

export type AnswersDraft = {
  activity: string;
  businessName: string;
  addressLine1: string;
  town: string;
  postcode: string;
  contactName: string;
  email: string;
  tradingSince: string;
  /** As typed, for example "180,000". Parsed to pence when rating. */
  turnover: string;
  coverPublicLiability: boolean;
  coverEquipment: boolean;
  premises: string;
  /** As typed, for example "2". Parsed when rating. */
  employees: string;
  previousClaims: '' | 'none' | 'some';
  startDate: string;
};

export const EMPTY_ANSWERS: AnswersDraft = {
  activity: '',
  businessName: '',
  addressLine1: '',
  town: '',
  postcode: '',
  contactName: '',
  email: '',
  tradingSince: '',
  turnover: '',
  coverPublicLiability: false,
  coverEquipment: false,
  premises: '',
  employees: '',
  previousClaims: '',
  startDate: '',
};

export type StepId =
  | 'activity'
  | 'business'
  | 'cover'
  | 'details'
  | 'summary'
  | 'generating'
  | 'review'
  | 'accept'
  | 'checkout'
  | 'confirmation';

export type QuoteStatus = 'generating' | 'ready' | 'failed' | 'stale' | 'recalculating';

export type Quote = {
  /** Stable id, created once. Retries reuse it, so the server never makes a second quote. */
  id: string;
  /** 0 until the first price arrives; increments on every successful recalculation. */
  version: number;
  /** The employee count the current price was worked out for. */
  employees: number;
  /** Undefined until a price has been generated. */
  monthlyPence?: number;
  /** The price before the latest recalculation, to show what changed. */
  previousMonthlyPence?: number;
  previousEmployees?: number;
  status: QuoteStatus;
  error?: string;
  /** True when the server said it can't price these answers at all. */
  unpriceable?: boolean;
};

export type Acceptance = { quoteId: string; version: number; monthlyPence: number; acceptedAt: string };

export type PaymentStatus = 'idle' | 'processing' | 'failed' | 'succeeded';

export type Payment = {
  /** One key per accepted quote version. Retries reuse it so the customer is charged at most once. */
  idempotencyKey: string;
  quoteId: string;
  quoteVersion: number;
  status: PaymentStatus;
  error?: string;
  paymentId?: string;
  amountPence?: number;
  cardLast4?: string;
  paidAt?: string;
};

export type Policy = {
  reference: string;
  status: 'active';
  paymentId: string;
  quoteId: string;
  quoteVersion: number;
  employees: number;
  monthlyPence: number;
  coverStart: string;
  coverEnd: string;
  issuedAt: string;
};

export type Journey = {
  schema: 1;
  answers: AnswersDraft;
  /** The furthest step reached, used to resume after a reload. */
  currentStep: StepId;
  quote?: Quote;
  acceptance?: Acceptance;
  payment?: Payment;
  policy?: Policy;
  policyError?: string;
  /** An edit cleared an acceptance. Tells the customer why they need to accept again. */
  reacceptNeeded?: boolean;
};

export const INITIAL_JOURNEY: Journey = {
  schema: 1,
  answers: EMPTY_ANSWERS,
  currentStep: 'activity',
};
