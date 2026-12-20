import { REFERRAL } from '@/data/fixtures';
import { InfoIcon, Notice } from './ui';

/**
 * Shown for a valid employee count we can't price instantly. Information, not an error: the
 * customer did nothing wrong. (Which counts can be priced is noted in the demo controls.)
 */
export function ReferralNotice({ id, employees, className }: { id: string; employees: number; className?: string }) {
  return (
    <div id={id} role="status" className={className}>
      <Notice tone="info" icon={<InfoIcon className="text-action" />} title={REFERRAL.title(employees)}>
        <p>{REFERRAL.body}</p>
      </Notice>
    </div>
  );
}
