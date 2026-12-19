import React, { useState } from 'react';
import { BookOpen, Moon, Sun } from 'lucide-react';
import {
  getFriendlyErrorMessage,
  resetPasswordWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import { useTeacherDesk } from '../context/TeacherDeskContext';

type AuthMode = 'signin' | 'signup' | 'reset';

export function SignInView() {
  const { theme, toggleTheme } = useTeacherDesk();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await resetPasswordWithEmail(cleanEmail);
        setNotice('Password reset link sent. Check your inbox and spam folder.');
      } catch (err) {
        setError(getFriendlyErrorMessage(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup' && !fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(fullName.trim(), cleanEmail, password);
      } else {
        await signInWithEmail(cleanEmail, password);
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] dark:bg-[#111614] text-[#1C2421] dark:text-[#EDF1EE]">
      <header className="flex items-center justify-between px-6 sm:px-10 py-5 border-b border-[#E4E5E0] dark:border-[#27312C]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2F664D] text-white">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            TeacherDesk
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle light or dark mode"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-[#1C2421] dark:text-[#EDF1EE] max-w-xl">
              Student records and report cards, kept calm and orderly.
            </h1>
            <p className="text-base leading-relaxed text-[#5C6660] dark:text-[#9AA69F] max-w-lg">
              Organize your classes, enter examination marks in a fast keyboard grid, compute weighted yearly results automatically, and download formal framed PDF report cards in one click.
            </p>
            <div className="pt-2 grid sm:grid-cols-3 gap-6 border-t border-[#E4E5E0] dark:border-[#27312C]">
              <div>
                <p className="text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                  Saved in Firebase
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
                  Your email, school profile, students, marks, and remarks sync securely to your private cloud account.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                  Automatic grading
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
                  Totals, percentages, GPA, class ranks, and subject averages update as you type.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                  Batch PDF marksheets
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
                  Print or export a framed institutional report card for one student or the whole class.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-7 sm:p-8">
              {mode !== 'reset' && (
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#E8EAE5] dark:bg-[#1E2622] p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-white dark:bg-[#2B3732] text-[#1C2421] dark:text-[#EDF1EE] shadow-xs'
                        : 'text-[#5C6660] dark:text-[#9AA69F]'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-white dark:bg-[#2B3732] text-[#1C2421] dark:text-[#EDF1EE] shadow-xs'
                        : 'text-[#5C6660] dark:text-[#9AA69F]'
                    }`}
                  >
                    Create account
                  </button>
                </div>
              )}

              <h2 className="font-display text-lg font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                {mode === 'signin'
                  ? 'Sign in to TeacherDesk'
                  : mode === 'signup'
                    ? 'Create your teacher account'
                    : 'Reset your password'}
              </h2>
              <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                {mode === 'reset'
                  ? 'Enter your email and we will send you a password reset link.'
                  : 'All your classes, students, and marks save automatically.'}
              </p>

              <form onSubmit={handleEmailSubmit} className="mt-5 space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                      Full name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Priya Sharma"
                      maxLength={120}
                      autoComplete="name"
                      className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teacher@school.edu"
                    autoComplete="email"
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-[11px] font-medium text-[#2F664D] dark:text-[#5FA684] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className="w-full rounded-lg bg-[#2F664D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#25523D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F664D] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#18201D] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy
                    ? 'Please wait…'
                    : mode === 'signin'
                      ? 'Sign in with email'
                      : mode === 'signup'
                        ? 'Create account'
                        : 'Send reset link'}
                </button>
              </form>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="mt-3 w-full text-center text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] cursor-pointer"
                >
                  Back to sign in
                </button>
              )}

              {mode !== 'reset' && (
                <>
                  <div className="my-5 flex items-center gap-3 text-[11px] text-[#5C6660] dark:text-[#9AA69F]">
                    <div className="flex-1 h-px bg-[#E4E5E0] dark:bg-[#27312C]" />
                    <span>or</span>
                    <div className="flex-1 h-px bg-[#E4E5E0] dark:bg-[#27312C]" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={busy || googleBusy}
                    className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-4 py-2.5 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                    {googleBusy ? 'Opening Google Sign-In…' : 'Continue with Google'}
                  </button>
                </>
              )}

              {notice && (
                <div className="mt-4 rounded-lg border border-[#BFD5C8] dark:border-[#2E4F3D] bg-[#EBF2EE] dark:bg-[#1A2922] px-3.5 py-2.5 text-xs text-[#1E7A4C] dark:text-[#5FA684]">
                  {notice}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2.5 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
                >
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
