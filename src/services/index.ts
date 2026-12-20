/**
 * The services the journey depends on. Today they call the Bright Spell demo API (backend/),
 * which simulates rating, payment and policy issue. Swapping in real providers means
 * re-implementing these four functions; nothing in the UI needs to change.
 */

import type { Policy } from '@/journey/types';

export type FailKind = 'quote' | 'recalc' | 'payment';

export type RatingAnswers = {
  activity: string;
  businessName: string;
  employees: number;
  turnoverPence: number;
  previousClaims: 'none';
  coverPublicLiability: true;
  coverEquipment: true;
  startDate: string;
};

export type QuoteResult = {
  id: string;
  version: number;
  employees: number;
  monthlyPence: number;
  previousMonthlyPence?: number;
};

export type PaymentResult = {
  id: string;
  amountPence: number;
  cardLast4: string;
  paidAt: string;
  status: 'succeeded';
};

export type CardDetails = { name: string; number: string; expiry: string; cvc: string };

type CallOptions = { fail?: boolean };

export class ServiceError extends Error {
  constructor(
    public code: string,
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100').replace(/\/$/, '');

const TIMEOUT_MS = 15_000;

async function post<T>(path: string, body: unknown, failKind?: FailKind): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(failKind ? { 'x-demo-fail': failKind } : {}) },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ServiceError(
      'NETWORK',
      "We couldn't reach Bright Spell just now. Check your connection and try again. Nothing you entered has been lost.",
    );
  } finally {
    clearTimeout(timer);
  }

  const data = (await res.json().catch(() => ({}))) as { error?: { code: string; message: string } } & T;
  if (!res.ok) {
    throw new ServiceError(
      data.error?.code ?? 'UNKNOWN',
      data.error?.message ?? 'Something went wrong on our side. Try again.',
      res.status,
    );
  }
  return data;
}

export async function generateQuote(
  quoteId: string,
  answers: RatingAnswers,
  opts: CallOptions = {},
): Promise<QuoteResult> {
  const { quote } = await post<{ quote: QuoteResult }>('/quotes', { quoteId, answers }, opts.fail ? 'quote' : undefined);
  return quote;
}

export async function recalculateQuote(
  quoteId: string,
  fromVersion: number,
  previousMonthlyPence: number,
  answers: RatingAnswers,
  opts: CallOptions = {},
): Promise<QuoteResult> {
  const { quote } = await post<{ quote: QuoteResult }>(
    `/quotes/${encodeURIComponent(quoteId)}/recalculate`,
    { fromVersion, previousMonthlyPence, answers },
    opts.fail ? 'recalc' : undefined,
  );
  return quote;
}

export async function takePayment(
  input: {
    idempotencyKey: string;
    quoteId: string;
    quoteVersion: number;
    employees: number;
    amountPence: number;
    card: CardDetails;
  },
  opts: CallOptions = {},
): Promise<PaymentResult> {
  const { payment } = await post<{ payment: PaymentResult }>('/payments', input, opts.fail ? 'payment' : undefined);
  return payment;
}

export async function issuePolicy(input: {
  paymentId: string;
  quoteId: string;
  quoteVersion: number;
  employees: number;
  monthlyPence: number;
  startDate: string;
}): Promise<Policy> {
  const { policy } = await post<{ policy: Policy }>('/policies', input);
  return policy;
}
