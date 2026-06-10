import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Loader2, ShieldCheck, Sparkles } from 'lucide-react';

import { setupPassword, verifyInvite } from '../api/auth';
import TalkFlowLogo from '../components/TalkFlowLogo';
import { BRAND_NAME } from '../config';
import { useAuth } from '../context/AuthContext';

const INVALID_INVITE_MSG = 'This invitation link is invalid or expired.';

export default function SetupPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const { loginSession } = useAuth();

  const [checking, setChecking] = useState(true);
  const [invite, setInvite] = useState(null);
  const [checkError, setCheckError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setCheckError(INVALID_INVITE_MSG);
      setChecking(false);
      return;
    }

    verifyInvite(token)
      .then((data) => {
        if (data.valid) {
          setInvite({
            email: data.email,
            displayName: data.displayName,
            inviterId: data.inviterId,
          });
        } else {
          setCheckError(INVALID_INVITE_MSG);
        }
      })
      .catch(() => {
        setCheckError(INVALID_INVITE_MSG);
      })
      .finally(() => setChecking(false));
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (password !== confirm) {
      setSubmitError('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setSubmitError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const data = await setupPassword({ token, password });
      loginSession(data.token, { ...data.user, role: data.user?.role ?? data.role });
      navigate('/chat', {
        replace: true,
        state: {
          fromOnboarding: true,
          inviterId: data.inviterId ?? invite?.inviterId,
        },
      });
    } catch (err) {
      setSubmitError(err.response?.data?.error || 'Could not set up your account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-950 p-4">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/40 via-slate-950 to-slate-950"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-1/4 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl"
        aria-hidden
      />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <TalkFlowLogo size="lg" className="mb-4" />
          <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
            <Sparkles className="h-3.5 w-3.5" />
            Workspace invitation
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
            Set up your {BRAND_NAME} account
          </h1>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            Choose a password to activate your account and start chatting with your team.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl shadow-indigo-950/50 backdrop-blur-sm ring-1 ring-white/5">
          {checking && (
            <div className="flex flex-col items-center gap-3 py-10 text-slate-400">
              <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
              <p className="text-sm">Verifying your invitation...</p>
            </div>
          )}

          {!checking && checkError && (
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 ring-1 ring-red-500/20">
                <ShieldCheck className="h-6 w-6 text-red-400" />
              </div>
              <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {checkError}
              </p>
              <Link
                to="/login"
                className="mt-5 inline-block text-sm font-medium text-violet-300 hover:text-violet-200"
              >
                Go to sign in
              </Link>
            </div>
          )}

          {!checking && invite && (
            <>
              <div className="mb-6 rounded-xl border border-violet-500/20 bg-linear-to-br from-indigo-950/80 to-violet-950/50 px-4 py-3 text-left">
                <p className="text-xs font-medium uppercase tracking-wider text-violet-300/80">
                  Invited as
                </p>
                <p className="mt-1 font-semibold text-white">{invite.displayName}</p>
                <p className="text-sm text-slate-400">{invite.email}</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block text-left">
                  <span className="text-xs font-medium text-slate-400">New password</span>
                  <div className="relative mt-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950/60 py-2.5 pl-10 pr-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20"
                      placeholder="At least 6 characters"
                    />
                  </div>
                </label>

                <label className="block text-left">
                  <span className="text-xs font-medium text-slate-400">Confirm password</span>
                  <div className="relative mt-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950/60 py-2.5 pl-10 pr-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20"
                      placeholder="Repeat your password"
                    />
                  </div>
                </label>

                {submitError && (
                  <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-linear-to-r from-indigo-600 via-violet-600 to-purple-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:from-indigo-500 hover:via-violet-500 hover:to-purple-500 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Complete Account Setup
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
