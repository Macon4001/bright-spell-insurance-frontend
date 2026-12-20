import { describe, expect, it } from 'vitest';
import { STORY } from '@/data/fixtures';
import { journeyReducer as reduce, type JourneyAction } from './reducer';
import { employeesNeedReferral, isSectionComplete, validateSection } from './schemas';
import {
  answerSummary,
  canCheckout,
  checkoutBlockReason,
  deserializeJourney,
  isStepReachable,
  nextUnfinishedStep,
  priceChangeExplanation,
  serializeJourney,
} from './selectors';
import { INITIAL_JOURNEY, type AnswersDraft, type Journey } from './types';

const storyAnswers: AnswersDraft = {
  activity: STORY.activity,
  businessName: STORY.businessName,
  addressLine1: STORY.addressLine1,
  town: STORY.town,
  postcode: STORY.postcode,
  contactName: STORY.contactName,
  email: STORY.email,
  tradingSince: STORY.tradingSince,
  turnover: '180,000',
  coverPublicLiability: true,
  coverEquipment: true,
  premises: STORY.premises,
  employees: '2',
  previousClaims: 'none',
  startDate: STORY.startDate,
};

const run = (state: Journey, ...actions: JourneyAction[]) => actions.reduce(reduce, state);

const QID = 'quote-test-0001';
const answered = run(INITIAL_JOURNEY, { type: 'SAVE_ANSWERS', values: storyAnswers });
const quoted = run(
  answered,
  { type: 'QUOTE_REQUESTED', quoteId: QID, employees: 2 },
  { type: 'QUOTE_SUCCEEDED', quoteId: QID, version: 1, employees: 2, monthlyPence: 6500 },
);
const recalculated = run(
  quoted,
  { type: 'RECALC_REQUESTED', employeesRaw: '4', employees: 4 },
  { type: 'RECALC_SUCCEEDED', quoteId: QID, version: 2, employees: 4, monthlyPence: 8200, previousMonthlyPence: 6500 },
);
const accepted = run(recalculated, { type: 'ACCEPT', at: '2026-12-07T10:00:00Z' });

describe('validation', () => {
  it('accepts the story answers, including 2 employees', () => {
    for (const s of ['activity', 'business', 'cover', 'details'] as const) {
      expect(validateSection(s, storyAnswers)).toEqual({});
    }
  });

  it.each([
    ['', 'Enter the number of employees.'],
    ['-2', "The number of employees can't be negative."],
    ['2.5', 'Enter a whole number of employees, like 2.'],
    ['two', 'Enter the number of employees as a number, like 2.'],
  ])('rejects %j employees with a clear message', (employees, message) => {
    expect(validateSection('details', { ...storyAnswers, employees }).employees).toBe(message);
  });

  it('treats a valid count with no instant price as a referral, not an error', () => {
    const draft = { ...storyAnswers, employees: '3' };
    expect(validateSection('details', draft).employees).toBeUndefined();
    expect(employeesNeedReferral('3')).toBe(true);
    expect(employeesNeedReferral('2')).toBe(false);
    expect(employeesNeedReferral('2.5')).toBe(false);
    // The step still can't be finished, so no quote is requested for it.
    expect(isSectionComplete('details', draft)).toBe(false);
  });

  it('keeps other entries when one field is invalid', () => {
    const state = run(INITIAL_JOURNEY, { type: 'SAVE_ANSWERS', values: { ...storyAnswers, email: 'not-an-email' } });
    expect(validateSection('business', state.answers)).toEqual({ email: 'Enter an email address like name@example.com.' });
    expect(state.answers.businessName).toBe('Willow Bakery');
    expect(state.answers.email).toBe('not-an-email');
  });
});

describe('Rule 1: enter once, reuse everywhere', () => {
  it('derives the summary from the single set of answers', () => {
    const summary = answerSummary(recalculated.answers);
    const rows = summary.flatMap((s) => s.rows);
    expect(rows).toContainEqual({ label: 'Business name', value: 'Willow Bakery' });
    expect(rows).toContainEqual({ label: 'Address', value: '24 Willow Lane, Bristol, BS1 4QA' });
    expect(rows).toContainEqual({ label: 'Yearly turnover', value: '£180,000' });
    // The corrected count flows through from the same source.
    expect(rows).toContainEqual({ label: 'Employees', value: '4' });
  });
});

