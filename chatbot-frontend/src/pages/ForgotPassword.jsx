import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import AuthShell from '../components/AuthShell';
import { BRAND_NAME } from '../config';

export default function ForgotPassword() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Password reset is managed by your workspace admin. Contact them or use your invitation email if you were invited to TalkFlow."
      footer={
        <p className="text-center text-sm text-slate-500">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </p>
      }
    >
      <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-4 text-center text-sm text-slate-600">
        If you already have an active {BRAND_NAME} account, ask your administrator to send a
        new invitation, or sign in with the email and password you chose at registration.
      </div>
    </AuthShell>
  );
}
