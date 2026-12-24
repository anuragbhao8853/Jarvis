export type ViewTab = 'assistant' | 'apps' | 'contacts' | 'notes';

export type AssistantPhase =
  | 'standby'
  | 'wake-listening'
  | 'capturing'
  | 'thinking'
  | 'speaking'
  | 'error';

export type CommandIntent =
  | 'open_app'
  | 'whatsapp_message'
  | 'send_sms'
  | 'make_call'
  | 'send_email'
  | 'web_search'
  | 'youtube_search'
  | 'maps_search'
  | 'set_timer'
  | 'set_reminder'
  | 'create_note'
  | 'control_setting'
  | 'answer_question'
  | 'cancel';

export interface ParsedCommand {
  intent: CommandIntent;
  reply: string;
  appName?: string;
  appUrl?: string;
  contactName?: string;
  phoneNumber?: string;
  emailAddress?: string;
  emailSubject?: string;
  message?: string;
  query?: string;
  durationSeconds?: number;
  reminderTitle?: string;
  reminderTime?: string;
  noteContent?: string;
  settingName?: 'auto_launch' | 'speak_replies' | 'wake_word' | 'stop_listening';
  settingValue?: boolean;
}

export interface AppShortcut {
  id: string;
  name: string;
  category: 'Messaging' | 'Media' | 'Productivity' | 'Utilities' | 'Social' | 'Shopping' | 'Custom';
  url: string;
  deepLink?: string;
  aliases: string[];
  accent: string;
  isCustom?: boolean;
}

export interface ContactRecord {
  id: string;
  name: string;
  alias?: string;
  phone: string;
  email?: string;
  createdAt: number;
}

export interface NoteRecord {
  id: string;
  content: string;
  completed: boolean;
  createdAt: number;
}

export interface ReminderRecord {
  id: string;
  title: string;
  timeLabel: string;
  completed: boolean;
  createdAt: number;
}

export interface TimerRecord {
  id: string;
  label: string;
  durationSeconds: number;
  endsAt: number;
  finished: boolean;
}

export interface ActiveAction {
  id: string;
  intent: CommandIntent;
  title: string;
  subtitle: string;
  url?: string;
  deepLink?: string;
  appName?: string;
  contactId?: string;
  contactName?: string;
  phoneNumber?: string;
  emailAddress?: string;
  emailSubject?: string;
  message?: string;
  query?: string;
  timestamp: number;
  autoLaunchAt?: number | null;
  launched?: boolean;
}

export interface CommandHistoryItem {
  id: string;
  command: string;
  reply: string;
  intent: CommandIntent;
  actionTitle?: string;
  actionUrl?: string;
  timestamp: number;
  isError?: boolean;
}

export interface AssistantSettings {
  wakePhrase: string;
  wakeWordEnabled: boolean;
  speakReplies: boolean;
  autoLaunch: boolean;
  instantLaunch: boolean;
  keepScreenAwake: boolean;
  language: string;
  voiceURI: string;
  speechRate: number;
}