describe('Rule 2: no duplicate quotes', () => {
  it('ignores repeat submits while generating', () => {
    const generating = run(answered, { type: 'QUOTE_REQUESTED', quoteId: QID, employees: 2 });
    const again = reduce(generating, { type: 'QUOTE_REQUESTED', quoteId: 'quote-other-999', employees: 2 });
    expect(again).toBe(generating);
    expect(again.quote?.id).toBe(QID);
  });

  it('ignores a new request once a quote is priced', () => {
    expect(reduce(quoted, { type: 'QUOTE_REQUESTED', quoteId: 'quote-other-999', employees: 2 })).toBe(quoted);
  });

  it('reuses the same quote id when retrying after a failure', () => {
    const failed = run(
      answered,
      { type: 'QUOTE_REQUESTED', quoteId: QID, employees: 2 },
      { type: 'QUOTE_FAILED', quoteId: QID, error: 'Down' },
    );
    expect(failed.quote?.status).toBe('failed');
    expect(failed.quote?.monthlyPence).toBeUndefined();
    const retry = reduce(failed, { type: 'QUOTE_REQUESTED', quoteId: 'quote-new-id-02', employees: 2 });
    expect(retry.quote).toMatchObject({ id: QID, status: 'generating' });
  });

  it('only shows a price after success', () => {
    const generating = run(answered, { type: 'QUOTE_REQUESTED', quoteId: QID, employees: 2 });
    expect(generating.quote?.monthlyPence).toBeUndefined();
    expect(quoted.quote).toMatchObject({ status: 'ready', monthlyPence: 6500, version: 1 });
  });
});

describe('Rule 3: acceptance is tied to a version', () => {
  it('accepts the exact version shown', () => {
    expect(accepted.acceptance).toMatchObject({ quoteId: QID, version: 2, monthlyPence: 8200 });
    expect(canCheckout(accepted)).toBe(true);
  });

  it('clears acceptance on any later edit and blocks checkout until accepted again', () => {
    const acceptedV1 = run(quoted, { type: 'ACCEPT', at: '2026-12-07T10:00:00Z' });
    const edited = reduce(acceptedV1, { type: 'RECALC_REQUESTED', employeesRaw: '4', employees: 4 });
    expect(edited.acceptance).toBeUndefined();
    expect(canCheckout(edited)).toBe(false);
    const repriced = reduce(edited, {
      type: 'RECALC_SUCCEEDED',
      quoteId: QID,
      version: 2,
      employees: 4,
      monthlyPence: 8200,
      previousMonthlyPence: 6500,
    });
    expect(checkoutBlockReason(repriced)).toBe('Accept your latest quote before you pay.');
    expect(canCheckout(reduce(repriced, { type: 'ACCEPT', at: 'x' }))).toBe(true);
  });

  it('remembers that an edit cleared the acceptance, until the quote is accepted again', () => {
    const edited = run(accepted, { type: 'SAVE_ANSWERS', values: { town: 'Bath' } });
    expect(edited.reacceptNeeded).toBe(true);
    expect(run(edited, { type: 'ACCEPT', at: 'x' }).reacceptNeeded).toBeUndefined();
  });

  it('clears acceptance when any answer is saved', () => {
    const changed = reduce(accepted, { type: 'SAVE_ANSWERS', values: { contactName: 'Sam Morgan' } });
    expect(changed.acceptance).toBeUndefined();
  });

  it('explains the price change', () => {
    expect(priceChangeExplanation(recalculated)).toBe(
      "Your price went up £17 because you now have 4 employees. Your cover hasn't changed.",
    );
  });
});

describe('Rule 4: a stale price blocks checkout', () => {
  const stale = run(
    quoted,
    { type: 'RECALC_REQUESTED', employeesRaw: '4', employees: 4 },
    { type: 'RECALC_FAILED', quoteId: QID, error: 'Down' },
  );

  it('keeps the corrected count and marks the old price out of date', () => {
    expect(stale.answers.employees).toBe('4');
    expect(stale.quote).toMatchObject({ status: 'stale', monthlyPence: 6500, version: 1 });
  });

  it('blocks acceptance and checkout until a successful recalculation', () => {
    expect(reduce(stale, { type: 'ACCEPT', at: 'x' }).acceptance).toBeUndefined();
    expect(checkoutBlockReason(stale)).toBe('Your price is out of date. Update it before you buy.');
    expect(isStepReachable(stale, 'checkout')).toBe(false);
    const fixed = run(
      stale,
      { type: 'RECALC_REQUESTED', employeesRaw: '4', employees: 4 },
      { type: 'RECALC_SUCCEEDED', quoteId: QID, version: 2, employees: 4, monthlyPence: 8200, previousMonthlyPence: 6500 },
      { type: 'ACCEPT', at: 'x' },
    );
    expect(canCheckout(fixed)).toBe(true);
  });
});

