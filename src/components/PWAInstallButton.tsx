import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-400/30 bg-blue-500/15 font-medium text-blue-200 transition-colors hover:bg-blue-500/25 whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#13171F] font-medium text-[#C5CCD8] transition-colors hover:border-white/20 hover:text-white whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
          }`}
        >
          <Share className="h-3.5 w-3.5" />
          Install
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Install Jarvis on iPhone or iPad"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#13171F] border border-white/10 p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/20 mx-auto mb-4" />
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-[#F3F5F8]">
                  Install on iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#8D96A5] hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#C5CCD8] leading-relaxed list-decimal list-inside">
                <li>Tap the Share button in the Safari toolbar.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
                <li>Tap Add, then launch Jarvis from your Home Screen.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full cursor-pointer rounded-xl bg-[#F3F5F8] text-sm font-semibold text-[#0B0D11] hover:bg-white"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
