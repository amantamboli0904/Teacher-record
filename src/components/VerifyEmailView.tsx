import { useState } from 'react';
import { BookOpen, LogOut, Mail, RefreshCw } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import {
  getFriendlyErrorMessage,
  resendVerificationEmail,
  signOutTeacher,
} from '../lib/firebase';

export function VerifyEmailView() {
  const { user, recheckEmailVerification } = useTeacherDesk();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleCheck = async () => {
    setError('');
    setNotice('');
    setChecking(true);
    try {
      const verified = await recheckEmailVerification();
      if (!verified) {
        setNotice('Email is not verified yet. Click the link we sent to your inbox, then try again.');
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setNotice('');
    setResending(true);
    try {
      await resendVerificationEmail();
      setNotice('Verification email sent again. Check your inbox and spam folder.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] dark:bg-[#111614] text-[#1C2421] dark:text-[#EDF1EE]">
      <header className="flex items-center justify-between px-6 sm:px-10 py-5 border-b border-[#E4E5E0] dark:border-[#27312C]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2F664D] text-white">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight">TeacherDesk</span>
        </div>
        <button
          type="button"
          onClick={() => signOutTeacher()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-1.5 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <Mail className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-display text-xl font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            Verify your email
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
            We sent a verification link to{' '}
            <strong className="text-[#1C2421] dark:text-[#EDF1EE]">{user?.email}</strong>. Verify it to keep your student records private and unlock your workspace.
          </p>

          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F664D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#25523D] transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking…' : "I've verified — Continue"}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="mt-3 w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-4 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] transition-colors cursor-pointer disabled:opacity-60"
          >
            {resending ? 'Sending…' : 'Resend verification email'}
          </button>

          {notice && (
            <div className="mt-4 rounded-lg border border-[#BFD5C8] dark:border-[#2E4F3D] bg-[#EBF2EE] dark:bg-[#1A2922] px-3.5 py-2 text-xs text-[#1E7A4C] dark:text-[#5FA684]">
              {notice}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
            >
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
