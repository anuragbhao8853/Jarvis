import { useState, type FormEvent } from 'react';
import { Bell, Check, Clock, Plus, StickyNote, Trash2 } from 'lucide-react';
import type { NoteRecord, ReminderRecord, TimerRecord } from '../types/assistant';
import { formatDuration, formatRelativeTime } from '../utils/actions';

interface NotesViewProps {
  notes: NoteRecord[];
  reminders: ReminderRecord[];
  timers: TimerRecord[];
  now: number;
  onAddNote: (content: string) => void;
  onToggleNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onAddReminder: (title: string, timeLabel: string) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onDismissTimer: (id: string) => void;
  onStartQuickTimer: (label: string, seconds: number) => void;
}

export function NotesView({
  notes,
  reminders,
  timers,
  now,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onDismissTimer,
  onStartQuickTimer,
}: NotesViewProps) {
  const [noteText, setNoteText] = useState('');
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderTime, setReminderTime] = useState('Today');

  const handleNoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(noteText.trim());
    setNoteText('');
  };

  const handleReminderSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return;
    onAddReminder(reminderTitle.trim(), reminderTime.trim() || 'Anytime');
    setReminderTitle('');
    setReminderTime('Today');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F5F8]">
          Notes, Reminders & Timers
        </h1>
        <p className="mt-1 text-sm text-[#8D96A5]">
          Everything you dictate to Jarvis is stored privately on this device.
        </p>
      </div>

      {/* Active timers */}
      <section className="rounded-2xl bg-[#13171F] border border-white/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-blue-400" />
            <h2 className="font-display text-base font-semibold text-[#F3F5F8]">Timers</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: '1m', seconds: 60 },
              { label: '5m', seconds: 300 },
              { label: '10m', seconds: 600 },
              { label: '25m', seconds: 1500 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onStartQuickTimer(`${preset.label} timer`, preset.seconds)}
                className="min-h-[36px] cursor-pointer rounded-lg border border-white/10 bg-[#0B0D11] px-3 text-xs font-mono-tabular text-[#C5CCD8] hover:border-white/25 hover:text-white"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        </div>

        {timers.length === 0 ? (
          <p className="text-sm text-[#8D96A5]">
            No active timers. Say "Hey Jarvis, set a 5 minute timer" or tap a preset above.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {timers.map((timer) => {
              const remaining = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
              const done = timer.finished || remaining === 0;
              return (
                <div
                  key={timer.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                    done
                      ? 'border-amber-400/40 bg-amber-500/10'
                      : 'border-white/10 bg-[#0B0D11]'
                  }`}
                >
                  <div>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#F3F5F8]">
                      {done ? '00:00' : formatDuration(remaining)}
                    </p>
                    <p className="text-xs text-[#8D96A5]">
                      {timer.label}
                      {done ? ' · Done' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDismissTimer(timer.id)}
                    className="min-h-[38px] cursor-pointer rounded-lg border border-white/10 bg-white/[0.06] px-3 text-xs font-medium text-[#E2E8F0] hover:bg-white/[0.12]"
                  >
                    {done ? 'Dismiss' : 'Cancel'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Reminders */}
        <section className="rounded-2xl bg-[#13171F] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-[#F3F5F8]">Reminders</h2>
          </div>

          <form onSubmit={handleReminderSubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              placeholder="Remind me to…"
              className="flex-1 min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
            />
            <input
              type="text"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              placeholder="Time"
              className="sm:w-32 min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Add reminder"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl bg-[#F3F5F8] px-4 text-[#0B0D11] hover:bg-white shrink-0"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {reminders.length === 0 ? (
            <p className="text-sm text-[#8D96A5] py-4">No reminders yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {reminders.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <button
                    type="button"
                    onClick={() => onToggleReminder(item.id)}
                    className="flex flex-1 cursor-pointer items-center gap-3 text-left min-w-0"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        item.completed
                          ? 'border-emerald-400 bg-emerald-500 text-[#052E16]'
                          : 'border-white/25'
                      }`}
                    >
                      {item.completed && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm truncate ${
                          item.completed ? 'text-[#8D96A5] line-through' : 'text-[#F3F5F8]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[#8D96A5]">{item.timeLabel}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReminder(item.id)}
                    aria-label="Delete reminder"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#8D96A5] hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Voice Notes */}
        <section className="rounded-2xl bg-[#13171F] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <StickyNote className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-[#F3F5F8]">Notes</h2>
          </div>

          <form onSubmit={handleNoteSubmit} className="flex gap-2">
            <input
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write or dictate a note…"
              className="flex-1 min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Add note"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl bg-[#F3F5F8] px-4 text-[#0B0D11] hover:bg-white shrink-0"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {notes.length === 0 ? (
            <p className="text-sm text-[#8D96A5] py-4">No notes saved yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {notes.map((note) => (
                <li key={note.id} className="flex items-start justify-between gap-3 py-3">
                  <button
                    type="button"
                    onClick={() => onToggleNote(note.id)}
                    className="flex flex-1 cursor-pointer items-start gap-3 text-left min-w-0"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        note.completed
                          ? 'border-emerald-400 bg-emerald-500 text-[#052E16]'
                          : 'border-white/25'
                      }`}
                    >
                      {note.completed && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm leading-relaxed ${
                          note.completed ? 'text-[#8D96A5] line-through' : 'text-[#F3F5F8]'
                        }`}
                      >
                        {note.content}
                      </p>
                      <p className="text-xs text-[#8D96A5] mt-0.5">
                        {formatRelativeTime(note.createdAt)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label="Delete note"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#8D96A5] hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
