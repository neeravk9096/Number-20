import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Info,
  Send,
} from 'lucide-react';
import { BrandCrest } from './BrandMark';
import {
  DEFAULT_DONATION_QR_URL,
  DONATION_QR_URL,
  DONATION_RECIPIENT_NAME,
  DONATION_UPI_ID,
  validateDonationInput,
} from '../lib/donationConfig';
import { submitDonationNoteInFirestore } from '../lib/firestoreService';

interface DonateViewProps {
  currentUserUid?: string;
  onReturnHome: () => void;
}

export function DonateView({ currentUserUid, onReturnHome }: DonateViewProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  // Optional donor record form state
  const [donorName, setDonorName] = useState('');
  const [amountInr, setAmountInr] = useState('');
  const [utrReference, setUtrReference] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{
    donationId: string;
    donorName: string;
    amountInr: number;
    utrReference: string;
  } | null>(null);

  const handleCopyUpi = async () => {
    setCopyError(null);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(DONATION_UPI_ID);
      } else {
        const temp = document.createElement('textarea');
        temp.value = DONATION_UPI_ID;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(temp);
        if (!ok) throw new Error('Clipboard blocked');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError('Copy manually from the UPI ID box above.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validated = validateDonationInput({
      donorName,
      amountInr,
      utrReference,
      note,
    });
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }

    setSubmitting(true);
    try {
      const donationId = await submitDonationNoteInFirestore({
        donorName: validated.data.donorName,
        amountInr: validated.data.amountInr,
        utrReference: validated.data.utrReference,
        note: validated.data.note,
        submittedByUid: currentUserUid,
      });
      setSubmittedRef({
        donationId,
        donorName: validated.data.donorName,
        amountInr: validated.data.amountInr,
        utrReference: validated.data.utrReference,
      });
      setDonorName('');
      setAmountInr('');
      setUtrReference('');
      setNote('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not save your donor note right now. Please try again shortly.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09080D] text-[#F5F2FA] flex flex-col">
      {/* Clean Dedicated Top Bar */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-white/8 bg-[#09080D]/95">
        <div className="w-full max-w-5xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onReturnHome}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandCrest className="w-7 h-7" />
            <span className="font-display text-base sm:text-lg font-bold tracking-[0.14em] text-[#F5DF96]">
              NUMBER 20
            </span>
          </button>

          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/14 bg-[#181422] text-xs font-medium text-[#EFEAF8] hover:border-[#D4AF37]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Arena
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Heading & Transparency Note */}
        <section className="space-y-4 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
            <Heart className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Student-Led Community Drive · Voluntary Support</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5DF96] leading-tight">
            Help Us Support Those in Need
          </h1>

          <div className="rounded-2xl bg-[#110E18] border border-[#8B5CF6]/25 p-4 sm:p-5 flex gap-3.5 items-start">
            <Info className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-sm text-[#C4B9D6] leading-relaxed">
              <p>
                This is a <strong className="text-[#F5F2FA]">voluntary, student-led initiative</strong> to raise
                support for people in need in our community. It is <strong className="text-[#F5F2FA]">100% optional</strong> and
                has <strong className="text-[#F5DF96]">zero connection</strong> to the NUMBER 20 game, virtual points,
                predictions, rankings, or leaderboard.
              </p>
              <p className="text-xs text-[#9D93B2]">
                You are never required to donate to play NUMBER 20, and donating does not grant any points, rewards, or game advantages.
              </p>
            </div>
          </div>
        </section>

        {/* Two-column layout: UPI QR + Optional Record Note */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* UPI QR Card */}
          <div className="lg:col-span-6 rounded-2xl bg-[#110E18] border border-white/10 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#F5DF96]">
                  Scan &amp; Contribute via UPI
                </h2>
                <p className="text-xs text-[#9D93B2] mt-0.5">
                  Recipient: <span className="text-[#EFEAF8]">{DONATION_RECIPIENT_NAME}</span>
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#A78BFA] border border-[#8B5CF6]/35 bg-[#1B132B] px-2.5 py-1 rounded-md whitespace-nowrap">
                INR · UPI
              </span>
            </div>

            {/* Clean display frame: crops lower artwork only on the bundled tall poster */}
            <div className="mx-auto max-w-[300px] rounded-2xl overflow-hidden bg-[#0E0D0F] border border-[#D4AF37]/30 shadow-[0_0_32px_rgba(109,40,217,0.16)]">
              {DONATION_QR_URL === DEFAULT_DONATION_QR_URL ? (
                <div className="relative aspect-[1/1.0] w-full overflow-hidden bg-[#0E0D0F]">
                  <img
                    src={DONATION_QR_URL}
                    alt={`UPI QR code for ${DONATION_RECIPIENT_NAME} (${DONATION_UPI_ID})`}
                    className="absolute left-0 top-0 w-full h-auto select-none"
                  />
                </div>
              ) : (
                <div className="p-3 bg-white flex items-center justify-center">
                  <img
                    src={DONATION_QR_URL}
                    alt={`UPI QR code for ${DONATION_RECIPIENT_NAME} (${DONATION_UPI_ID})`}
                    className="w-full h-auto max-h-[320px] object-contain select-none"
                  />
                </div>
              )}
            </div>

            {/* UPI ID + One-Click Copy */}
            <div className="rounded-xl bg-[#0B0911] border border-white/12 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-[#9D93B2]">UPI ID</div>
                <div
                  data-testid="donation-upi-id"
                  className="font-mono text-sm sm:text-base text-[#F5DF96] break-all"
                >
                  {DONATION_UPI_ID}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-medium hover:bg-[#7C3AED] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#A7F3D0]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy UPI ID
                  </>
                )}
              </button>
            </div>
            {copyError && <p className="text-xs text-[#FCA5A5]">{copyError}</p>}

            {/* Download QR button for mobile users */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={DONATION_QR_URL}
                download="student-drive-upi-qr.jpeg"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/45 bg-[#1B1626] text-[#F5DF96] text-xs font-semibold hover:bg-[#241C33] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download QR
              </a>
            </div>
          </div>

          {/* Optional Donor Note Form */}
          <div className="lg:col-span-6 rounded-2xl bg-[#110E18] border border-white/10 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#F5DF96]">
                Optional Donor Note
              </h2>
              <p className="text-xs text-[#9D93B2] mt-1 leading-relaxed">
                Already contributed via UPI? Share your reference ID below so our student group can log and verify your contribution transparently. Completely optional—no points or rewards are given.
              </p>
            </div>

            {submittedRef ? (
              <div className="rounded-xl bg-[#13261E]/75 border border-[#34D399]/35 p-5 space-y-3">
                <div className="flex items-center gap-2 text-[#A7F3D0] font-medium text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Thank you — donor note recorded</span>
                </div>
                <p className="text-xs text-[#D1FAE5]/90 leading-relaxed">
                  We saved your note for <strong className="text-white">{submittedRef.donorName}</strong>{' '}
                  (<span className="font-mono">₹{submittedRef.amountInr}</span>, Ref:{' '}
                  <span className="font-mono">{submittedRef.utrReference}</span>) with status{' '}
                  <span className="font-mono text-[#F5DF96]">pending_verification</span> so our team can reconcile it against bank statements.
                </p>
                <p className="text-[11px] font-mono text-[#A7F3D0]/80">
                  Record ID: {submittedRef.donationId}
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="mt-1 px-3.5 py-2 rounded-lg border border-white/15 bg-[#0B0911] text-xs font-medium text-[#EFEAF8] hover:border-[#D4AF37]/50 cursor-pointer"
                >
                  Submit another note
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="donor-name" className="block text-xs text-[#B8B0C8]">
                    Name <span className="text-[#7D7394]">(optional — leave blank for Anonymous)</span>
                  </label>
                  <input
                    id="donor-name"
                    type="text"
                    maxLength={60}
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="Anonymous"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0911] border border-white/12 text-sm text-[#F5F2FA] placeholder:text-[#6E6583] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="donor-amount" className="block text-xs text-[#B8B0C8]">
                    Amount (INR) <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    id="donor-amount"
                    type="number"
                    min={1}
                    max={1000000}
                    step={1}
                    required
                    value={amountInr}
                    onChange={(e) => setAmountInr(e.target.value)}
                    placeholder="e.g. 100"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0911] border border-white/12 font-mono text-sm text-[#F5F2FA] placeholder:text-[#6E6583] focus:border-[#D4AF37] focus:outline-none tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="donor-utr" className="block text-xs text-[#B8B0C8]">
                    UTR / Transaction Reference ID <span className="text-[#D4AF37]">*</span>
                  </label>
                  <input
                    id="donor-utr"
                    type="text"
                    minLength={4}
                    maxLength={64}
                    required
                    value={utrReference}
                    onChange={(e) => setUtrReference(e.target.value)}
                    placeholder="e.g. 436412345678"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0911] border border-white/12 font-mono text-sm text-[#F5F2FA] placeholder:text-[#6E6583] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="donor-note" className="block text-xs text-[#B8B0C8]">
                    Short Message <span className="text-[#7D7394]">(optional)</span>
                  </label>
                  <textarea
                    id="donor-note"
                    rows={2}
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note for our student organizers"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0911] border border-white/12 text-sm text-[#F5F2FA] placeholder:text-[#6E6583] focus:border-[#D4AF37] focus:outline-none resize-none"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs text-[#FCA5A5] bg-[#3B1520]/70 border border-[#F87171]/35 rounded-lg px-3 py-2">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D4AF37] text-[#09080D] text-sm font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting note…' : 'Submit Optional Record Note'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/6 py-5 px-4 sm:px-6 lg:px-8 text-xs text-[#7D7394]">
        <div className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>Voluntary student-led community drive · Independent from game points &amp; rankings</span>
          <button
            type="button"
            onClick={onReturnHome}
            className="text-[#B8B0C8] hover:text-[#F5DF96] transition-colors cursor-pointer"
          >
            Return to NUMBER 20
          </button>
        </div>
      </footer>
    </div>
  );
}
