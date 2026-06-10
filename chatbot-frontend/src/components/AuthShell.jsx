import { Link } from 'react-router-dom';

import TalkFlowLogo from './TalkFlowLogo';
import { BRAND_NAME, BRAND_TAGLINE } from '../config';

const inputClass =
  'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20';

const labelClass = 'text-xs font-semibold tracking-wide text-slate-600';

export { inputClass, labelClass };

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-50 p-4 sm:p-6">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-100/80 via-slate-50 to-slate-50"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-indigo-200/30 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-violet-200/25 blur-3xl"
        aria-hidden
      />

      <div className="relative w-full max-w-[440px] animate-logo-fade-in">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/60 sm:p-10">
          <div className="mb-8 flex flex-col items-center text-center">
            <TalkFlowLogo size="lg" className="mb-5" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-600">
              {BRAND_NAME}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-500">{subtitle}</p>
            {BRAND_TAGLINE && (
              <p className="mt-1 hidden text-xs text-slate-400 sm:block">{BRAND_TAGLINE}</p>
            )}
          </div>

          {children}

          {footer && <div className="mt-8 space-y-3 border-t border-slate-100 pt-6">{footer}</div>}
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {BRAND_NAME}. Secure messaging for teams.
        </p>
      </div>
    </div>
  );
}

export function AuthLink({ to, children, className = '' }) {
  return (
    <Link
      to={to}
      className={`font-semibold text-indigo-600 transition hover:text-indigo-500 ${className}`}
    >
      {children}
    </Link>
  );
}

export function AuthButton({ loading, disabled, children, type = 'submit' }) {
  return (
    <button
      type={type}
      disabled={loading || disabled}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-500/25 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function AuthError({ message }) {
  if (!message) return null;
  return (
    <p
      className="rounded-lg border border-red-100 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
      role="alert"
    >
      {message}
    </p>
  );
}
