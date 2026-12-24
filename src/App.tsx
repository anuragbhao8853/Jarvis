import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Clock,
  ExternalLink,
  Grid2x2,
  Mic,
  MicOff,
  Send,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  StickyNote,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { DEFAULT_APPS, QUICK_COMMANDS } from './data/apps';
import type {
  ActiveAction,
  AppShortcut,
  AssistantPhase,
  AssistantSettings,
  CommandHistoryItem,
  ContactRecord,
  NoteRecord,
  ParsedCommand,
  ReminderRecord,
  TimerRecord,
  ViewTab,
} from './types/assistant';
import {
  buildCallUrl,
  buildEmailUrl,
  buildGoogleSearchUrl,
  buildMapsSearchUrl,
  buildSmsUrl,
  buildWhatsAppDeepLink,
  buildWhatsAppUrl,
  buildYouTubeSearchUrl,
  escapeWakePhrase,
  formatDuration,
  formatRelativeTime,
  isMobileDevice,
  matchApp,
  matchContact,
  sanitizeExternalUrl,
  triggerAnchorLaunch,
} from './utils/actions';
import { playSuccessChime, playTimerAlarm, playWakeChime } from './utils/sound';
import {
  loadContacts,
  loadCustomApps,
  loadHistory,
  loadNotes,
  loadReminders,
  loadSettings,
  saveContacts,
  saveCustomApps,
  saveHistory,
  saveNotes,
  saveReminders,
  saveSettings,
} from './utils/storage';
import { ActionCard } from './components/ActionCard';
import { AppsView } from './components/AppsView';
import { ContactsView } from './components/ContactsView';
import { NotesView } from './components/NotesView';
import { PhoneSetupModal } from './components/PhoneSetupModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsDrawer } from './components/SettingsDrawer';
import { VoiceOrb } from './components/VoiceOrb';
import { useOnlineStatus } from './hooks/usePWAInstall';

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const HISTORY_FILTERS = ['All', 'WhatsApp', 'Apps', 'Notes'] as const;
type HistoryFilter = (typeof HISTORY_FILTERS)[number];

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('assistant');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [phoneSetupOpen, setPhoneSetupOpen] = useState(false);
  const isOnline = useOnlineStatus();

  const [customApps, setCustomApps] = useState<AppShortcut[]>(() => loadCustomApps());
  const [contacts, setContacts] = useState<ContactRecord[]>(() => loadContacts());
  const [notes, setNotes] = useState<NoteRecord[]>(() => loadNotes());
  const [reminders, setReminders] = useState<ReminderRecord[]>(() => loadReminders());
  const [history, setHistory] = useState<CommandHistoryItem[]>(() => loadHistory());
  const [settings, setSettings] = useState<AssistantSettings>(() => loadSettings());

  const [timers, setTimers] = useState<TimerRecord[]>([]);
  const [now, setNow] = useState(() => Date.now());

  const [phase, setPhase] = useState<AssistantPhase>('standby');
  const [isListening, setIsListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [replyText, setReplyText] = useState(
    'Tap Start Listening and say "Hey Jarvis" followed by any command — open apps, type WhatsApp messages, set timers, or ask a question.'
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [typedCommand, setTypedCommand] = useState('');
  const [activeAction, setActiveAction] = useState<ActiveAction | null>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('All');

  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);
  const allApps = useMemo(() => [...DEFAULT_APPS, ...customApps], [customApps]);

  // Refs to avoid stale closures inside SpeechRecognition callbacks
  const settingsRef = useRef(settings);
  const allAppsRef = useRef(allApps);
  const contactsRef = useRef(contacts);
  const historyRef = useRef(history);
  const phaseRef = useRef(phase);
  const listeningDesiredRef = useRef(false);
  const awaitingCommandRef = useRef(false);
  const processingRef = useRef(false);
  const speakingRef = useRef(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const captureTimeoutRef = useRef<number | null>(null);
  const autoLaunchTimerRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    allAppsRef.current = allApps;
    saveCustomApps(customApps);
  }, [allApps, customApps]);

  useEffect(() => {
    contactsRef.current = contacts;
    saveContacts(contacts);
  }, [contacts]);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  useEffect(() => {
    historyRef.current = history;
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Tick live countdown timers and detect completions
  useEffect(() => {
    if (timers.length === 0) return;
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      setTimers((prev) => {
        let alertedLabel = '';
        const next = prev.map((t) => {
          if (!t.finished && current >= t.endsAt) {
            alertedLabel = t.label;
            return { ...t, finished: true };
          }
          return t;
        });
        if (alertedLabel) {
          playTimerAlarm();
          setReplyText(`Your ${alertedLabel} is finished.`);
          if (settingsRef.current.speakReplies && 'speechSynthesis' in window) {
            const utter = new SpeechSynthesisUtterance(`Your ${alertedLabel} is finished.`);
            utter.rate = settingsRef.current.speechRate;
            window.speechSynthesis.speak(utter);
          }
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [timers.length]);

  const clearAutoLaunchTimer = useCallback(() => {
    if (autoLaunchTimerRef.current !== null) {
      window.clearTimeout(autoLaunchTimerRef.current);
      autoLaunchTimerRef.current = null;
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (analyserRafRef.current !== null) {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!listeningDesiredRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          sum += data[i];
        }
        const avg = sum / data.length / 128;
        setAudioLevel(Math.min(1, avg));
        analyserRafRef.current = window.requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // SpeechRecognition may still run or user denied microphone permission
    }
  }, []);

  const stopRecognitionEngine = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (captureTimeoutRef.current !== null) {
      window.clearTimeout(captureTimeoutRef.current);
      captureTimeoutRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onend = null;
      try {
        recognitionRef.current.abort();
      } catch {
        // Already stopped
      }
      recognitionRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    listeningDesiredRef.current = false;
    awaitingCommandRef.current = false;
    setIsListening(false);
    stopRecognitionEngine();
    stopAudioMeter();
    if (!processingRef.current && !speakingRef.current) {
      setPhase('standby');
    }
  }, [stopAudioMeter, stopRecognitionEngine]);

  const scheduleAutoLaunch = useCallback(
    (action: ActiveAction) => {
      clearAutoLaunchTimer();
      const targetUrl =
        isMobileDevice() && action.deepLink ? action.deepLink : action.url;
      if (!settingsRef.current.autoLaunch || !targetUrl) return;

      // Instant launch mode: open target app / WhatsApp immediately without countdown
      if (settingsRef.current.instantLaunch) {
        triggerAnchorLaunch(targetUrl);
        setActiveAction({ ...action, autoLaunchAt: null, launched: true });
        return;
      }

      const launchAt = Date.now() + 2600;
      setActiveAction({ ...action, autoLaunchAt: launchAt });

      autoLaunchTimerRef.current = window.setTimeout(() => {
        autoLaunchTimerRef.current = null;
        triggerAnchorLaunch(targetUrl);
        setActiveAction((prev) =>
          prev && prev.id === action.id ? { ...prev, autoLaunchAt: null, launched: true } : prev
        );
      }, 2600);
    },
    [clearAutoLaunchTimer]
  );

  // Ref for recursive wake-word resume after speaking
  const startRecognitionLoopRef = useRef<() => void>(() => {});

  const speakText = useCallback(
    (text: string) => {
      const finishSpeaking = () => {
        speakingRef.current = false;
        if (listeningDesiredRef.current) {
          setPhase(awaitingCommandRef.current ? 'capturing' : 'wake-listening');
          startRecognitionLoopRef.current();
        } else {
          setPhase('standby');
        }
      };

      if (
        !settingsRef.current.speakReplies ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        !text.trim()
      ) {
        finishSpeaking();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        stopRecognitionEngine();
        speakingRef.current = true;
        setPhase('speaking');

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = settingsRef.current.speechRate;
        utterance.lang = settingsRef.current.language;

        if (settingsRef.current.voiceURI) {
          const found = window.speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === settingsRef.current.voiceURI);
          if (found) utterance.voice = found;
        }

        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;
        window.speechSynthesis.speak(utterance);
      } catch {
        finishSpeaking();
      }
    },
    [stopRecognitionEngine]
  );

  const executeCommand = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned || processingRef.current) return;

      processingRef.current = true;
      awaitingCommandRef.current = false;
      setErrorBanner(null);
      setTranscript(cleaned);
      setPhase('thinking');
      setActiveTab('assistant');

      const recentConversation = historyRef.current
        .slice(0, 4)
        .reverse()
        .flatMap((h) => [
          { role: 'user', text: h.command },
          { role: 'assistant', text: h.reply },
        ]);

      try {
        const response = await fetch('/api/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            command: cleaned,
            language: settingsRef.current.language,
            apps: allAppsRef.current.map((a) => ({
              id: a.id,
              name: a.name,
              aliases: a.aliases,
            })),
            contacts: contactsRef.current.map((c) => ({
              id: c.id,
              name: c.name,
              alias: c.alias,
              phone: c.phone,
              email: c.email,
            })),
            conversation: recentConversation,
          }),
        });

        const data = (await response.json()) as ParsedCommand & { error?: string };
        if (!response.ok) {
          throw new Error(data.error || 'Could not process voice command.');
        }

        const reply = data.reply || 'Done.';
        setReplyText(reply);
        playSuccessChime();

        let createdAction: ActiveAction | null = null;
        const id = `cmd-${Date.now()}`;

        switch (data.intent) {
          case 'whatsapp_message': {
            const matchedContact = matchContact(contactsRef.current, data.contactName);
            const phone = data.phoneNumber || matchedContact?.phone || '';
            const message = data.message || '';
            const url = buildWhatsAppUrl(phone, message);
            const deepLink = buildWhatsAppDeepLink(phone, message);

            createdAction = {
              id,
              intent: 'whatsapp_message',
              title: matchedContact
                ? `WhatsApp to ${matchedContact.name}`
                : data.contactName
                  ? `WhatsApp to ${data.contactName}`
                  : 'WhatsApp Message',
              subtitle: phone ? phone : 'Ready to pick recipient in WhatsApp',
              url,
              deepLink,
              appName: 'WhatsApp',
              contactId: matchedContact?.id,
              contactName: matchedContact?.name || data.contactName,
              phoneNumber: phone,
              message,
              timestamp: Date.now(),
            };
            break;
          }

          case 'open_app': {
            const matchedApp = matchApp(allAppsRef.current, data.appName);
            const targetUrl = matchedApp?.url || sanitizeExternalUrl(data.appUrl);
            const name = matchedApp?.name || data.appName || 'App';
            createdAction = {
              id,
              intent: 'open_app',
              title: `Open ${name}`,
              subtitle: targetUrl || 'App shortcut not found — add it in Apps tab',
              url: targetUrl,
              deepLink: matchedApp?.deepLink,
              appName: name,
              timestamp: Date.now(),
            };
            break;
          }

          case 'youtube_search': {
            const query = data.query || cleaned;
            createdAction = {
              id,
              intent: 'youtube_search',
              title: `YouTube: ${query}`,
              subtitle: 'Opens search results on YouTube',
              url: buildYouTubeSearchUrl(query),
              appName: 'YouTube',
              query,
              timestamp: Date.now(),
            };
            break;
          }

          case 'maps_search': {
            const query = data.query || cleaned;
            createdAction = {
              id,
              intent: 'maps_search',
              title: `Maps: ${query}`,
              subtitle: 'Opens directions & places in Google Maps',
              url: buildMapsSearchUrl(query),
              appName: 'Google Maps',
              query,
              timestamp: Date.now(),
            };
            break;
          }

          case 'web_search': {
            const query = data.query || cleaned;
            createdAction = {
              id,
              intent: 'web_search',
              title: `Search: ${query}`,
              subtitle: 'Opens Google search results',
              url: buildGoogleSearchUrl(query),
              appName: 'Google',
              query,
              timestamp: Date.now(),
            };
            break;
          }

          case 'make_call': {
            const matchedContact = matchContact(contactsRef.current, data.contactName);
            const phone = data.phoneNumber || matchedContact?.phone || '';
            createdAction = {
              id,
              intent: 'make_call',
              title: matchedContact
                ? `Call ${matchedContact.name}`
                : data.contactName
                  ? `Call ${data.contactName}`
                  : 'Phone Call',
              subtitle: phone || 'Opens your phone dialer',
              url: buildCallUrl(phone),
              appName: 'Phone',
              phoneNumber: phone,
              timestamp: Date.now(),
            };
            break;
          }

          case 'send_sms': {
            const matchedContact = matchContact(contactsRef.current, data.contactName);
            const phone = data.phoneNumber || matchedContact?.phone || '';
            createdAction = {
              id,
              intent: 'send_sms',
              title: matchedContact
                ? `Text ${matchedContact.name}`
                : data.contactName
                  ? `Text ${data.contactName}`
                  : 'SMS Message',
              subtitle: phone || 'Opens your messages app',
              url: buildSmsUrl(phone, data.message),
              appName: 'Messages',
              phoneNumber: phone,
              message: data.message,
              timestamp: Date.now(),
            };
            break;
          }

          case 'send_email': {
            const matchedContact = matchContact(contactsRef.current, data.contactName);
            const email = data.emailAddress || matchedContact?.email || '';
            createdAction = {
              id,
              intent: 'send_email',
              title: matchedContact
                ? `Email ${matchedContact.name}`
                : data.contactName
                  ? `Email ${data.contactName}`
                  : 'New Email',
              subtitle: email || 'Opens your default mail app',
              url: buildEmailUrl(email, data.emailSubject, data.message),
              appName: 'Email',
              emailAddress: email,
              emailSubject: data.emailSubject,
              message: data.message,
              timestamp: Date.now(),
            };
            break;
          }

          case 'set_timer': {
            const secs = Math.max(5, Math.min(86400, Number(data.durationSeconds) || 60));
            const label = secs >= 60 ? `${Math.round(secs / 60)} min timer` : `${secs}s timer`;
            setTimers((prev) => [
              {
                id,
                label,
                durationSeconds: secs,
                endsAt: Date.now() + secs * 1000,
                finished: false,
              },
              ...prev,
            ]);
            setNow(Date.now());
            break;
          }

          case 'set_reminder': {
            if (data.reminderTitle) {
              setReminders((prev) => [
                {
                  id,
                  title: data.reminderTitle!,
                  timeLabel: data.reminderTime || 'Today',
                  completed: false,
                  createdAt: Date.now(),
                },
                ...prev,
              ]);
            }
            break;
          }

          case 'create_note': {
            const content = data.noteContent || cleaned;
            setNotes((prev) => [
              {
                id,
                content,
                completed: false,
                createdAt: Date.now(),
              },
              ...prev,
            ]);
            break;
          }

          case 'control_setting': {
            if (data.settingName === 'stop_listening') {
              stopListening();
            } else if (data.settingName === 'auto_launch' && typeof data.settingValue === 'boolean') {
              setSettings((prev) => ({ ...prev, autoLaunch: data.settingValue! }));
            } else if (data.settingName === 'speak_replies' && typeof data.settingValue === 'boolean') {
              setSettings((prev) => ({ ...prev, speakReplies: data.settingValue! }));
            } else if (data.settingName === 'wake_word' && typeof data.settingValue === 'boolean') {
              setSettings((prev) => ({ ...prev, wakeWordEnabled: data.settingValue! }));
            }
            break;
          }

          case 'cancel': {
            clearAutoLaunchTimer();
            setActiveAction(null);
            break;
          }

          default:
            break;
        }

        if (createdAction) {
          setActiveAction(createdAction);
          if (createdAction.url) {
            scheduleAutoLaunch(createdAction);
          }
        }

        const historyEntry: CommandHistoryItem = {
          id,
          command: cleaned,
          reply,
          intent: data.intent,
          actionTitle: createdAction?.title,
          actionUrl: createdAction?.url,
          timestamp: Date.now(),
        };
        setHistory((prev) => [historyEntry, ...prev].slice(0, 60));

        processingRef.current = false;
        speakText(reply);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Something went wrong.';
        setErrorBanner(message);
        setReplyText(message);
        setPhase('error');
        setHistory((prev) =>
          [
            {
              id: `err-${Date.now()}`,
              command: cleaned,
              reply: message,
              intent: 'answer_question' as const,
              timestamp: Date.now(),
              isError: true,
            },
            ...prev,
          ].slice(0, 60)
        );
        processingRef.current = false;
      }
    },
    [clearAutoLaunchTimer, scheduleAutoLaunch, speakText, stopListening]
  );

  const startRecognitionLoop = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || !listeningDesiredRef.current || speakingRef.current) return;

    stopRecognitionEngine();

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = settingsRef.current.language;
    recognitionRef.current = recognition;

    const wakeRegex = escapeWakePhrase(settingsRef.current.wakePhrase);

    recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
      if (processingRef.current || speakingRef.current) return;

      let interimText = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalText += ` ${piece}`;
        } else {
          interimText += ` ${piece}`;
        }
      }

      const combined = `${finalText} ${interimText}`.trim();
      if (!combined) return;

      if (awaitingCommandRef.current || !settingsRef.current.wakeWordEnabled) {
        setTranscript(combined);
        setPhase('capturing');

        if (captureTimeoutRef.current !== null) {
          window.clearTimeout(captureTimeoutRef.current);
        }

        const commandCandidate = finalText.trim();
        if (commandCandidate) {
          // Execute immediately on finalized utterance
          awaitingCommandRef.current = false;
          executeCommand(commandCandidate);
        } else {
          // Fallback: if user pauses after speaking interim words, run them automatically
          captureTimeoutRef.current = window.setTimeout(() => {
            if (combined.length > 2 && !processingRef.current) {
              awaitingCommandRef.current = false;
              executeCommand(combined);
            }
          }, 1450);
        }
        return;
      }

      // Wake word mode: wait for "Hey Jarvis ..."
      const match = combined.match(wakeRegex);
      if (match) {
        const afterWake = (match[1] ?? '').trim();
        setErrorBanner(null);

        if (afterWake.length >= 2 && finalText.trim().length > 0) {
          playWakeChime();
          awaitingCommandRef.current = false;
          executeCommand(afterWake);
        } else if (!awaitingCommandRef.current) {
          playWakeChime();
          awaitingCommandRef.current = true;
          setTranscript(afterWake || 'Yes? Go ahead…');
          setPhase('capturing');
        } else if (afterWake.length > 0) {
          setTranscript(afterWake);
        }
      }
    };

    recognition.onerror = (event: { error: string }) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorBanner(
          'Microphone permission was denied. Enable mic access in your browser settings or type commands below.'
        );
        stopListening();
      }
    };

    recognition.onend = () => {
      if (listeningDesiredRef.current && !speakingRef.current) {
        restartTimerRef.current = window.setTimeout(() => {
          startRecognitionLoop();
        }, 280);
      }
    };

    try {
      recognition.start();
      setPhase(awaitingCommandRef.current ? 'capturing' : 'wake-listening');
    } catch {
      // Ignore duplicate start errors
    }
  }, [executeCommand, stopListening, stopRecognitionEngine]);

  useEffect(() => {
    startRecognitionLoopRef.current = startRecognitionLoop;
  }, [startRecognitionLoop]);

  const startListening = useCallback(
    async (immediateCapture = false) => {
      if (!speechSupported) {
        setErrorBanner(
          'Live voice recognition requires Chrome, Edge, or Safari. You can still type or tap any command below.'
        );
        return;
      }

      setErrorBanner(null);
      listeningDesiredRef.current = true;
      awaitingCommandRef.current = immediateCapture || !settingsRef.current.wakeWordEnabled;
      setIsListening(true);

      if (immediateCapture) {
        playWakeChime();
        setTranscript('Listening…');
      }

      await startAudioMeter();
      startRecognitionLoop();
    },
    [speechSupported, startAudioMeter, startRecognitionLoop]
  );

  // Screen Wake Lock: keep phone screen awake while Jarvis is listening hands-free
  useEffect(() => {
    if (!isListening || !settings.keepScreenAwake) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const sentinel = await (
          navigator as unknown as {
            wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockSentinel = sentinel;
      } catch {
        // Wake Lock may be denied by battery saver or browser policy
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };

    requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {});
      }
    };
  }, [isListening, settings.keepScreenAwake]);

  // Honor home-screen / Siri Shortcut launch parameters (/?listen=1 or /?listen=1&mode=whatsapp)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('listen') === '1') {
      if (params.get('mode') === 'whatsapp') {
        setReplyText('Listening — tell me who to message on WhatsApp and what to say.');
      }
      startListening(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      listeningDesiredRef.current = false;
      stopRecognitionEngine();
      stopAudioMeter();
      clearAutoLaunchTimer();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearAutoLaunchTimer, stopAudioMeter, stopRecognitionEngine]);

  const handleOrbPress = () => {
    if (!isListening) {
      startListening(true);
      return;
    }
    if (phase === 'speaking' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      speakingRef.current = false;
      awaitingCommandRef.current = true;
      setPhase('capturing');
      startRecognitionLoop();
      return;
    }
    if (phase === 'wake-listening') {
      playWakeChime();
      awaitingCommandRef.current = true;
      setTranscript('Listening…');
      setPhase('capturing');
      return;
    }
    stopListening();
  };

  const handleToggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening(false);
    }
  };

  const handleTypedSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cmd = typedCommand.trim();
    if (!cmd) return;
    setTypedCommand('');
    executeCommand(cmd);
  };

  const handleQuickSaveContact = (name: string, phone: string) => {
    const newContact: ContactRecord = {
      id: `contact-${Date.now()}`,
      name,
      phone,
      createdAt: Date.now(),
    };
    setContacts((prev) => [newContact, ...prev]);
    setActiveAction((prev) => (prev ? { ...prev, contactId: newContact.id } : prev));
  };

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'All') return history;
    if (historyFilter === 'WhatsApp') {
      return history.filter((item) => item.intent === 'whatsapp_message');
    }
    if (historyFilter === 'Apps') {
      return history.filter(
        (item) =>
          item.intent === 'open_app' ||
          item.intent === 'youtube_search' ||
          item.intent === 'maps_search' ||
          item.intent === 'web_search'
      );
    }
    return history.filter(
      (item) =>
        item.intent === 'create_note' ||
        item.intent === 'set_reminder' ||
        item.intent === 'set_timer'
    );
  }, [history, historyFilter]);

  const activeTimers = timers.filter((t) => !t.finished || Date.now() - t.endsAt < 60000);

  const navItems: Array<{ id: ViewTab; label: string; icon: typeof Sparkles }> = [
    { id: 'assistant', label: 'Assistant', icon: Sparkles },
    { id: 'apps', label: 'Apps', icon: Grid2x2 },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'notes', label: 'Notes', icon: StickyNote },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F3F5F8] flex flex-col">
      {/* Top Navigation — strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#0B0D11]/90 backdrop-blur-md border-b border-white/[0.07]">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className="font-display text-lg font-semibold tracking-tight text-[#F3F5F8] cursor-pointer whitespace-nowrap shrink-0"
          >
            Jarvis
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 text-sm font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#F3F5F8]' : 'text-[#8D96A5] hover:text-[#E2E8F0]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute -bottom-[21px] left-0 right-0 h-[2px] bg-blue-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={handleToggleListening}
            className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isListening
                ? 'bg-blue-500 text-white hover:bg-blue-400'
                : 'bg-[#F3F5F8] text-[#0B0D11] hover:bg-white'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {isListening ? 'Stop Listening' : 'Start Listening'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:pb-12">
        {activeTab === 'assistant' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Dominant Hero Console */}
            <section className="lg:col-span-7 flex flex-col items-center">
              {/* Quiet toolbar beneath header */}
              <div className="flex w-full flex-wrap items-center justify-between gap-2.5 mb-2">
                <p className="text-xs text-[#8D96A5]">
                  No login · {settings.wakeWordEnabled ? `Wake: "${settings.wakePhrase}"` : 'Tap-to-talk'}
                  {settings.instantLaunch && settings.autoLaunch ? ' · Instant launch' : ''}
                </p>

                <div className="flex items-center gap-1.5 shrink-0">
                  <PWAInstallButton compact />
                  <button
                    type="button"
                    onClick={() => setPhoneSetupOpen(true)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#13171F] px-3 text-xs font-medium text-[#C5CCD8] transition-colors hover:border-white/20 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Phone Setup
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, speakReplies: !prev.speakReplies }))
                    }
                    aria-label={settings.speakReplies ? 'Mute voice replies' : 'Enable voice replies'}
                    className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-xl text-[#8D96A5] transition-colors hover:bg-white/[0.06] hover:text-[#F3F5F8]"
                  >
                    {settings.speakReplies ? (
                      <Volume2 className="h-4 w-4" />
                    ) : (
                      <VolumeX className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    aria-label="Open voice settings"
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#13171F] px-3 text-xs font-medium text-[#C5CCD8] transition-colors hover:border-white/20 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Voice Settings</span>
                  </button>
                </div>
              </div>

              {!isOnline && (
                <div className="w-full mb-4 flex items-center gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200">
                  <WifiOff className="h-4 w-4 shrink-0" />
                  Offline mode — saved apps, contacts, notes, and timers remain available.
                </div>
              )}

              {/* Error banner if API / mic fails */}
              {errorBanner && (
                <div className="w-full mb-4 flex items-start justify-between gap-3 rounded-2xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  <p className="leading-relaxed">{errorBanner}</p>
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    aria-label="Dismiss error"
                    className="text-red-300 hover:text-white cursor-pointer shrink-0 p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Primary Canvas Voice Orb */}
              <div className="py-4 sm:py-6 flex flex-col items-center">
                <VoiceOrb
                  phase={phase}
                  audioLevel={audioLevel}
                  wakePhrase={settings.wakePhrase}
                  onPress={handleOrbPress}
                />
              </div>

              {/* Live Transcript & Spoken Response */}
              <div className="w-full max-w-2xl text-center space-y-2.5 mt-1">
                {transcript && (
                  <p className="text-sm font-medium text-blue-300">
                    "{transcript}"
                  </p>
                )}
                <h1 className="font-display text-xl sm:text-2xl font-medium leading-snug text-[#F3F5F8] [text-wrap:balance]">
                  {replyText}
                </h1>
              </div>

              {/* Active Action Preview / WhatsApp Composer */}
              {activeAction && (
                <div className="w-full mt-6">
                  <ActionCard
                    action={activeAction}
                    onDismiss={() => {
                      clearAutoLaunchTimer();
                      setActiveAction(null);
                    }}
                    onCancelAutoLaunch={() => {
                      clearAutoLaunchTimer();
                      setActiveAction((prev) => (prev ? { ...prev, autoLaunchAt: null } : prev));
                    }}
                    onMarkLaunched={() => {
                      clearAutoLaunchTimer();
                      setActiveAction((prev) =>
                        prev ? { ...prev, autoLaunchAt: null, launched: true } : prev
                      );
                    }}
                    onUpdateAction={(updated) => {
                      clearAutoLaunchTimer();
                      setActiveAction(updated);
                    }}
                    onQuickSaveContact={handleQuickSaveContact}
                  />
                </div>
              )}

              {/* Live Running Timers strip */}
              {activeTimers.length > 0 && (
                <div className="w-full mt-5 flex flex-wrap gap-2.5">
                  {activeTimers.map((timer) => {
                    const remaining = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
                    const done = timer.finished || remaining === 0;
                    return (
                      <div
                        key={timer.id}
                        className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${
                          done
                            ? 'border-amber-400/40 bg-amber-500/10'
                            : 'border-white/10 bg-[#13171F]'
                        }`}
                      >
                        <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                        <span className="font-mono-tabular text-sm font-semibold text-[#F3F5F8]">
                          {done ? '00:00' : formatDuration(remaining)}
                        </span>
                        <span className="text-xs text-[#8D96A5]">{timer.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setTimers((prev) => prev.filter((item) => item.id !== timer.id))
                          }
                          aria-label="Dismiss timer"
                          className="text-[#8D96A5] hover:text-white cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Direct Command Input (for typing when silent or testing without mic) */}
              <form onSubmit={handleTypedSubmit} className="w-full mt-7">
                <div className="flex items-center gap-2 rounded-2xl bg-[#13171F] border border-white/10 p-2 focus-within:border-blue-400/50 transition-colors">
                  <input
                    type="text"
                    value={typedCommand}
                    onChange={(e) => setTypedCommand(e.target.value)}
                    placeholder={`Type or say "${settings.wakePhrase}, message Mom on WhatsApp…"`}
                    aria-label="Command input"
                    className="flex-1 bg-transparent px-3 py-2 text-sm text-[#F3F5F8] placeholder:text-[#667085] focus:outline-none min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={!typedCommand.trim() || phase === 'thinking'}
                    aria-label="Send command"
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#F3F5F8] text-[#0B0D11] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>

              {/* Browser hands-free note */}
              {!speechSupported && (
                <p className="mt-3 text-xs text-[#8D96A5] text-center">
                  Your current browser does not expose Web Speech Recognition. Use Chrome, Edge, or Safari for continuous wake-word voice control, or type commands above.
                </p>
              )}
            </section>

            {/* Right Column: Quick Commands & Recent Activity */}
            <aside className="lg:col-span-5 space-y-6">
              {/* Quick-Try Voice Commands */}
              <section className="rounded-2xl bg-[#13171F] border border-white/10 p-5">
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <h2 className="font-display text-sm font-semibold text-[#F3F5F8]">
                    Try a voice command
                  </h2>
                  <span className="text-xs text-[#8D96A5]">Tap to run</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUICK_COMMANDS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => executeCommand(item.command)}
                      disabled={phase === 'thinking'}
                      className="min-h-[44px] cursor-pointer rounded-xl border border-white/[0.08] bg-[#0B0D11] px-3.5 py-2.5 text-left transition-colors hover:border-white/20 hover:bg-[#161B24] disabled:opacity-50"
                    >
                      <p className="text-xs font-medium text-[#F3F5F8] truncate">{item.label}</p>
                      <p className="text-[11px] text-[#8D96A5] truncate mt-0.5">{item.category}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* Command History */}
              <section className="rounded-2xl bg-[#13171F] border border-white/10 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08]">
                  <h2 className="font-display text-sm font-semibold text-[#F3F5F8]">
                    Recent commands
                  </h2>
                  <div className="flex items-center gap-1" role="tablist" aria-label="Filter command history">
                    {HISTORY_FILTERS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        role="tab"
                        aria-selected={historyFilter === f}
                        onClick={() => setHistoryFilter(f)}
                        className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          historyFilter === f
                            ? 'bg-white/[0.1] text-[#F3F5F8]'
                            : 'text-[#8D96A5] hover:text-[#E2E8F0]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredHistory.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <p className="text-sm text-[#8D96A5]">
                      Your spoken and typed commands will appear here.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-white/[0.06] max-h-[380px] overflow-y-auto">
                    {filteredHistory.slice(0, 20).map((item) => (
                      <li key={item.id} className="px-5 py-3.5 space-y-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => executeCommand(item.command)}
                            className="text-left text-xs font-medium text-[#F3F5F8] hover:text-blue-300 cursor-pointer truncate"
                          >
                            "{item.command}"
                          </button>
                          <span className="text-[11px] font-mono-tabular text-[#8D96A5] shrink-0">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            item.isError ? 'text-red-300' : 'text-[#8D96A5]'
                          }`}
                        >
                          {item.reply}
                        </p>
                        {item.actionUrl && (
                          <a
                            href={item.actionUrl}
                            target={item.actionUrl.startsWith('http') ? '_blank' : undefined}
                            rel={item.actionUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                            className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-blue-300 hover:text-blue-200"
                          >
                            {item.actionTitle || 'Open link'}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        )}

        {activeTab === 'apps' && (
          <AppsView
            apps={allApps}
            onAddCustomApp={(newApp) => setCustomApps((prev) => [newApp, ...prev])}
            onDeleteCustomApp={(id) =>
              setCustomApps((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}

        {activeTab === 'contacts' && (
          <ContactsView
            contacts={contacts}
            onAddContact={(contact) => setContacts((prev) => [contact, ...prev])}
            onDeleteContact={(id) =>
              setContacts((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}

        {activeTab === 'notes' && (
          <NotesView
            notes={notes}
            reminders={reminders}
            timers={timers}
            now={now}
            onAddNote={(content) =>
              setNotes((prev) => [
                { id: `note-${Date.now()}`, content, completed: false, createdAt: Date.now() },
                ...prev,
              ])
            }
            onToggleNote={(id) =>
              setNotes((prev) =>
                prev.map((n) => (n.id === id ? { ...n, completed: !n.completed } : n))
              )
            }
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            onAddReminder={(title, timeLabel) =>
              setReminders((prev) => [
                {
                  id: `rem-${Date.now()}`,
                  title,
                  timeLabel,
                  completed: false,
                  createdAt: Date.now(),
                },
                ...prev,
              ])
            }
            onToggleReminder={(id) =>
              setReminders((prev) =>
                prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
              )
            }
            onDeleteReminder={(id) => setReminders((prev) => prev.filter((r) => r.id !== id))}
            onDismissTimer={(id) => setTimers((prev) => prev.filter((t) => t.id !== id))}
            onStartQuickTimer={(label, seconds) => {
              setTimers((prev) => [
                {
                  id: `timer-${Date.now()}`,
                  label,
                  durationSeconds: seconds,
                  endsAt: Date.now() + seconds * 1000,
                  finished: false,
                },
                ...prev,
              ]);
              setNow(Date.now());
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#0B0D11]/95 backdrop-blur-md border-t border-white/[0.08]"
      >
        <div className="grid h-full grid-cols-4 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex h-full cursor-pointer flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-blue-400' : 'text-[#8D96A5]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Voice Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onChange={(next) => {
          setSettings(next);
          if (!next.wakeWordEnabled && isListening) {
            awaitingCommandRef.current = true;
          }
        }}
        onClearHistory={() => {
          setHistory([]);
          setActiveAction(null);
        }}
      />

      {/* Phone & Lock-Screen Setup Modal */}
      <PhoneSetupModal open={phoneSetupOpen} onClose={() => setPhoneSetupOpen(false)} />
    </div>
  );
}
