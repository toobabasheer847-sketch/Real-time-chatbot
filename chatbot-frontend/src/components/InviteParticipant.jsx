import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Mail, UserPlus } from 'lucide-react';

import { inviteParticipant } from '../api/participants';

export default function InviteParticipant() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const inviteMutation = useMutation({
    mutationFn: () => inviteParticipant({ email: email.trim(), username: username.trim() }),
    onSuccess: (data) => {
      setSuccess(data.message || 'Invitation sent successfully.');
      setError('');
      setEmail('');
      setUsername('');
    },
    onError: (err) => {
      setSuccess('');
      setError(err.response?.data?.error || 'Could not send invitation.');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');
    inviteMutation.mutate();
  };

  return (
    <div className="rounded-xl border border-indigo-100 bg-linear-to-br from-indigo-50/80 to-violet-50/50 p-4">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <UserPlus className="h-4 w-4" />
        </div>
        <div className="text-left">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-900">
            Invite participant
          </h3>
          <p className="text-[11px] text-indigo-700/80">B2B email onboarding</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-2 sm:grid-cols-2">
        <label className="block sm:col-span-1">
          <span className="text-[11px] font-medium text-slate-600">Email</span>
          <div className="relative mt-1">
            <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="participant@company.com"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </label>

        <label className="block sm:col-span-1">
          <span className="text-[11px] font-medium text-slate-600">Username</span>
          <input
            type="text"
            required
            minLength={2}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="sara"
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
          />
        </label>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={inviteMutation.isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {inviteMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            Send invitation email
          </button>
        </div>
      </form>

      {success && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{success}</p>
      )}
      {error && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
      )}
    </div>
  );
}
