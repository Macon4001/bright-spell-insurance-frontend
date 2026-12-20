import { CHECKOUT, COVER, TODAY } from '@/data/fixtures';
import { premisesLabel } from '@/journey/selectors';
import type { AnswersDraft, Payment, Policy } from '@/journey/types';
import { formatDate, formatMoney } from '@/lib/format';
import { BRAND } from '@/theme/theme';
import { UmbrellaMark } from './Logo';

/**
 * The policy as a formal printed document: what "Print your policy" (or "Save as PDF") produces.
 * It is print-only; the confirmation page shows the friendlier on-screen version.
 *
 * Laid out like a UK policy schedule (numbered sections, a schedule of cover, the premium), but
 * clearly marked as a specimen: Bright Spell is fictional, so the document claims no regulator,
 * registration number or signature, and says plainly that no cover is in place.
 */
export function PolicyDocument({
  answers: a,
  policy,
  payment,
}: {
  answers: AnswersDraft;
  policy: Policy;
  payment: Payment;
}) {
  const paid = payment.amountPence ?? policy.monthlyPence;
  const remaining = CHECKOUT.instalments - 1;
  const address = [a.addressLine1, a.town, a.postcode.toUpperCase()].filter(Boolean).join(', ');

  return (
    <article className="policy-document hidden print:block" aria-label="Policy schedule">
      {/* Letterhead */}
      <header className="flex items-start justify-between gap-6 border-b-2 border-ink pb-3">
        <div className="flex items-center gap-2.5">
          <UmbrellaMark size={30} />
          <div>
            <p className="font-display text-[17pt] leading-none">{BRAND.name} Insurance</p>
            <p className="mt-1 text-[8pt] tracking-wide text-ink-soft">{BRAND.tagline}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-[17pt] leading-none">Policy schedule</p>
          <p className="mt-1.5 inline-block border border-ink px-1.5 py-px text-[7.5pt] font-semibold tracking-[0.18em]">
            SPECIMEN · NOT A CONTRACT OF INSURANCE
          </p>
        </div>
      </header>

      <h1 className="mt-4 font-display text-[15pt] leading-tight">
        Business insurance: public liability and business equipment
      </h1>

      {/* The key facts, at a glance */}
      <dl className="doc-facts mt-3">
        <Fact label="Policy number" value={policy.reference} />
        <Fact label="Date of issue" value={formatDate(TODAY)} />
        <Fact
          label="Period of insurance"
          value={`${formatDate(policy.coverStart)} to ${formatDate(policy.coverEnd)}, both days inclusive`}
        />
        <Fact label="Status" value="In force" />
      </dl>

      <Section number={1} title="The policyholder">
        <dl className="doc-rows">
          <Row label="Name" value={a.businessName} />
          <Row label="Address" value={address} />
          <Row label="Business activity" value={a.activity} />
          <Row label="Premises" value={premisesLabel(a.premises)} />
          <Row label="Employees" value={String(policy.employees)} />
          <Row label="Contact" value={[a.contactName, a.email].filter(Boolean).join(', ')} />
        </dl>
      </Section>

      <Section number={2} title="Schedule of cover">
        <table className="doc-table">
          <thead>
            <tr>
              <th scope="col">Section</th>
              <th scope="col">Limit of indemnity</th>
              <th scope="col">Excess</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Public liability</th>
              <td>{formatMoney(COVER.publicLiabilityLimitPence)}</td>
              <td>Nil</td>
              <td>Insured</td>
            </tr>
            <tr>
              <th scope="row">Business equipment</th>
              <td>{formatMoney(COVER.equipmentCoverPence)}</td>
              <td>{formatMoney(COVER.equipmentExcessPence)} each claim</td>
              <td>Insured</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Section number={3} title="Exclusions">
        <p>
          This policy does not cover: {COVER.exclusions.join(', ').toLowerCase()}, including loss of food or stock
          following the failure of a fridge or freezer.
        </p>
      </Section>

      <Section number={4} title="Premium and payment">
        <dl className="doc-rows">
          <Row label="Monthly premium" value={formatMoney(policy.monthlyPence)} />
          <Row
            label="Annual premium"
            value={`${formatMoney(policy.monthlyPence * CHECKOUT.instalments)}, in ${CHECKOUT.instalments} monthly instalments`}
          />
          <Row label="Fees" value="None" />
          <Row
            label="First instalment"
            value={`${formatMoney(paid)} paid on ${formatDate(TODAY)} by card ending ${payment.cardLast4}`}
          />
          <Row label="Payment reference" value={payment.paymentId ?? '—'} />
          <Row
            label="Instalments to follow"
            value={`${remaining} monthly instalments of ${formatMoney(policy.monthlyPence)}`}
          />
        </dl>
      </Section>

      <Section number={5} title="Important information">
        <p>
          Please check this schedule carefully. If any of the details are wrong, or your business changes (for example,
          the number of people you employ), tell us straight away, as it may affect your cover and your premium. Keep
          this schedule with your policy records.
        </p>
      </Section>

      <p className="mt-5">
        Issued by {BRAND.name} Insurance on {formatDate(TODAY)}.
      </p>

      <footer className="mt-5 border-t border-ink pt-2 text-[7.5pt] leading-snug text-ink-soft">
        Specimen document from the {BRAND.name} prototype. {BRAND.name} is a fictional insurer: this is not a contract
        of insurance, no cover is in place and no payment has been taken. Policy {policy.reference}.
      </footer>
    </article>
  );
}

function Section({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <section className="doc-section mt-4">
      <h2 className="doc-heading">
        <span className="tabular-nums">{number}.</span> {title}
      </h2>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
