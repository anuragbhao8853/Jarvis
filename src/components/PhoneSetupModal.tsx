import { Check, Copy, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface PhoneSetupModalProps {
  open: boolean;
  onClose: () => void;
}

export function PhoneSetupModal({ open, onClose }: PhoneSetupModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!open) return null;

  const listenShortcutUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?listen=1` : '/?listen=1';

  const handleCopyShortcut = async () => {
    try {
      await navigator.clipboard.writeText(listenShortcutUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Phone and lock-screen setup"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-t-3xl sm:rounded-3xl bg-[#13171F] border border-white/10 p-6 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/20 mx-auto mb-4" />

        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F3F5F8]">
                Phone & Hands-Free Setup
              </h2>
              <p className="text-xs text-[#8D96A5] mt-0.5">
                How to launch Jarvis quickly and what mobile browsers allow.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup guide"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#8D96A5] hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-[#C5CCD8] leading-relaxed">
          {/* Honest OS limitation explanation */}
          <div className="rounded-2xl bg-[#0B0D11] border border-white/[0.08] p-4 space-y-2">
            <h3 className="font-display text-sm font-semibold text-[#F3F5F8]">
              What web apps can and cannot access
            </h3>
            <p className="text-xs text-[#8D96A5] leading-relaxed">
              Both iOS and Android block web apps and installed PWAs from listening while your phone is locked, unlocking the screen, or silently pressing Send inside WhatsApp. With instant launch enabled, Jarvis opens WhatsApp directly with your message pre-typed—one tap sends it.
            </p>
          </div>

          {/* Direct shortcut URL */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#8D96A5]">Direct listen shortcut URL</span>
              <PWAInstallButton compact />
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#0B0D11] border border-white/10 p-2 pl-3">
              <code className="flex-1 text-xs font-mono-tabular text-blue-300 truncate">
                {listenShortcutUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyShortcut}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-white/[0.08] px-3 text-xs font-medium text-[#F3F5F8] hover:bg-white/[0.14] whitespace-nowrap shrink-0"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUrl ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Platform steps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-[#0B0D11] border border-white/[0.08] p-4 space-y-2">
              <h3 className="font-display text-sm font-semibold text-[#F3F5F8]">iPhone / iPad</h3>
              <ol className="space-y-1.5 text-xs text-[#8D96A5] list-decimal list-inside leading-relaxed">
                <li>In Safari, tap Share then Add to Home Screen.</li>
                <li>Open the Shortcuts app and add Open URL using the link above.</li>
                <li>Assign it to Action Button, Back Tap, or a Lock Screen widget.</li>
                <li>For silent WhatsApp sending on lock screen, use Apple's built-in "Send Message via WhatsApp" shortcut action.</li>
              </ol>
            </div>

            <div className="rounded-2xl bg-[#0B0D11] border border-white/[0.08] p-4 space-y-2">
              <h3 className="font-display text-sm font-semibold text-[#F3F5F8]">Android</h3>
              <ol className="space-y-1.5 text-xs text-[#8D96A5] list-decimal list-inside leading-relaxed">
                <li>Tap Install App to add Jarvis to your home screen.</li>
                <li>Keep Screen Awake stays on automatically while Jarvis is listening (great for desk or car mounts).</li>
                <li>Long-press the Jarvis icon anytime for "Speak to Jarvis" or "WhatsApp by Voice".</li>
                <li>True locked-screen wake-word or auto-tap Send requires a native Android APK with system Accessibility & Role permissions.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
