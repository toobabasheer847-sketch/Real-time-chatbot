import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { signup } from '../api/auth';
import AuthShell, {
  AuthButton,
  AuthError,
  AuthLink,
  inputClass,
  labelClass,
} from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';

export default function Signup() {
  const navigate = useNavigate();
  const { loginSession } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const passwordsMatch = password === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && !passwordsMatch;
  const canSubmit =
    passwordsMatch &&
    password.length >= 6 &&
    firstName.trim() &&
    lastName.trim() &&
    email.trim() &&
    phoneNumber.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    setError('');
    setLoading(true);

    try {
      const data = await signup({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        password,
      });
      loginSession(data.token, { ...data.user, role: data.user?.role ?? data.role });
      navigate('/chat', { replace: true });
    } catch (err) {
      if (!err.response) {
        setError(
          'Cannot reach the server. Start the Go backend: cd chatbot-backend && go run ./cmd/server',
        );
      } else {
        setError(err.response?.data?.error || 'Signup failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Get started with TalkFlow in seconds. Secure messaging built for modern teams."
      footer={
        <>
          <p className="text-center text-sm text-slate-500">
            Already have an account? <AuthLink to="/login">Sign in</AuthLink>
          </p>
          <p className="text-center">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-slate-400 transition hover:text-indigo-600"
            >
              Forgot password?
            </Link>
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-left">
            <span className={labelClass}>First name</span>
            <input
              type="text"
              required
              minLength={1}
              maxLength={100}
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={inputClass}
              placeholder="Jane"
            />
          </label>
          <label className="block text-left">
            <span className={labelClass}>Last name</span>
            <input
              type="text"
              required
              minLength={1}
              maxLength={100}
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className={inputClass}
              placeholder="Doe"
            />
          </label>
        </div>

        <label className="block text-left">
          <span className={labelClass}>Email</span>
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

        <label className="block text-left">
          <span className={labelClass}>Phone number</span>
          <input
            type="tel"
            required
            minLength={7}
            maxLength={20}
            autoComplete="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className={inputClass}
            placeholder="+1 (555) 000-0000"
          />
        </label>

        <label className="block text-left">
          <span className={labelClass}>Password</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder="At least 6 characters"
          />
        </label>

        <label className="block text-left">
          <span className={labelClass}>Confirm password</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={`${inputClass} ${showMismatch ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : ''}`}
            placeholder="Repeat your password"
          />
          {showMismatch && (
            <p className="mt-1.5 text-xs font-medium text-red-600">Passwords do not match.</p>
          )}
        </label>

        <AuthError message={error} />

        <AuthButton loading={loading} disabled={!canSubmit}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign up
        </AuthButton>
      </form>
    </AuthShell>
  );
}
