import { useState, type FormEvent } from 'react';
import { MessageCircle, Phone, Plus, Trash2, User } from 'lucide-react';
import type { ContactRecord } from '../types/assistant';
import { buildCallUrl, buildWhatsAppUrl, cleanPhoneDigits } from '../utils/actions';

interface ContactsViewProps {
  contacts: ContactRecord[];
  onAddContact: (contact: ContactRecord) => void;
  onDeleteContact: (id: string) => void;
}

export function ContactsView({ contacts, onAddContact, onDeleteContact }: ContactsViewProps) {
  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const digits = cleanPhoneDigits(phone);

    if (!trimmedName) {
      setError('Enter a contact name.');
      return;
    }
    if (digits.length < 7) {
      setError('Enter a valid phone number including country code (e.g. +91 98765 43210).');
      return;
    }

    onAddContact({
      id: `contact-${Date.now()}`,
      name: trimmedName,
      alias: alias.trim() || undefined,
      phone: phone.trim(),
      email: email.trim() || undefined,
      createdAt: Date.now(),
    });

    setName('');
    setAlias('');
    setPhone('');
    setEmail('');
    setError('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F5F8]">
            Contacts
          </h1>
          <p className="mt-1 text-sm text-[#8D96A5]">
            Save names and nicknames like "Mom" or "Alex" so Jarvis can type WhatsApp messages and dial hands-free.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#13171F] border border-white/10 p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-[#F3F5F8]">Add contact</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">Full name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#8D96A5]">Voice nickname</span>
              <input
                type="text"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="e.g. Mom, Boss"
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#8D96A5]">
              WhatsApp phone number (with country code)
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 98765 43210 or +1 555 234 5678"
              className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm font-mono-tabular text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-emerald-400/60 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#8D96A5]">Email (optional)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. priya@example.com"
              className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#0B0D11] border border-white/10 px-3 text-sm text-[#F3F5F8] placeholder:text-[#5B6474] focus:border-blue-400/60 focus:outline-none"
            />
          </label>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F3F5F8] px-4 text-sm font-semibold text-[#0B0D11] transition-colors hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Save contact
          </button>
        </form>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl bg-[#13171F] border border-white/10 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
            <h2 className="font-display text-base font-semibold text-[#F3F5F8]">
              Saved contacts
            </h2>
            <span className="text-xs font-mono-tabular text-[#8D96A5]">
              {contacts.length} stored locally
            </span>
          </div>

          {contacts.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.05] text-[#8D96A5]">
                <User className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-[#E2E8F0]">No contacts saved yet</p>
              <p className="text-xs text-[#8D96A5] max-w-sm mx-auto">
                Add someone here to direct WhatsApp messages automatically, or simply say "Send a WhatsApp message saying…" and pick the contact inside WhatsApp.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {contacts.map((contact) => (
                <li
                  key={contact.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-sm font-semibold text-[#F3F5F8] truncate">
                        {contact.name}
                      </span>
                      {contact.alias && (
                        <span className="text-xs text-[#8D96A5]">· {contact.alias}</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-mono-tabular text-[#8D96A5]">
                      {contact.phone}
                      {contact.email ? ` · ${contact.email}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={buildWhatsAppUrl(contact.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                    <a
                      href={buildCallUrl(contact.phone)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/[0.06] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.12] whitespace-nowrap"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Call
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      aria-label={`Delete ${contact.name}`}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#8D96A5] hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
