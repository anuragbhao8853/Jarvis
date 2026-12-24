import type {
  AppShortcut,
  AssistantSettings,
  CommandHistoryItem,
  ContactRecord,
  NoteRecord,
  ReminderRecord,
} from '../types/assistant';

const KEYS = {
  customApps: 'jarvis_custom_apps_v1',
  contacts: 'jarvis_contacts_v1',
  notes: 'jarvis_notes_v1',
  reminders: 'jarvis_reminders_v1',
  history: 'jarvis_history_v1',
  settings: 'jarvis_settings_v1',
} as const;

export const DEFAULT_SETTINGS: AssistantSettings = {
  wakePhrase: 'hey jarvis',
  wakeWordEnabled: true,
  speakReplies: true,
  autoLaunch: true,
  instantLaunch: true,
  keepScreenAwake: true,
  language: 'en-US',
  voiceURI: '',
  speechRate: 1.02,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function loadCustomApps(): AppShortcut[] {
  return readJson<AppShortcut[]>(KEYS.customApps, []);
}

export function saveCustomApps(apps: AppShortcut[]): void {
  writeJson(KEYS.customApps, apps);
}

export function loadContacts(): ContactRecord[] {
  return readJson<ContactRecord[]>(KEYS.contacts, []);
}

export function saveContacts(contacts: ContactRecord[]): void {
  writeJson(KEYS.contacts, contacts);
}

export function loadNotes(): NoteRecord[] {
  return readJson<NoteRecord[]>(KEYS.notes, []);
}

export function saveNotes(notes: NoteRecord[]): void {
  writeJson(KEYS.notes, notes);
}

export function loadReminders(): ReminderRecord[] {
  return readJson<ReminderRecord[]>(KEYS.reminders, []);
}

export function saveReminders(reminders: ReminderRecord[]): void {
  writeJson(KEYS.reminders, reminders);
}

export function loadHistory(): CommandHistoryItem[] {
  return readJson<CommandHistoryItem[]>(KEYS.history, []);
}

export function saveHistory(history: CommandHistoryItem[]): void {
  writeJson(KEYS.history, history.slice(0, 60));
}

export function loadSettings(): AssistantSettings {
  const saved = readJson<Partial<AssistantSettings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings: AssistantSettings): void {
  writeJson(KEYS.settings, settings);
}
