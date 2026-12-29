import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Award, Heart, History, LayoutGrid, Shield, User, X } from 'lucide-react';
import { BrandCrest } from './components/BrandMark';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TitleScreen } from './components/TitleScreen';
import { PlayArena } from './components/PlayArena';
import { HistoryView } from './components/HistoryView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminRouteGuard } from './components/AdminRouteGuard';
import { DonateView } from './components/DonateView';
import { RevealModal } from './components/RevealModal';
import { useNumber20Store } from './hooks/useNumber20Store';
import { playRevealTone } from './lib/sound';
import type { NavTab } from './lib/types';

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof LayoutGrid }[] = [
  { id: 'play', label: 'Play', shortLabel: 'Play', icon: LayoutGrid },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
  { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Board', icon: Award },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User },
  { id: 'admin', label: 'Admin', shortLabel: 'Admin', icon: Shield },
];

function isAdminPathname(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/admin';
}

function isDonatePathname(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/donate';
}

function Number20App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isAdminPathname(window.location.pathname);
  });
  const [isDonateRoute, setIsDonateRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isDonatePathname(window.location.pathname);
  });
  const [entered, setEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      isAdminPathname(window.location.pathname) ||
      isDonatePathname(window.location.pathname) ||
      new URLSearchParams(window.location.search).get('autostart') === '1'
    );
  });
  const [activeTab, setActiveTab] = useState<NavTab>('play');

  const store = useNumber20Store();

  const visibleNavItems = NAV_ITEMS.filter((item) => item.id !== 'admin' || store.isAdmin);

  useEffect(() => {
    const handlePopState = () => {
      const onAdmin = isAdminPathname(window.location.pathname);
      const onDonate = isDonatePathname(window.location.pathname);
      setIsAdminRoute(onAdmin);
      setIsDonateRoute(onDonate);
      if (onAdmin || onDonate) {
        setEntered(true);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.body.dataset.state = isAdminRoute
      ? 'admin'
      : isDonateRoute
        ? 'donate'
        : entered
          ? 'playing'
          : 'title';
  }, [entered, isAdminRoute, isDonateRoute]);

  useEffect(() => {
    if (store.latestReveal) {
      const won =
        store.latestReveal.playerPrediction?.status === 'won' ||
        store.latestReveal.playerPrediction?.status === 'adjacent';
      playRevealTone(won);
    }
  }, [store.latestReveal]);

  const openDonate = useCallback(() => {
    if (typeof window !== 'undefined' && !isDonatePathname(window.location.pathname)) {
      window.history.pushState({}, '', '/donate');
    }
    setIsAdminRoute(false);
    setIsDonateRoute(true);
    setEntered(true);
  }, []);

  const navigateTo = useCallback((tab: NavTab) => {
    if (tab === 'admin') {
      if (typeof window !== 'undefined' && !isAdminPathname(window.location.pathname)) {
        window.history.pushState({}, '', '/admin');
      }
      setIsDonateRoute(false);
      setIsAdminRoute(true);
      setEntered(true);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      (isAdminPathname(window.location.pathname) || isDonatePathname(window.location.pathname))
    ) {
      window.history.pushState({}, '', '/');
    }
    setIsAdminRoute(false);
    setIsDonateRoute(false);
    setActiveTab(tab);
    setEntered(true);
  }, []);

  const handleEnterArena = useCallback(() => {
    setEntered(true);
    document.body.dataset.state = 'playing';
  }, []);

  if (isAdminRoute) {
    return (
      <AdminRouteGuard
        authReady={store.authReady}
        firebaseUser={store.firebaseUser}
        authBusy={store.authBusy}
        authError={store.authError}
        onSignIn={store.signInWithGoogle}
        onSignOut={store.logout}
        onReturnHome={() => navigateTo('play')}
      >
        <div className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex flex-col">
          <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-white/8 bg-[#09080D]/95">
            <div className="w-full max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => navigateTo('play')}
                className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BrandCrest className="w-7 h-7" />
                <span className="font-display text-base sm:text-lg font-bold tracking-[0.14em] text-[#F5DF96]">
                  NUMBER 20
                </span>
                <span className="hidden sm:inline-block text-xs font-medium text-[#A78BFA] border border-[#8B5CF6]/35 bg-[#1B132B] px-2 py-0.5 rounded-md">
                  Admin
                </span>
              </button>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateTo('play')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/12 bg-[#14101E] text-xs font-medium text-[#C4B9D6] hover:text-[#F5F2FA] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Back to Arena</span>
                  <span className="sm:hidden">Arena</span>
                </button>
                <button
                  type="button"
                  onClick={store.logout}
                  disabled={store.authBusy}
                  className="px-4 py-2 rounded-lg border border-white/14 bg-[#181422] text-xs font-medium text-[#EFEAF8] hover:border-[#D4AF37]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Sign out
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
            {store.notice && (
              <div
                role="status"
                className={`mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs sm:text-sm ${
                  store.notice.type === 'success'
                    ? 'bg-[#13261E]/85 border-[#34D399]/35 text-[#A7F3D0]'
                    : store.notice.type === 'error'
                      ? 'bg-[#3B1520]/85 border-[#F87171]/35 text-[#FECACA]'
                      : 'bg-[#1B132B]/90 border-[#8B5CF6]/40 text-[#DDD6FE]'
                }`}
              >
                <span>{store.notice.text}</span>
                <button
                  type="button"
                  onClick={() => store.setNotice(null)}
                  aria-label="Dismiss message"
                  className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <AdminDashboard
              isCloudMode={store.isCloudMode}
              isAdmin={store.isAdmin}
              rounds={store.rounds}
              users={store.adminUsers}
              publicProfiles={store.leaderboard}
              predictions={store.allPredictions}
              adminLogs={store.adminLogs}
              donations={store.donations}
              pendingDraw={store.pendingDraw}
              busyAction={store.busyAction}
              onRefreshAdmin={store.refreshAdminData}
              onCreateRound={store.createRound}
              onSetRoundStatus={store.setRoundStatus}
              onGenerateDraw={store.generateVerifiableResult}
              onPublishResult={store.publishResult}
              onToggleUserStatus={store.togglePlayerStatus}
              onAdjustPoints={store.adjustPlayerPoints}
              onUpdateDonationStatus={store.updateDonationStatus}
            />
          </main>
        </div>
      </AdminRouteGuard>
    );
  }

  if (isDonateRoute) {
    return (
      <DonateView
        currentUserUid={store.firebaseUser?.uid}
        onReturnHome={() => navigateTo('play')}
      />
    );
  }

  if (!entered) {
    return (
      <TitleScreen
        onStart={handleEnterArena}
        onSignIn={async () => {
          await store.signInWithGoogle();
          setEntered(true);
        }}
        onOpenDonate={openDonate}
        isSignedIn={store.isCloudMode}
        authBusy={store.authBusy}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex flex-col">
      {/* Top Bar Contract: Brand — concise nav links (Admin hidden for non-admins) — 1 primary action */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-white/8 bg-[#09080D]/95">
        <div className="w-full max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => navigateTo('play')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandCrest className="w-7 h-7" />
            <span className="font-display text-base sm:text-lg font-bold tracking-[0.14em] text-[#F5DF96]">
              NUMBER 20
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {visibleNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#F5DF96] border-[#D4AF37]'
                      : 'text-[#B8B0C8] border-transparent hover:text-[#F5F2FA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openDonate}
              aria-label="Donate / Community Help"
              title="Donate / Community Help"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-white/10 bg-[#14101E] text-xs font-medium text-[#C4B5FD] hover:text-[#F5DF96] hover:border-[#D4AF37]/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Heart className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="hidden sm:inline">Donate</span>
            </button>
            {store.isCloudMode ? (
              <button
                type="button"
                onClick={store.logout}
                disabled={store.authBusy}
                className="px-4 py-2 rounded-lg border border-white/14 bg-[#181422] text-xs font-medium text-[#EFEAF8] hover:border-[#D4AF37]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={store.signInWithGoogle}
                disabled={store.authBusy}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09080D] text-xs font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {store.authBusy ? 'Connecting…' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-12">
        {store.notice && (
          <div
            role="status"
            className={`mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs sm:text-sm ${
              store.notice.type === 'success'
                ? 'bg-[#13261E]/85 border-[#34D399]/35 text-[#A7F3D0]'
                : store.notice.type === 'error'
                  ? 'bg-[#3B1520]/85 border-[#F87171]/35 text-[#FECACA]'
                  : 'bg-[#1B132B]/90 border-[#8B5CF6]/40 text-[#DDD6FE]'
            }`}
          >
            <span>{store.notice.text}</span>
            <button
              type="button"
              onClick={() => store.setNotice(null)}
              aria-label="Dismiss message"
              className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {activeTab === 'play' && (
          <PlayArena
            player={store.player}
            wallet={store.wallet}
            activeRound={store.activeRound}
            currentPrediction={store.currentRoundPrediction}
            recentResults={store.results}
            nowMs={store.nowMs}
            isCloudMode={store.isCloudMode}
            busyAction={store.busyAction}
            onSubmitPrediction={store.submitPrediction}
            onOpenHistory={() => navigateTo('history')}
            onSignIn={store.signInWithGoogle}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView predictions={store.myPredictions} results={store.results} />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardView profiles={store.leaderboard} currentUserId={store.player.uid} />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            player={store.player}
            wallet={store.wallet}
            predictions={store.myPredictions}
            transactions={store.myTransactions}
            isCloudMode={store.isCloudMode}
            isAdmin={store.isAdmin}
            authBusy={store.authBusy}
            busyAction={store.busyAction}
            onUpdateDisplayName={store.updateDisplayName}
            onSignIn={store.signInWithGoogle}
            onLogout={store.logout}
            onResetSandbox={store.resetSandbox}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-white/6 py-5 px-8 text-xs text-[#7D7394]">
        <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-4">
          <span>NUMBER 20 · Predict. Play. Score.</span>
          <div className="flex items-center gap-5">
            <span>Virtual points only · Independent project · No real-money prizes</span>
            <button
              type="button"
              onClick={openDonate}
              className="text-[#C4B5FD] hover:text-[#F5DF96] transition-colors cursor-pointer whitespace-nowrap"
            >
              Donate / Community Help
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Dock (<= 14% viewport height combined with header) */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-white/10 bg-[#0B0912]/98 grid ${
          visibleNavItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#F5DF96]' : 'text-[#8D83A1]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Result Reveal Modal */}
      {store.latestReveal && (
        <RevealModal
          round={store.latestReveal.round}
          result={store.latestReveal.result}
          prediction={store.latestReveal.playerPrediction}
          onClose={() => store.setLatestReveal(null)}
          onVerify={() => navigateTo('history')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Number20App />
    </ErrorBoundary>
  );
}
