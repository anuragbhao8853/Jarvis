import { useState, type FormEvent } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { AppShortcut } from '../types/assistant';
import { sanitizeExternalUrl } from '../utils/actions';

interface AppsViewProps {
  apps: AppShortcut[];
  onAddCustomApp: (app: AppShortcut) => void;
  onDeleteCustomApp: (id: string) => void;
}

const CATEGORIES: Array<AppShortcut['category'] | 'All'> = [
  'All',
  'Messaging',
  'Media',
  'Social',
  'Productivity',
  'Utilities',
  'Shopping',
  'Custom',
];

export function AppsView({ apps, onAddCustomApp, onDeleteCustomApp }: AppsViewProps) {
  const [filter, setFilter] = useState<AppShortcut['category'] | 'All'>('All');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [aliases, setAliases] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  const visibleApps =
    filter === 'All' ? apps : apps.filter((app) => app.category === filter);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const safeUrl = sanitizeExternalUrl(url);

    if (!trimmedName) {
      setError('Enter an app or website name.');
      return;
    }
    if (!safeUrl) {
      setError('Enter a valid URL such as https://discord.com or notion.so.');
      return;
    }

    const parsedAliases = aliases
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    onAddCustomApp({
      id: `custom-${Date.now()}`,
      name: trimmedName,
      category: 'Custom',
      url: safeUrl,
      aliases: parsedAliases,
      accent: '#3B82F6',
      isCustom: true,
    });

    setName('');
    setUrl('');
    setAliases('');
    setError('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F5F8]">
            Connected Apps
          </h1>
          <p className="mt-1 text-sm text-[#8D96A5]">
            Say "Hey Jarvis, open WhatsApp" or tap any shortcut below. Add custom websites or apps anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#F3F5F8] px-4 py-2 text-sm font-semibold text-[#0B0D11] transition-colors hover:bg-white whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Close form' : 'Add app'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#13171F] border border-white/10 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">App or site name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Notion"
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">Website URL</span>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="e.g. https://notion.so"
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm font-mono-tabular text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">Voice aliases (optional)</span>
              <input
                type="text"
                value={aliases}
                onChange={(e) => setAliases(e.target.value)}
                placeholder="e.g. workspace, wiki"
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
              />
            </label>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] cursor-pointer rounded-xl bg-blue-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-400"
            >
              Save shortcut
            </button>
          </div>
        </form>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((category) => {
          const active = filter === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setFilter(category)}
              className={`min-h-[40px] cursor-pointer rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1E2430] text-[#F3F5F8] border border-white/15'
                  : 'text-[#8D96A5] hover:text-[#E2E8F0] hover:bg-white/[0.04]'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* App Grid */}
      {visibleApps.length === 0 ? (
        <div className="rounded-2xl bg-[#13171F] border border-white/10 p-10 text-center">
          <p className="text-sm text-[#8D96A5]">
            No apps in this category yet. Click Add app to create your own voice shortcut.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {visibleApps.map((app) => {
            const monogram = app.name.slice(0, 2).toUpperCase();
            return (
              <div
                key={app.id}
                className="group flex flex-col justify-between rounded-2xl bg-[#13171F] border border-white/[0.08] p-4 transition-colors hover:border-white/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-semibold text-white"
                      style={{ backgroundColor: `${app.accent}24`, color: app.accent }}
                    >
                      {monogram}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-semibold text-[#F3F5F8] truncate">
                        {app.name}
                      </h3>
                      <p className="text-xs text-[#8D96A5] truncate">{app.category}</p>
                    </div>
                  </div>
                  {app.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomApp(app.id)}
                      aria-label={`Remove ${app.name}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8D96A5] hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                  <span className="text-xs text-[#8D96A5] truncate">
                    "Open {app.name}"
                  </span>
                  <a
                    href={app.url}
                    target={app.url.startsWith('http') ? '_blank' : undefined}
                    rel={app.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/[0.06] px-3 text-xs font-medium text-[#F3F5F8] transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
