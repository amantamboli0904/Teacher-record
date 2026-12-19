import { useState } from 'react';
import { BookOpen, Moon, Sun } from 'lucide-react';
import { getFriendlyErrorMessage, signInWithGoogle } from '../lib/firebase';
import { useTeacherDesk } from '../context/TeacherDeskContext';

export function SignInView() {
  const { theme, toggleTheme } = useTeacherDesk();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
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
                  Private by design
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
                  Every roster, mark sheet, and remark belongs strictly to your Google account.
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
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-8">
              <h2 className="font-display text-xl font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                Sign in to your desk
              </h2>
              <p className="mt-2 text-sm text-[#5C6660] dark:text-[#9AA69F]">
                Use your Google account to create or access your classroom workspace.
              </p>

              <button
                type="button"
                onClick={handleSignIn}
                disabled={busy}
                className="mt-6 w-full inline-flex items-center justify-center gap-3 rounded-lg bg-[#2F664D] px-5 py-3 text-sm font-medium text-white hover:bg-[#25523D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F664D] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#18201D] transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {busy ? 'Opening Google Sign-In…' : 'Continue with Google'}
              </button>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2.5 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
                >
                  {error}
                </div>
              )}

              <p className="mt-6 text-xs leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
                First time here? Your personal school profile and grading scale will be ready immediately after signing in.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
