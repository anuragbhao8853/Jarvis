import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import type { ActiveAction } from '../types/assistant';
import { buildWhatsAppDeepLink, buildWhatsAppUrl, cleanPhoneDigits } from '../utils/actions';

interface ActionCardProps {
  action: ActiveAction;
  onDismiss: () => void;
  onCancelAutoLaunch: () => void;
  onMarkLaunched: () => void;
  onUpdateAction: (updated: ActiveAction) => void;
  onQuickSaveContact: (name: string, phone: string) => void;
}

function getActionIcon(intent: ActiveAction['intent']) {
  switch (intent) {
    case 'whatsapp_message':
      return <MessageCircle className="h-5 w-5 text-emerald-400" />;
    case 'send_sms':
      return <MessageSquare className="h-5 w-5 text-teal-400" />;
    case 'make_call':
      return <Phone className="h-5 w-5 text-emerald-400" />;
    case 'send_email':
      return <Mail className="h-5 w-5 text-rose-400" />;
    case 'maps_search':
      return <MapPin className="h-5 w-5 text-blue-400" />;
    case 'web_search':
    case 'youtube_search':
      return <Search className="h-5 w-5 text-sky-400" />;
    default:
      return <Smartphone className="h-5 w-5 text-blue-400" />;
  }
}

export function ActionCard({
  action,
  onDismiss,
  onCancelAutoLaunch,
  onMarkLaunched,
  onUpdateAction,
  onQuickSaveContact,
}: ActionCardProps) {
  const [copied, setCopied] = useState(false);
  const [savedContact, setSavedContact] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    setCopied(false);
    setSavedContact(false);
  }, [action.id]);

  useEffect(() => {
    if (!action.autoLaunchAt || action.launched) {
      setSecondsLeft(null);
      return;
    }

    const update = () => {
      const remaining = Math.max(0, Math.ceil((action.autoLaunchAt! - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };

    update();
    const timer = window.setInterval(update, 180);
    return () => window.clearInterval(timer);
  }, [action.autoLaunchAt, action.launched]);

  const isWhatsApp = action.intent === 'whatsapp_message';
  const liveUrl = isWhatsApp
    ? buildWhatsAppUrl(action.phoneNumber, action.message)
    : action.url;
  const liveDeepLink = isWhatsApp
    ? buildWhatsAppDeepLink(action.phoneNumber, action.message)
    : action.deepLink;

  const handleCopy = async () => {
    const textToCopy = action.message || action.query || action.url || action.title;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handlePhoneChange = (value: string) => {
    onUpdateAction({
      ...action,
      phoneNumber: value,
      url: isWhatsApp ? buildWhatsAppUrl(value, action.message) : action.url,
      deepLink: isWhatsApp ? buildWhatsAppDeepLink(value, action.message) : action.deepLink,
      autoLaunchAt: null,
    });
  };

  const handleMessageChange = (value: string) => {
    onUpdateAction({
      ...action,
      message: value,
      url: isWhatsApp ? buildWhatsAppUrl(action.phoneNumber, value) : action.url,
      deepLink: isWhatsApp ? buildWhatsAppDeepLink(action.phoneNumber, value) : action.deepLink,
      autoLaunchAt: null,
    });
  };

  const canSaveNewContact =
    isWhatsApp &&
    !action.contactId &&
    Boolean(action.contactName?.trim()) &&
    cleanPhoneDigits(action.phoneNumber).length >= 7 &&
    !savedContact;

  return (
    <div className="w-full rounded-2xl bg-[#13171F] border border-white/10 p-5 transition-all duration-200">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] border border-white/10">
            {getActionIcon(action.intent)}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold text-[#F3F5F8] truncate">
              {action.title}
            </h3>
            <p className="mt-0.5 text-xs text-[#8D96A5] truncate">
              {action.subtitle}
              {action.launched ? ' · Launch requested' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss action card"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#8D96A5] transition-colors hover:bg-white/[0.06] hover:text-[#F3F5F8]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Editable WhatsApp composer fields */}
      {isWhatsApp && (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">
                Recipient phone (with country code)
              </span>
              <input
                type="tel"
                value={action.phoneNumber ?? ''}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="Optional: e.g. +1 555 234 5678"
                className="mt-1.5 w-full rounded-xl bg-[#0B0D11] border border-white/10 px-3 py-2.5 text-sm font-mono-tabular text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-emerald-400/60 focus:outline-none"
              />
            </label>
            <div className="flex items-end">
              {canSaveNewContact ? (
                <button
                  type="button"
                  onClick={() => {
                    onQuickSaveContact(action.contactName!.trim(), action.phoneNumber!.trim());
                    setSavedContact(true);
                  }}
                  className="inline-flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.08] whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Save {action.contactName} to Contacts
                </button>
              ) : (
                <p className="text-xs text-[#8D96A5] leading-relaxed pb-1.5">
                  {action.phoneNumber
                    ? 'WhatsApp will open directly to this chat with your message pre-typed.'
                    : 'Leave blank to pick the recipient directly inside WhatsApp.'}
                </p>
              )}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#8D96A5]">Pre-typed WhatsApp message</span>
            <textarea
              rows={3}
              value={action.message ?? ''}
              onChange={(e) => handleMessageChange(e.target.value)}
              placeholder="Your message will appear here..."
              className="mt-1.5 w-full resize-none rounded-xl bg-[#0B0D11] border border-white/10 px-3 py-2.5 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-emerald-400/60 focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* Message preview for SMS / Email */}
      {(action.intent === 'send_sms' || action.intent === 'send_email') && action.message && (
        <div className="mt-4 rounded-xl bg-[#0B0D11] border border-white/10 p-3.5">
          {action.emailSubject && (
            <p className="text-xs text-[#8D96A5] mb-1">Subject: {action.emailSubject}</p>
          )}
          <p className="text-sm text-[#E2E8F0] leading-relaxed">{action.message}</p>
        </div>
      )}

      {/* Auto-launch countdown bar */}
      {secondsLeft !== null && !action.launched && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-blue-500/10 border border-blue-400/20 px-3.5 py-2.5">
          <span className="text-xs font-medium text-blue-200 font-mono-tabular">
            Opening automatically in {secondsLeft}s…
          </span>
          <button
            type="button"
            onClick={onCancelAutoLaunch}
            className="text-xs font-medium text-blue-300 underline underline-offset-2 hover:text-white cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Primary actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {liveUrl && (
          <a
            href={liveUrl}
            target={liveUrl.startsWith('http') ? '_blank' : undefined}
            rel={liveUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
            onClick={onMarkLaunched}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isWhatsApp
                ? 'bg-emerald-500 text-[#052E16] hover:bg-emerald-400'
                : 'bg-[#F3F5F8] text-[#0B0D11] hover:bg-white'
            }`}
          >
            <ExternalLink className="h-4 w-4" />
            {isWhatsApp
              ? 'Open WhatsApp'
              : action.intent === 'make_call'
                ? 'Start Call'
                : action.intent === 'send_sms'
                  ? 'Open Messages'
                  : action.intent === 'send_email'
                    ? 'Open Email'
                    : `Open ${action.appName || 'Link'}`}
          </a>
        )}

        {liveDeepLink && liveDeepLink !== liveUrl && (
          <a
            href={liveDeepLink}
            onClick={onMarkLaunched}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.08] whitespace-nowrap shrink-0"
          >
            <Smartphone className="h-4 w-4" />
            Phone App Link
          </a>
        )}

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-[#C5CCD8] transition-colors hover:bg-white/[0.08] hover:text-white whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
