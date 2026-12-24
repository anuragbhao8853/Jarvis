import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface AppSummary {
  id: string;
  name: string;
  aliases: string[];
}

interface ContactSummary {
  id: string;
  name: string;
  alias?: string;
  phone?: string;
  email?: string;
}

interface CommandRequestBody {
  command?: unknown;
  apps?: unknown;
  contacts?: unknown;
  conversation?: unknown;
  language?: unknown;
}

interface ParsedCommandResponse {
  intent: string;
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
  settingName?: string;
  settingValue?: boolean;
}

const COMMAND_SCHEMA = {
  type: 'object',
  properties: {
    intent: {
      type: 'string',
      enum: [
        'open_app',
        'whatsapp_message',
        'send_sms',
        'make_call',
        'send_email',
        'web_search',
        'youtube_search',
        'maps_search',
        'set_timer',
        'set_reminder',
        'create_note',
        'control_setting',
        'answer_question',
        'cancel',
      ],
      description: 'The single primary action requested by the user.',
    },
    reply: {
      type: 'string',
      description: 'A natural, crisp, spoken response (1 to 2 short sentences max). No markdown, no emojis.',
    },
    appName: {
      type: 'string',
      description: 'Normalized name of the app to open (e.g., WhatsApp, YouTube, Spotify, Instagram, Gmail, Maps, Chrome, Camera, Phone, Calculator, Calendar).',
    },
    appUrl: {
      type: 'string',
      description: 'If the user asks to open a specific website not in the app list, provide its safe https:// URL.',
    },
    contactName: {
      type: 'string',
      description: 'Name or alias of the recipient/contact (e.g., Mom, Alex, Boss).',
    },
    phoneNumber: {
      type: 'string',
      description: 'Digits and optional leading + if the user spoke a phone number or matched a saved contact.',
    },
    emailAddress: {
      type: 'string',
      description: 'Email address if provided or matched from a saved contact.',
    },
    emailSubject: {
      type: 'string',
      description: 'Short subject line when composing an email.',
    },
    message: {
      type: 'string',
      description: 'Clean, ready-to-send message body dictated by the user for WhatsApp, SMS, or Email.',
    },
    query: {
      type: 'string',
      description: 'Search query for web search, YouTube video/music search, or Maps directions/places.',
    },
    durationSeconds: {
      type: 'integer',
      description: 'Total timer duration in seconds for set_timer.',
    },
    reminderTitle: {
      type: 'string',
      description: 'Short task title for set_reminder.',
    },
    reminderTime: {
      type: 'string',
      description: 'Human-readable time label for set_reminder (e.g., 5:00 PM, Tomorrow at 9 AM, in 30 minutes).',
    },
    noteContent: {
      type: 'string',
      description: 'Exact note text for create_note.',
    },
    settingName: {
      type: 'string',
      enum: ['auto_launch', 'speak_replies', 'wake_word', 'stop_listening'],
      description: 'Assistant control setting name for control_setting.',
    },
    settingValue: {
      type: 'boolean',
      description: 'Target boolean value for control_setting.',
    },
  },
  required: ['intent', 'reply'],
};

function sanitizeApps(raw: unknown): AppSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 60)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id.slice(0, 60) : '',
      name: typeof item.name === 'string' ? item.name.slice(0, 60) : '',
      aliases: Array.isArray(item.aliases)
        ? item.aliases.filter((a): a is string => typeof a === 'string').slice(0, 8)
        : [],
    }))
    .filter((item) => item.name.length > 0);
}

function sanitizeContacts(raw: unknown): ContactSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 80)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id.slice(0, 60) : '',
      name: typeof item.name === 'string' ? item.name.slice(0, 80) : '',
      alias: typeof item.alias === 'string' ? item.alias.slice(0, 60) : undefined,
      phone: typeof item.phone === 'string' ? item.phone.slice(0, 30) : undefined,
      email: typeof item.email === 'string' ? item.email.slice(0, 100) : undefined,
    }))
    .filter((item) => item.name.length > 0);
}

