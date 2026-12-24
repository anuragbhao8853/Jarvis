import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { AssistantSettings } from '../types/assistant';
import { LANGUAGE_OPTIONS, WAKE_PHRASE_OPTIONS } from '../data/apps';

interface SettingsDrawerProps {
  open: boolean;
  settings: AssistantSettings;
  onClose: () => void;
  onChange: (next: AssistantSettings) => void;
  onClearHistory: () => void;
}

export function SettingsDrawer({
  open,
  settings,
  onClose,
  onChange,
  onClearHistory,
}: SettingsDrawerProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!open || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [open]);

  if (!open) return null;

  const update = <K extends keyof AssistantSettings>(key: K, value: AssistantSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Voice Settings"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#13171F] border border-white/10 p-6 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/20 mx-auto mb-4" />

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F3F5F8]">Voice Settings</h2>
            <p className="text-xs text-[#8D96A5] mt-0.5">
              Customize hands-free wake word, speech replies, and app launch behavior.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice settings"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#8D96A5] hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Toggles */}
          <div className="space-y-3">
            <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">Hands-free wake word</p>
                <p className="text-xs text-[#8D96A5]">
                  Keep listening for "{settings.wakePhrase}" while this tab is open.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.wakeWordEnabled}
                onChange={(e) => update('wakeWordEnabled', e.target.checked)}
                className="h-5 w-5 rounded accent-blue-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer py-1 border-t border-white/[0.06] pt-3">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">Speak replies aloud</p>
                <p className="text-xs text-[#8D96A5]">
                  Read Jarvis answers using your device speech synthesizer.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.speakReplies}
                onChange={(e) => update('speakReplies', e.target.checked)}
                className="h-5 w-5 rounded accent-blue-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer py-1 border-t border-white/[0.06] pt-3">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">Auto-launch apps & WhatsApp</p>
                <p className="text-xs text-[#8D96A5]">
                  Open the target app or WhatsApp chat automatically after voice commands.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoLaunch}
                onChange={(e) => update('autoLaunch', e.target.checked)}
                className="h-5 w-5 rounded accent-blue-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer py-1 border-t border-white/[0.06] pt-3">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">Instant launch (no countdown)</p>
                <p className="text-xs text-[#8D96A5]">
                  Jump straight into WhatsApp or apps immediately instead of waiting.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.instantLaunch}
                onChange={(e) => update('instantLaunch', e.target.checked)}
                className="h-5 w-5 rounded accent-blue-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer py-1 border-t border-white/[0.06] pt-3">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">Keep screen awake while listening</p>
                <p className="text-xs text-[#8D96A5]">
                  Prevent your phone display from sleeping during hands-free use.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.keepScreenAwake}
                onChange={(e) => update('keepScreenAwake', e.target.checked)}
                className="h-5 w-5 rounded accent-blue-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Wake phrase */}
          <div className="pt-2 border-t border-white/[0.08]">
            <label className="block text-xs font-medium text-[#8D96A5] mb-2">Wake phrase</label>
            <div className="grid grid-cols-2 gap-2">
              {WAKE_PHRASE_OPTIONS.map((phrase) => {
                const active = settings.wakePhrase === phrase;
                return (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => update('wakePhrase', phrase)}
                    className={`min-h-[42px] cursor-pointer rounded-xl border px-3 text-sm font-medium capitalize transition-colors ${
                      active
                        ? 'border-blue-400/60 bg-blue-500/15 text-blue-200'
                        : 'border-white/10 bg-[#0B0D11] text-[#C5CCD8] hover:border-white/20'
                    }`}
                  >
                    {phrase}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">Recognition language</span>
              <select
                value={settings.language}
                onChange={(e) => update('language', e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] focus:border-blue-400/60 focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">
                Voice speed ({settings.speechRate.toFixed(2)}×)
              </span>
              <input
                type="range"
                min="0.8"
                max="1.3"
                step="0.05"
                value={settings.speechRate}
                onChange={(e) => update('speechRate', Number(e.target.value))}
                className="mt-3.5 w-full accent-blue-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Device voice */}
          {voices.length > 0 && (
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">Device voice</span>
              <select
                value={settings.voiceURI}
                onChange={(e) => update('voiceURI', e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] focus:border-blue-400/60 focus:outline-none"
              >
                <option value="">System default voice</option>
                {voices.slice(0, 40).map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Clear history */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.08]">
            <p className="text-xs text-[#8D96A5]">
              All contacts, apps, notes, and history stay only on this device. No login required.
            </p>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-red-400/20 bg-red-500/10 px-3.5 text-xs font-medium text-red-300 hover:bg-red-500/15 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear history
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
