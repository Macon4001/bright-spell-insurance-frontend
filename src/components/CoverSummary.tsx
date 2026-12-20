import { COVER } from '@/data/fixtures';
import { formatDate, formatMoney } from '@/lib/format';
import { Badge, CheckIcon, DetailRows } from './ui';

/** The cover, identical wherever it appears: review, acceptance and confirmation. */
export function CoverSummary({ start, end, covered }: { start: string; end: string; covered?: boolean }) {
  const tick = covered ? (
    <Badge tone="covered" icon={<CheckIcon />}>
      Covered
    </Badge>
  ) : null;
  return (
    <DetailRows
      rows={[
        { label: 'Public liability', value: `Up to ${formatMoney(COVER.publicLiabilityLimitPence)}`, action: tick },
        { label: 'Business equipment', value: `${formatMoney(COVER.equipmentCoverPence)} of cover`, action: tick },
        { label: 'Equipment excess', value: `${formatMoney(COVER.equipmentExcessPence)} per equipment claim` },
        { label: 'Not covered', value: COVER.exclusions.join(', ') },
        { label: 'Cover dates', value: `${formatDate(start)} to ${formatDate(end)}` },
      ]}
    />
  );
}
