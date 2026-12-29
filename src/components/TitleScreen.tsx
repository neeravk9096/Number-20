import { useEffect } from 'react';
import { ArrowRight, LogIn } from 'lucide-react';
import { TitleLockupSvg } from './BrandMark';

interface TitleScreenProps {
  onStart: () => void;
  onSignIn: () => void;
  onOpenDonate?: () => void;
  isSignedIn: boolean;
  authBusy: boolean;
}

const TITLE_BG_SRC = '/src/assets/images/title_bg_1798548342659.jpg';

export function TitleScreen({ onStart, onSignIn, onOpenDonate, isSignedIn, authBusy }: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#09080D] flex flex-col justify-between">
      <div className="absolute inset-0">
        <img
          src={TITLE_BG_SRC}
          alt="Brushed gold geometric vault ring framed against obsidian stone and amethyst haze"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-right opacity-90"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#09080D] via-[#09080D]/80 via-45% to-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#09080D]/90 via-transparent to-[#09080D]/35"
          aria-hidden="true"
        />
      </div>

      <div className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-12 pt-10">
        <span className="text-xs text-[#A79CB9] tracking-wide">
          Standalone edition · Virtual points only
        </span>
      </div>

      <section className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-12 py-12">
        <div className="max-w-xl space-y-8 n20-card-in">
          <TitleLockupSvg />

          <p className="text-sm sm:text-base text-[#B8B0C8] leading-relaxed max-w-md">
            Select one number from 1 to 20 before each countdown closes. Every round locks on a pre-committed SHA-256 hash so any player can verify the winning draw.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#D4AF37] text-[#09080D] text-sm font-semibold tracking-wide hover:bg-[#E8C964] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_24px_rgba(212,175,55,0.22)]"
            >
              Enter Arena
              <ArrowRight className="w-4 h-4" />
            </button>

            {!isSignedIn && (
              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  await onSignIn();
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg border border-[#8B5CF6]/45 bg-[#1B132B]/70 text-[#EFEAF8] text-sm font-medium hover:border-[#A78BFA] hover:bg-[#24193A] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 text-[#A78BFA]" />
                {authBusy ? 'Connecting…' : 'Sign in with Google'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9D93B2] pt-2">
            <span>Exact match · <strong className="text-[#F5DF96] font-mono tabular-nums">18×</strong></span>
            <span aria-hidden="true">·</span>
            <span>Neighbor (±1) · <strong className="text-[#C4B5FD] font-mono tabular-nums">2×</strong></span>
            <span aria-hidden="true">·</span>
            <span>Starter balance · <strong className="text-[#EFEAF8] font-mono tabular-nums">1,000 pts</strong></span>
          </div>
        </div>
      </section>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-12 pb-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#8D83A1]">
        <p>Click or tap a card (1–20) · Enter to Start · Virtual Points Only</p>
        <div className="flex items-center gap-4">
          <span>No real-money deposits or cash prizes</span>
          {onOpenDonate && (
            <button
              type="button"
              onClick={onOpenDonate}
              className="text-[#C4B5FD] hover:text-[#F5DF96] transition-colors cursor-pointer whitespace-nowrap"
            >
              Donate / Community Help
            </button>
          )}
        </div>
      </footer>
    </main>
  );
}
