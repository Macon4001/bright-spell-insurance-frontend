'use client';

import Link from 'next/link';
import { forwardRef, useEffect, useId, useRef } from 'react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------------- Page structure ---------------- */

/** The white sheet of newsprint every step sits on. */
export function Paper({ children, className, as: As = 'section', ...rest }: React.HTMLAttributes<HTMLElement> & { as?: 'section' | 'div' | 'aside' | 'article' }) {
  return (
    <As className={cx('rounded-ui bg-paper text-ink shadow-paper', className)} {...rest}>
      {children}
    </As>
  );
}

/** Double rule, then a row of small capitals, then a single rule. Opens every card. */
export function Masthead({ left, right, tone = 'ink' }: { left: React.ReactNode; right?: React.ReactNode; tone?: 'ink' | 'warning' }) {
  return (
    <div className={cx('rule-double border-b pt-2 pb-2', tone === 'warning' ? 'border-warning text-warning [--t-rule-strong:var(--t-warning)]' : 'border-rule-strong')}>
      <div className="label-caps flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span>{left}</span>
        {right && <span>{right}</span>}
      </div>
    </div>
  );
}

/** The page's one h1. Takes focus when the step opens, so screen readers announce the new page. */
export function PageHeading({ children, className, size = 'lg' }: { children: React.ReactNode; className?: string; size?: 'lg' | 'xl' }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className={cx(
        'mt-6 text-ink',
        size === 'xl' ? 'text-[2.4rem] sm:text-6xl' : 'text-[2.1rem] sm:text-5xl',
        className,
      )}
    >
      {children}
    </h1>
  );
}

export function Standfirst({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx('mt-4 text-lg italic text-ink-soft sm:text-xl', className)}>{children}</p>;
}

/* ---------------- Buttons ---------------- */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ink' | 'sun';
  busy?: boolean;
  busyLabel?: string;
  wide?: boolean;
};

const buttonBase =
  'label-caps inline-flex min-h-12 items-center justify-center gap-2 rounded-ui px-6 py-3 text-base !font-semibold transition-colors disabled:cursor-not-allowed';

const buttonVariants = {
  primary: 'bg-action text-on-action hover:bg-action-hover disabled:opacity-60',
  ink: 'bg-ink text-paper hover:bg-ink/90 disabled:opacity-60',
  sun: 'bg-sun text-ink hover:brightness-95 disabled:opacity-60',
  secondary: 'border border-ink bg-paper text-ink hover:bg-haze disabled:opacity-60',
};

export function Button({ variant = 'primary', busy, busyLabel, wide, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      className={cx(buttonBase, buttonVariants[variant], wide && 'w-full', className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy && <Spinner />}
      {busy && busyLabel ? busyLabel : children}
    </button>
  );
}

export function ButtonLink({ href, variant = 'secondary', className, children }: { href: string; variant?: ButtonProps['variant']; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cx(buttonBase, buttonVariants[variant ?? 'secondary'], className)}>
      {children}
    </Link>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
    />
  );
}

/** Primary action, Back, and an italic "Continued on…" caption, as in the designs. */
export function ActionRow({ children, caption }: { children: React.ReactNode; caption?: React.ReactNode }) {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {children}
      {caption && <p className="italic text-ink-soft sm:ml-2">{caption}</p>}
    </div>
  );
}

/* ---------------- Form fields ---------------- */

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-2 font-body font-semibold text-warning">
      <WarningIcon className="mt-1 shrink-0" />
      <span>
        <span className="sr-only">Error: </span>
        {children}
      </span>
    </p>
  );
}

type TextFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  name: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  prefix?: string;
  inputClassName?: string;
};

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { name, label, hint, error, prefix, className, inputClassName, ...rest },
  ref,
) {
  const id = `field-${name}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cx('mt-6', className)}>
      <label htmlFor={id} className="label-caps block text-ink">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mt-1 text-base italic text-ink-soft">
          {hint}
        </p>
      )}
      <div className="relative mt-2">
        {prefix && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-xl text-ink-soft">
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(
            'block min-h-14 w-full rounded-ui border bg-paper px-4 py-3 text-xl text-ink placeholder:text-ink-soft/70',
            error ? 'border-2 border-warning' : 'border-field',
            prefix && 'pl-9',
            inputClassName,
          )}
          {...rest}
        />
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

/** A question answered by choosing one card, as in the designs. A real radio group underneath. */
export function ChoiceCards<T extends string>({
  name,
  legend,
  hint,
  options,
  value,
  onChange,
  error,
  columns = 2,
}: {
  name: string;
  legend: React.ReactNode;
  hint?: React.ReactNode;
  options: readonly { value: T; label: string; hint?: string }[];
  value: string;
  onChange: (v: T) => void;
  error?: string;
  columns?: 2 | 3;
}) {
  const id = `field-${name}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <fieldset className="mt-8" id={id} aria-describedby={[hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined}>
      <legend className="label-caps text-ink">{legend}</legend>
      {hint && (
        <p id={hintId} className="mt-1 text-base italic text-ink-soft">
          {hint}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
      <div className={cx('mt-3 grid gap-3', columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {options.map((o, i) => {
          const checked = value === o.value;
          return (
            <label
              key={o.value}
              className={cx(
                'relative flex cursor-pointer gap-3 rounded-ui border p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sun',
                checked ? 'border-2 border-action bg-haze' : error ? 'border-warning' : 'border-rule hover:border-ink',
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                onChange={() => onChange(o.value)}
                id={i === 0 ? `${id}-input` : undefined}
                className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--t-action)]"
              />
              <span>
                <span className="block text-xl leading-snug">{o.label}</span>
                {o.hint && <span className="block italic text-ink-soft">{o.hint}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Checkbox({
  id,
  checked,
  onChange,
  children,
  error,
  describedBy,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
  error?: string;
  describedBy?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div>
      <FieldError id={errorId}>{error}</FieldError>
      <label htmlFor={id} className="mt-2 flex cursor-pointer items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error && errorId, describedBy].filter(Boolean).join(' ') || undefined}
          className="mt-1 h-6 w-6 shrink-0 accent-[var(--t-action)]"
        />
        <span className="text-lg">{children}</span>
      </label>
    </div>
  );
}

/** Shown on submit when anything is wrong. Takes focus and links to each field. */
export function ErrorSummary({ errors, labels }: { errors: Record<string, string | undefined>; labels?: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const entries = Object.entries(errors).filter(([, v]) => v) as [string, string][];
  // Take focus once, when it appears on submit (callers key it by attempt). It then updates in
  // place as fields are fixed, without pulling focus away from the field being typed in.
  useEffect(() => {
    ref.current?.focus();
  }, []);
  if (!entries.length) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby="error-summary-title" className="mt-6 border-2 border-warning bg-warning-soft p-4 sm:p-5">
      <h2 id="error-summary-title" className="flex items-center gap-2 text-xl text-warning">
        <WarningIcon /> {entries.length === 1 ? 'There is a problem' : `There are ${entries.length} problems`}
      </h2>
      <ul className="mt-2 list-none space-y-1">
        {entries.map(([field, message]) => (
          <li key={field}>
            <a href={`#field-${field}`} className="font-semibold text-warning underline underline-offset-2" onClick={(e) => focusField(e, field)}>
              {labels?.[field] ? `${labels[field]}: ` : ''}
              {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function focusField(e: React.MouseEvent, field: string) {
  const el = document.getElementById(`field-${field}`);
  if (!el) return;
  e.preventDefault();
  const target = el.matches('input, textarea, select') ? el : el.querySelector<HTMLElement>('input, textarea, select');
  (target ?? el).focus();
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/* ---------------- Status ---------------- */

type BadgeTone = 'editor' | 'covered' | 'outline' | 'saves' | 'review' | 'warning' | 'quiet' | 'info';

const badgeTones: Record<BadgeTone, string> = {
  editor: 'border border-sun bg-sun-soft text-sun-ink',
  covered: 'bg-action text-on-action',
  outline: 'border border-ink text-ink',
  info: 'border border-action bg-haze text-action',
  saves: 'border border-success bg-success-soft text-success',
  review: 'border border-dashed border-ink text-ink',
  warning: 'bg-warning text-paper',
  quiet: 'border border-rule text-ink-soft',
};

/** Newspaper labels, not app pills. Always text, so colour is never the only signal. */
export function Badge({ tone = 'outline', icon, children, className }: { tone?: BadgeTone; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx('label-caps inline-flex items-center gap-1.5 rounded-ui px-2 py-0.5 text-[0.8rem] !font-semibold whitespace-nowrap', badgeTones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

type NoticeTone = 'info' | 'warning' | 'success' | 'sun';
const noticeTones: Record<NoticeTone, string> = {
  info: 'border-action bg-haze',
  warning: 'border-warning bg-warning-soft',
  success: 'border-success bg-success-soft',
  sun: 'border-sun bg-sun-soft',
};

export function Notice({
  tone = 'info',
  title,
  icon,
  children,
  role,
  className,
}: {
  tone?: NoticeTone;
  title?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  role?: 'status' | 'alert';
  className?: string;
}) {
  return (
    <div role={role} className={cx('border-l-4 p-4 sm:p-5', noticeTones[tone], className)}>
      {title && (
        <p className={cx('flex items-start gap-2 text-lg font-semibold', tone === 'warning' && 'text-warning')}>
          {icon && <span className="mt-1 shrink-0">{icon}</span>}
          <span>{title}</span>
        </p>
      )}
      {children && <div className={title ? 'mt-1' : undefined}>{children}</div>}
    </div>
  );
}

/** An italic "why we ask" aside with a rule down its left side. */
export function WhyWeAsk({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 border-l-2 border-ink pl-4 italic text-ink-soft">{children}</p>;
}

/* ---------------- Tables ---------------- */

/** The weather box: a table of figures with an Outlook line. */
export function ForecastBox({
  title,
  aside,
  rows,
  outlookLabel = 'Outlook',
  outlook,
  footnote,
  className,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  rows: { label: React.ReactNode; value: React.ReactNode; tone?: 'pending' | 'saves' }[];
  outlookLabel?: string;
  outlook?: React.ReactNode;
  footnote?: React.ReactNode;
  className?: string;
}) {
  return (
    <Paper as="aside" className={cx('p-6 sm:p-8', className)}>
      <div className="rule-double flex items-baseline justify-between gap-3 border-b border-rule-strong pt-2 pb-3">
        <h2 className="text-2xl sm:text-3xl">{title}</h2>
        {aside && <span className="label-caps text-right">{aside}</span>}
      </div>
      <dl className="mt-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-baseline justify-between gap-4 py-2">
            <dt className={cx('text-lg', r.tone === 'pending' && 'italic text-ink-soft')}>{r.label}</dt>
            <dd className={cx('text-right', r.tone === 'pending' ? 'italic text-ink-soft' : 'figures text-xl', r.tone === 'saves' && 'text-success')}>
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      {outlook !== undefined && (
        <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-rule-strong pt-3">
          <span className="label-caps">{outlookLabel}</span>
          <span className="text-right text-3xl sm:text-4xl">{outlook}</span>
        </div>
      )}
      {footnote && <p className="mt-3 italic text-ink-soft">{footnote}</p>}
    </Paper>
  );
}

/** A definition list with hairlines between rows. */
export function DetailRows({ rows, className }: { rows: { label: React.ReactNode; value: React.ReactNode; action?: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cx('@container divide-y divide-rule border-b border-rule', className)}>
      {rows.map((r, i) => (
        <div
          key={i}
          className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3 @lg:grid-cols-[minmax(0,13rem)_1fr_auto] @lg:items-baseline @lg:gap-6"
        >
          <dt className="label-caps col-start-1 text-ink-soft">{r.label}</dt>
          <dd className="col-start-1 text-lg @lg:col-start-2 @lg:text-xl">{r.value}</dd>
          {r.action && (
            <dd className="col-start-2 row-span-2 row-start-1 self-center text-right @lg:col-start-3 @lg:row-span-1">
              {r.action}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/* ---------------- Icons (decorative unless labelled) ---------------- */

export function WarningIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3 2 21h20L12 3Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M12 10v5M12 18v.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function InfoIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 11v6M12 7.5v.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SunIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <path
        d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function useStableId(prefix: string) {
  return `${prefix}-${useId().replace(/:/g, '')}`;
}

export { cx };