describe('Rule 5: a cancelled edit changes nothing', () => {
  it('leaves the quote, count and acceptance untouched when no edit is dispatched', () => {
    // The edit panel keeps its draft locally; cancelling dispatches nothing.
    const acceptedV1 = run(quoted, { type: 'ACCEPT', at: '2026-12-07T10:00:00Z' });
    const afterCancel = run(acceptedV1);
    expect(afterCancel).toBe(acceptedV1);
    expect(afterCancel.answers.employees).toBe('2');
    expect(afterCancel.quote?.monthlyPence).toBe(6500);
    expect(afterCancel.acceptance?.version).toBe(1);
  });

  it('saving an unchanged answer does not clear acceptance', () => {
    const acceptedV1 = run(quoted, { type: 'ACCEPT', at: 'x' });
    expect(reduce(acceptedV1, { type: 'SAVE_ANSWERS', values: { employees: '2' } })).toBe(acceptedV1);
  });
});

describe('Rule 6: one payment, one policy', () => {
  it('ignores a double click while processing', () => {
    const paying = reduce(accepted, { type: 'PAYMENT_STARTED', idempotencyKey: 'key-1' });
    expect(reduce(paying, { type: 'PAYMENT_STARTED', idempotencyKey: 'key-2' })).toBe(paying);
  });

  it('reuses the idempotency key when retrying after a failure', () => {
    const failed = run(
      accepted,
      { type: 'PAYMENT_STARTED', idempotencyKey: 'key-1' },
      { type: 'PAYMENT_FAILED', error: 'Declined' },
    );
    expect(failed.acceptance?.version).toBe(2);
    const retry = reduce(failed, { type: 'PAYMENT_STARTED', idempotencyKey: 'key-2' });
    expect(retry.payment).toMatchObject({ idempotencyKey: 'key-1', status: 'processing' });
  });

  it('never starts a second payment once paid, and issues one policy', () => {
    const paid = run(
      accepted,
      { type: 'PAYMENT_STARTED', idempotencyKey: 'key-1' },
      { type: 'PAYMENT_SUCCEEDED', paymentId: 'pay_1', amountPence: 8200, cardLast4: '4242', paidAt: 'x' },
    );
    expect(reduce(paid, { type: 'PAYMENT_STARTED', idempotencyKey: 'key-3' })).toBe(paid);
    const policy = {
      reference: 'DEMO-WB-001',
      status: 'active' as const,
      paymentId: 'pay_1',
      quoteId: QID,
      quoteVersion: 2,
      employees: 4,
      monthlyPence: 8200,
      coverStart: '2026-12-07',
      coverEnd: '2027-12-06',
      issuedAt: 'x',
    };
    const issued = reduce(paid, { type: 'POLICY_ISSUED', policy });
    expect(reduce(issued, { type: 'POLICY_ISSUED', policy: { ...policy, paymentId: 'pay_2' } }).policy?.paymentId).toBe('pay_1');
  });

  it('refuses to start payment without a current acceptance', () => {
    expect(reduce(recalculated, { type: 'PAYMENT_STARTED', idempotencyKey: 'key-1' })).toBe(recalculated);
  });
});

describe('Rule 7: leave and resume', () => {
  it('round-trips through storage', () => {
    expect(deserializeJourney(serializeJourney(accepted))).toEqual(accepted);
  });

  it('returns to the next unfinished step', () => {
    expect(nextUnfinishedStep(INITIAL_JOURNEY)).toBe('activity');
    const partial = run(INITIAL_JOURNEY, { type: 'SAVE_ANSWERS', values: { activity: STORY.activity } });
    expect(nextUnfinishedStep(partial)).toBe('business');
    expect(nextUnfinishedStep(answered)).toBe('summary');
    expect(nextUnfinishedStep(quoted)).toBe('review');
    expect(nextUnfinishedStep(accepted)).toBe('checkout');
  });

  it('turns work interrupted by a reload into a retryable state', () => {
    const mid = reduce(quoted, { type: 'RECALC_REQUESTED', employeesRaw: '4', employees: 4 });
    const restored = deserializeJourney(serializeJourney(mid));
    expect(restored.quote?.status).toBe('stale');
    expect(restored.answers.employees).toBe('4');

    const paying = reduce(accepted, { type: 'PAYMENT_STARTED', idempotencyKey: 'key-1' });
    const restoredPay = deserializeJourney(serializeJourney(paying));
    expect(restoredPay.payment).toMatchObject({ status: 'failed', idempotencyKey: 'key-1' });
  });

  it('ignores corrupt storage and resets cleanly', () => {
    expect(deserializeJourney('{nope')).toBe(INITIAL_JOURNEY);
    expect(deserializeJourney(null)).toBe(INITIAL_JOURNEY);
    expect(reduce(accepted, { type: 'RESET' })).toBe(INITIAL_JOURNEY);
  });
});
