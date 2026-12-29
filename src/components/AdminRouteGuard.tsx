import type { ReactNode } from 'react';
import { ArrowLeft, LogIn, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BrandCrest } from './BrandMark';
import { isAuthorizedAdminEmail } from '../lib/adminConfig';

interface AdminRouteGuardProps {
  authReady: boolean;
  firebaseUser: User | null;
  authBusy: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onReturnHome: () => void;
  children: ReactNode;
}

export function AdminRouteGuard({
  authReady,
  firebaseUser,
  authBusy,
  authError,
  onSignIn,
  onSignOut,
  onReturnHome,
  children,
}: AdminRouteGuardProps) {
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <BrandCrest className="w-12 h-12 mx-auto" />
          <p className="text-sm text-[#B8B0C8]">Checking administrator session…</p>
        </div>
      </div>
    );
  }

  // Case 1: Not logged in -> clean Sign in with Google screen
  if (!firebaseUser) {
    return (
      <main className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex items-center justify-center p-6">
        <section className="w-full max-w-md rounded-2xl bg-[#110E18] border border-[#D4AF37]/30 p-7 sm:p-8 text-center space-y-6">
          <BrandCrest className="w-14 h-14 mx-auto" />

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs text-[#C4B5FD]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Protected route · /admin</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#F5DF96] tracking-wide">
              Admin Sign In
            </h1>
            <p className="text-sm text-[#B8B0C8] leading-relaxed">
              Sign in with your authorized Google account to access the NUMBER 20 Admin Panel.
            </p>
          </div>

          {authError && (
            <p
              role="alert"
              className="text-xs text-[#FECACA] bg-[#3B1520]/80 border border-[#F87171]/30 rounded-lg px-3.5 py-2.5 text-left"
            >
              {authError}
            </p>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#D4AF37] text-[#09080D] text-sm font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {authBusy ? 'Connecting to Google…' : 'Sign in with Google'}
            </button>

            <button
              type="button"
              onClick={onReturnHome}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/12 text-xs font-medium text-[#C4B9D6] hover:text-[#F5F2FA] hover:bg-[#181422] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to NUMBER 20
            </button>
          </div>
        </section>
      </main>
    );
  }

  // Case 2: Signed in, but email does NOT match allowlist or is unverified -> strict Access Denied
  if (!isAuthorizedAdminEmail(firebaseUser.email, firebaseUser.emailVerified)) {
    return (
      <main className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex items-center justify-center p-6">
        <section
          role="alert"
          className="w-full max-w-md rounded-2xl bg-[#110E18] border border-[#F87171]/35 p-7 sm:p-8 text-center space-y-5"
        >
          <div className="mx-auto w-14 h-14 rounded-full bg-[#3B1520] flex items-center justify-center text-[#FCA5A5]">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-[#F5DF96]">
              Access Denied
            </h1>
            <p className="text-sm text-[#C4B9D6] leading-relaxed">
              The signed-in Google account is not authorized to open the Admin Panel.
            </p>
            <p className="text-xs font-mono text-[#FCA5A5] break-all pt-1">
              {firebaseUser.email || 'Unknown account'}
              {firebaseUser.emailVerified === false ? ' (email not verified)' : ''}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] text-[#09080D] text-sm font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" />
              {authBusy ? 'Signing out…' : 'Sign Out'}
            </button>

            <button
              type="button"
              onClick={onReturnHome}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/12 text-xs font-medium text-[#C4B9D6] hover:text-[#F5F2FA] hover:bg-[#181422] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Play Arena
            </button>
          </div>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
