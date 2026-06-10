import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { login } from '../api/auth';
import AuthShell, {
  AuthButton,
  AuthError,
  AuthLink,
  inputClass,
  labelClass,
} from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { loginSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await login({ email: email.trim(), password });
      loginSession(data.token, { ...data.user, role: data.user?.role ?? data.role });
      navigate('/chat', { replace: true });
    } catch (err) {
      if (!err.response) {
        setError(
          'Cannot reach the server. Start the Go backend: cd chatbot-backend && go run ./cmd/server',
        );
      } else {
        setError(err.response?.data?.error || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your workspace to continue collaborating in real time."
      footer={
        <p className="text-center text-sm text-slate-500">
          Don&apos;t have an account? <AuthLink to="/signup">Create one</AuthLink>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block text-left">
          <span className={labelClass}>Email address</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            placeholder="you@company.com"
          />
        </label>

        <div className="block text-left">
          <div className="flex items-center justify-between gap-2">
            <span className={labelClass}>Password</span>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-500"
            >
              Forgot password?
            </Link>
          </div>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder="••••••••"
          />
        </div>

        <AuthError message={error} />

        <AuthButton loading={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign in
        </AuthButton>
      </form>
    </AuthShell>
  );
}