function sanitizeConversation(raw: unknown): Array<{ role: string; text: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-6)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      text: typeof item.text === 'string' ? item.text.slice(0, 400) : '',
    }))
    .filter((item) => item.text.length > 0);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/command', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as CommandRequestBody;
  const rawCommand = typeof body.command === 'string' ? body.command.trim() : '';

  if (!rawCommand) {
    res.status(400).json({ error: 'Command text is required.' });
    return;
  }

  if (rawCommand.length > 1000) {
    res.status(400).json({ error: 'Command is too long. Please keep it under 1,000 characters.' });
    return;
  }

  const apps = sanitizeApps(body.apps);
  const contacts = sanitizeContacts(body.contacts);
  const conversation = sanitizeConversation(body.conversation);
  const language = typeof body.language === 'string' ? body.language.slice(0, 20) : 'en-US';

  const appCatalog = apps
    .map((a) => `${a.name}${a.aliases.length ? ` (aliases: ${a.aliases.join(', ')})` : ''}`)
    .join('; ');

  const contactCatalog = contacts.length
    ? contacts
        .map(
          (c) =>
            `${c.name}${c.alias ? ` [${c.alias}]` : ''}${c.phone ? ` phone:${c.phone}` : ''}${c.email ? ` email:${c.email}` : ''}`
        )
        .join('; ')
    : 'No saved contacts yet.';

  const historyBlock = conversation.length
    ? conversation.map((turn) => `${turn.role}: ${turn.text}`).join('\n')
    : 'None';

  const systemInstruction = [
    'You are Jarvis, a fast, calm, intelligent hands-free voice assistant.',
    'Parse the user spoken command into exactly one structured action intent and write a crisp, natural spoken reply (1-2 short sentences, plain text, no markdown, no asterisks, no emojis).',
    `Respond in the same language as the user's command (preferred locale: ${language}).`,
    `Available apps: ${appCatalog || 'WhatsApp, YouTube, Instagram, Spotify, Gmail, Google Maps, Chrome, Phone, Messages, Camera, Calendar, Calculator, Clock, Telegram'}.`,
    `Saved contacts: ${contactCatalog}.`,
    'Rules:',
    '- If the user asks to send/type/write a WhatsApp message (e.g. "type WhatsApp message to Mom saying I am coming"), use intent "whatsapp_message", match contactName/phoneNumber from saved contacts if possible, and put ONLY the message text in `message` (capitalized naturally, without quotation marks).',
    '- If the user asks to open any app (e.g. "open WhatsApp", "launch YouTube", "open Instagram"), use intent "open_app" and set `appName` to the exact matching app name. If it is a website URL or domain (like "open reddit.com"), set `appName` to "Reddit" and `appUrl` to "https://reddit.com".',
    '- If the user asks to play a song or search videos on YouTube, use intent "youtube_search" and put the clean query in `query`.',
    '- If the user asks for directions, navigation, or nearby places, use intent "maps_search" and put the destination/query in `query`.',
    '- If the user asks to search Google or look up live info on the web, use intent "web_search" and put the query in `query`.',
    '- If the user asks to call someone, use intent "make_call" with `contactName` and `phoneNumber` (if matched or spoken).',
    '- If the user asks to send a regular text/SMS, use intent "send_sms" with `contactName`, `phoneNumber`, and `message`.',
    '- If the user asks to send/compose an email, use intent "send_email" with `contactName`, `emailAddress`, `emailSubject`, and `message`.',
    '- If the user asks to set a timer (e.g. "set a 5 minute timer", "timer for 90 seconds"), use intent "set_timer" and set `durationSeconds` accurately.',
    '- If the user asks to set a reminder, use intent "set_reminder" with `reminderTitle` and `reminderTime`.',
    '- If the user asks to take/save a note or add a task/list item, use intent "create_note" with `noteContent`.',
    '- If the user asks to stop listening, go to sleep, mute voice, unmute voice, or toggle auto-open/hands-free launch, use intent "control_setting".',
    '- If the user says cancel, stop, never mind, or forget it, use intent "cancel".',
    '- For general questions, jokes, calculations, explanations, time/date math, or conversation, use intent "answer_question" and answer accurately and concisely in `reply`.',
    '- Remember the user may have stripped or kept the wake word ("Hey Jarvis"). Ignore any leading wake word.',
    `Current server UTC time: ${new Date().toISOString()}.`,
  ].join('\n');

  const prompt = [
    'Recent context:',
    historyBlock,
    '',
    `User command: "${rawCommand}"`,
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: COMMAND_SCHEMA,
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'Received an empty response from the AI service. Please try again.' });
      return;
    }

    const parsed = JSON.parse(jsonText) as ParsedCommandResponse;
    if (!parsed || typeof parsed.intent !== 'string' || typeof parsed.reply !== 'string') {
      res.status(502).json({ error: 'Could not interpret the AI response. Please try again.' });
      return;
    }

    res.json(parsed);
  } catch (error) {
    console.error('Gemini command error:', error);
    const status = (error as { status?: number })?.status;
    const message = error instanceof Error ? error.message : 'Unexpected server error.';

    if (status === 401 || status === 403 || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      res.status(403).json({
        error: 'Invalid or unauthorized Gemini API key. Please check Settings > Secrets.',
      });
      return;
    }

    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Rate limit or quota reached for the Gemini API key. Please wait a moment and try again.',
      });
      return;
    }

    res.status(500).json({
      error: `Voice command processing failed: ${message}`,
    });
  }
});

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jarvis server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
