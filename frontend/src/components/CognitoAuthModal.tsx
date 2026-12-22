import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  confirmSignUpCode,
  resendSignUpCode,
  signInWithPassword,
  signUpWithEmail,
} from '../lib/cognitoAuth';
import { SnowflakeIcon } from './illustrations/WinterIcons';

export function CognitoAuthModal() {
  const {
    authMode,
    authModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    completeDirectSignIn,
    isDemoAvailable,
    signInAsDemoUser,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'signup'>(authModalTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setTab(authModalTab);
      setError(null);
      setNotice(null);
    }
  }, [authModalOpen, authModalTab]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, submitting, closeAuthModal]);

  if (authMode !== 'cognito' || !authModalOpen) {
    return null;
  }

  const switchTab = (next: 'login' | 'signup') => {
    setTab(next);
    setAwaitingCode(false);
    setError(null);
    setNotice(null);
    openAuthModal(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPassword(email, password);
      await completeDirectSignIn();
      setPassword('');
      closeAuthModal();
    } catch (err: any) {
      if (err?.code === 'UserNotConfirmedException') {
        setTab('signup');
        setAwaitingCode(true);
        setNotice('Your email is not verified yet. Enter the 6-digit code sent to your inbox.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!name.trim() || !email.trim() || !password) {
      setError('Fill in your name, email, and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpWithEmail(name, email, password);
      if (res.userConfirmed) {
        await signInWithPassword(email, password);
        await completeDirectSignIn();
        setPassword('');
        closeAuthModal();
      } else {
        setAwaitingCode(true);
        setNotice(`Verification code sent to ${email.trim().toLowerCase()}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!code.trim()) {
      setError('Enter the verification code from your email.');
      return;
    }

    setSubmitting(true);
    try {
      await confirmSignUpCode(email, code);
      if (password) {
        await signInWithPassword(email, password);
        await completeDirectSignIn();
        setPassword('');
        setCode('');
        setAwaitingCode(false);
        closeAuthModal();
      } else {
        setAwaitingCode(false);
        setCode('');
        setTab('login');
        setNotice('Email verified! You can now log in with your password.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await resendSignUpCode(email);
      setNotice(`A fresh verification code was sent to ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoAccess = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await signInAsDemoUser();
      setPassword('');
      closeAuthModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kambal-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) closeAuthModal();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-midnight/15 bg-ivory-paper text-midnight shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-midnight/10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-gold/20 text-pine">
              <SnowflakeIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 id="kambal-auth-title" className="font-display text-lg font-bold leading-tight">
                {awaitingCode
                  ? 'Verify your email'
                  : tab === 'login'
                    ? 'Sign in to Kambal'
                    : 'Create volunteer account'}
              </h2>
              <p className="text-xs text-midnight-muted">AWS Cognito · Instant winter relief dispatch</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            disabled={submitting}
            aria-label="Close sign in dialog"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-midnight-muted hover:text-midnight hover:bg-midnight/5"
          >
            ✕
          </button>
        </div>

        {!awaitingCode && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 rounded-xl bg-midnight/5 p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`min-h-[38px] rounded-lg transition ${
                  tab === 'login'
                    ? 'bg-amber-gold text-midnight shadow-sm'
                    : 'text-midnight-muted hover:text-midnight'
                }`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => switchTab('signup')}
                className={`min-h-[38px] rounded-lg transition ${
                  tab === 'signup'
                    ? 'bg-amber-gold text-midnight shadow-sm'
                    : 'text-midnight-muted hover:text-midnight'
                }`}
              >
                Sign up
              </button>
            </div>
          </div>
        )}

        <div className="px-6 py-5">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-xl border border-pine/30 bg-pine/10 px-3.5 py-2.5 text-xs font-medium text-pine">
              {notice}
            </div>
          )}

          {awaitingCode ? (
            <form onSubmit={(e) => void handleConfirmCode(e)} className="space-y-4">
              <div>
                <label htmlFor="auth-code" className="block text-xs font-semibold text-midnight-muted mb-1.5">
                  6-digit verification code
                </label>
                <input
                  id="auth-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-midnight/15 bg-white/80 dark:bg-black/20 px-3.5 text-sm tracking-widest text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 disabled:opacity-60 font-bold text-sm text-midnight shadow-sm"
              >
                {submitting ? 'Verifying…' : 'Verify & continue'}
              </button>

              <div className="flex items-center justify-between text-xs text-midnight-muted pt-1">
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={submitting}
                  className="underline hover:text-midnight"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAwaitingCode(false);
                    setError(null);
                  }}
                  className="underline hover:text-midnight"
                >
                  Back
                </button>
              </div>
            </form>
          ) : tab === 'login' ? (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-midnight-muted mb-1.5">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-midnight/15 bg-white/80 dark:bg-black/20 px-3.5 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-midnight-muted mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full min-h-[44px] rounded-xl border border-midnight/15 bg-white/80 dark:bg-black/20 pl-3.5 pr-14 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-midnight-muted hover:text-midnight"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 disabled:opacity-60 font-bold text-sm text-midnight shadow-sm"
              >
                {submitting ? 'Signing in…' : 'Log in'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleSignUp(e)} className="space-y-4">
              <div>
                <label htmlFor="signup-name" className="block text-xs font-semibold text-midnight-muted mb-1.5">
                  Full name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Sharma"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-midnight/15 bg-white/80 dark:bg-black/20 px-3.5 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
                />
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-xs font-semibold text-midnight-muted mb-1.5">
                  Email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-midnight/15 bg-white/80 dark:bg-black/20 px-3.5 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-xs font-semibold text-midnight-muted mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, upper, lower & number"
                    required
                    minLength={8}
                    className="w-full min-h-[44px] rounded-xl border border-midnight/15 bg-white/80 dark:bg-black/20 pl-3.5 pr-14 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-midnight-muted hover:text-midnight"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-midnight-muted">
                  At least 8 characters with uppercase, lowercase, and a number.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 disabled:opacity-60 font-bold text-sm text-midnight shadow-sm"
              >
                {submitting ? 'Creating account…' : 'Sign up as Volunteer'}
              </button>
            </form>
          )}

          {!awaitingCode && isDemoAvailable && (
            <div className="mt-5 pt-4 border-t border-midnight/10 space-y-2 text-center">
              <p className="text-xs text-midnight-muted">Just want to try the app?</p>
              <button
                type="button"
                onClick={() => void handleDemoAccess()}
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:opacity-60 font-bold text-sm text-ivory shadow-sm transition"
              >
                {submitting ? 'Entering Demo Mode…' : 'Continue in Demo Mode'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
