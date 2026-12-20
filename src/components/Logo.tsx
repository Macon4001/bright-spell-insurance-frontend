import { BRAND, THEME } from '@/theme/theme';
import { CANOPY, FINIAL, FULL_BOX, HALO, HALO_DASHES, HANDLE, LINE, RIBS, SMALL_BOX } from './umbrella-mark';

/**
 * The sun umbrella: the canopy is a rising sun, the ribs are its rays. Lines take the text
 * colour, so the mark reverses with the header on dark skies. Below 24px the halo and ribs are
 * dropped and the lines thicken, as on the brand board. Same geometry as the favicons.
 */
export function UmbrellaMark({ size = 36 }: { size?: number }) {
  const detail = size >= 24;
  const line = detail ? LINE : 3;
  return (
    <svg width={size} height={size} viewBox={detail ? FULL_BOX : SMALL_BOX} aria-hidden="true" focusable="false">
      {detail && (
        <path
          d={HALO}
          fill="none"
          stroke="var(--t-sun)"
          strokeWidth={line}
          strokeLinecap="round"
          pathLength={HALO_DASHES.pathLength}
          strokeDasharray={HALO_DASHES.dasharray}
        />
      )}
      <path d={CANOPY} fill="var(--t-sun)" stroke="currentColor" strokeWidth={line} strokeLinejoin="round" />
      {detail && (
        <path
          d={RIBS}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth={line * 0.68}
          strokeLinecap="round"
        />
      )}
      <path d={FINIAL + HANDLE} fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" />
    </svg>
  );
}

export function Logo() {
  if (THEME === 'corgi') {
    return <span className="font-display text-2xl font-semibold tracking-tight">{BRAND.name}</span>;
  }
  return (
    <span className="inline-flex items-center gap-3">
      <UmbrellaMark size={40} />
      <span className="font-display text-[1.75rem] leading-none sm:text-[2rem]">
        {BRAND.name}
        <span className="opacity-60"> | Insurance</span>
      </span>
    </span>
  );
}
