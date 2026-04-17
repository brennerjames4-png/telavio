"use client";

/**
 * Shared messaging UI for the 3-party lease thread.
 *
 * One component used by:
 *   - Agent hub        → apiBase=`/api/leases/<id>/messages`,    viewerRole=agent
 *   - Tenant portal    → apiBase=`/api/public/leases/<token>/messages`, viewerRole=tenant
 *   - Landlord portal  → apiBase=`/api/public/landlord/<token>/messages`, viewerRole=landlord
 *
 * Supports optional file attachments (meter photos, scanned IDs, provider
 * correspondence PDFs). Images render inline as thumbnails; other types
 * render as a download link.
 *
 * Backend logic is identical for all three — the route decides the
 * sender_role from the caller's auth and writes it into the row, so the
 * client just needs to render whatever comes back.
 *
 * Polls every 15s while the tab is open.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ROLE_COLOR,
  ROLE_LABEL_EN,
  type ParticipantRole,
} from "@/lib/roles";

type UtilityTag = "electricity" | "water" | "gas" | "arnona";

interface Message {
  id: string;
  senderRole: ParticipantRole;
  senderName: string;
  body: string;
  attachmentUrl: string | null;
  attachmentMime: string | null;
  attachmentName: string | null;
  attachmentSize: number | null;
  attachmentTargetUtility: UtilityTag | null;
  createdAt: string;
}

const POLL_MS = 15_000;
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const ACCEPTED_TYPES =
  "image/jpeg,image/png,image/heic,image/heif,image/webp,application/pdf";

export default function LeaseThread({
  apiBase,
  viewerRole,
  compact = false,
}: {
  /** API endpoint for GET + POST. Role is derived server-side. */
  apiBase: string;
  /** Which party the current viewer is — used to right-align their own bubbles. */
  viewerRole: ParticipantRole;
  /** Compact mode tightens spacing for embedding inside a card. */
  compact?: boolean;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileTarget, setFileTarget] = useState<"all" | UtilityTag>("all");
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(apiBase);
      if (!res.ok) return;
      const rows = (await res.json()) as Message[];
      setMessages(rows);
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  // Auto-scroll to bottom on new messages.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setFileError(null);
    if (!f) {
      setFile(null);
      return;
    }
    if (f.size > MAX_ATTACHMENT_BYTES) {
      setFileError("File is too large (15 MB max).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFile(f);
  }

  function clearFile() {
    setFile(null);
    setFileTarget("all");
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body && !file) return;
    if (sending) return;
    setSending(true);

    let res: Response;
    if (file) {
      const form = new FormData();
      form.set("body", body);
      form.set("file", file);
      form.set("attachmentTargetUtility", fileTarget);
      res = await fetch(apiBase, { method: "POST", body: form });
    } else {
      res = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
    }

    if (res.ok) {
      const msg = (await res.json()) as Message;
      setMessages((prev) => [...prev, msg]);
      setDraft("");
      clearFile();
    }
    setSending(false);
  }

  return (
    <div
      className={`rounded-2xl border border-gray-100 bg-white ${compact ? "p-4" : "p-5"}`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="text-[13px] font-bold text-gray-900">
          Lease conversation
        </div>
        <div className="text-[11px] text-gray-400">
          Agent · Tenant · Landlord
        </div>
      </div>

      <div
        ref={scrollRef}
        className="space-y-3 overflow-y-auto pr-1 mb-3"
        style={{ maxHeight: compact ? 300 : 420 }}
      >
        {loading ? (
          <div className="text-[12px] text-gray-400 py-6 text-center">
            Loading…
          </div>
        ) : messages.length === 0 ? (
          <div className="text-[12px] text-gray-400 py-6 text-center">
            No messages yet — start the conversation.
          </div>
        ) : (
          messages.map((m) => (
            <MessageBubble
              key={m.id}
              message={m}
              isMine={m.senderRole === viewerRole}
            />
          ))
        )}
      </div>

      {/* Pending-file preview chip, shown above the input when one is selected. */}
      {file && (
        <div className="mb-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span>📎</span>
              <span className="truncate font-medium text-gray-700">
                {file.name}
              </span>
              <span className="text-gray-400">{formatSize(file.size)}</span>
            </div>
            <button
              type="button"
              onClick={clearFile}
              className="text-gray-400 hover:text-red-500 font-semibold"
              aria-label="Remove attachment"
            >
              ✕
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <label className="text-gray-500 text-[11px]">
              Use for submission packet:
            </label>
            <select
              value={fileTarget}
              onChange={(e) =>
                setFileTarget(e.target.value as "all" | UtilityTag)
              }
              className="px-2 py-1 rounded-lg border border-gray-200 bg-white text-[12px] focus:border-gray-900 focus:outline-none"
            >
              <option value="all">All utilities</option>
              <option value="electricity">⚡ Electricity only</option>
              <option value="water">💧 Water only</option>
              <option value="gas">🔥 Gas only</option>
              <option value="arnona">🏛 Arnona only</option>
            </select>
          </div>
        </div>
      )}
      {fileError && (
        <div className="mb-2 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-[12px]">
          {fileError}
        </div>
      )}

      <form onSubmit={send} className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          onChange={handleFilePick}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          className="shrink-0 w-9 h-9 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition flex items-center justify-center disabled:opacity-50"
          aria-label="Attach a file"
          title="Attach a photo or PDF"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        </button>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(e as unknown as React.FormEvent);
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder={file ? "Add a caption (optional)…" : "Type a message…"}
          className="flex-1 resize-none px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || (!draft.trim() && !file)}
          className="bg-gray-900 text-white px-4 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition disabled:opacity-50"
        >
          {sending ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}

function MessageBubble({
  message,
  isMine,
}: {
  message: Message;
  isMine: boolean;
}) {
  const color = ROLE_COLOR[message.senderRole];
  const isImage = message.attachmentMime?.startsWith("image/");

  // Treat the auto-generated "📎 filename" body as a visual placeholder — when
  // the message is just a file with no real caption, hide the body text so the
  // attachment isn't preceded by redundant "📎 image.jpg" text in the bubble.
  const hideBody =
    !!message.attachmentUrl &&
    message.body.startsWith("📎 ") &&
    message.body.slice(2).trim() === (message.attachmentName ?? "").trim();

  return (
    <div className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[85%]">
        <div
          className={`flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide mb-0.5 ${
            isMine ? "justify-end" : "justify-start"
          } ${color.text}`}
        >
          <span>{ROLE_LABEL_EN[message.senderRole]}</span>
          <span className="text-gray-300">·</span>
          <span className="text-gray-400 normal-case tracking-normal font-medium">
            {message.senderName}
          </span>
        </div>

        {message.attachmentUrl && isImage && (
          <a
            href={message.attachmentUrl}
            target="_blank"
            rel="noopener"
            className="block mb-1"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={message.attachmentUrl}
              alt={message.attachmentName ?? "attachment"}
              className="rounded-2xl max-h-60 max-w-full object-cover border border-gray-100"
              loading="lazy"
            />
          </a>
        )}

        {message.attachmentUrl && message.attachmentTargetUtility && (
          <div
            className={`text-[10px] font-semibold uppercase tracking-wide mb-1 ${
              isMine ? "text-right" : "text-left"
            }`}
          >
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/80 text-gray-600">
              for {message.attachmentTargetUtility} only
            </span>
          </div>
        )}

        {message.attachmentUrl && !isImage && (
          <a
            href={message.attachmentUrl}
            target="_blank"
            rel="noopener"
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-2xl text-[12px] font-medium mb-1 border ${
              isMine
                ? "border-white/40 bg-white/20 text-white"
                : "border-gray-100 bg-gray-50 text-gray-700 hover:bg-gray-100"
            }`}
          >
            <svg
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 16V8a5 5 0 0110 0v9a3 3 0 01-6 0V8"
              />
            </svg>
            <span className="truncate">
              {message.attachmentName ?? "Attachment"}
            </span>
            {message.attachmentSize != null && (
              <span
                className={`text-[10px] ${isMine ? "text-white/70" : "text-gray-400"}`}
              >
                {formatSize(message.attachmentSize)}
              </span>
            )}
          </a>
        )}

        {!hideBody && (
          <div
            className={`inline-block px-3 py-2 rounded-2xl text-[13px] whitespace-pre-wrap break-words ${
              isMine ? color.bubble : "bg-gray-100 text-gray-900"
            }`}
          >
            {message.body}
          </div>
        )}
        <div className="text-[10px] text-gray-400 mt-0.5">
          {new Date(message.createdAt).toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </div>
      </div>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
