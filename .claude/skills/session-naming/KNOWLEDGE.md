# session-naming — knowledge

> **Read this before changing anything in this skill.** It records what the skill is, what already exists and why
> it is built this way — the change you have in mind may be unnecessary, already covered, or better done elsewhere.
> **After any change to this skill, update this file in the same change:** add a Change log line and fix every
> section the change affects.

## What it is
A standing rule: every Claude Code session names itself after its first answer (`Subject – key detail`, ≤ ~60
chars, real names and numbers, no project prefix) and renames itself only when the main subject clearly changes.
Owner's request 05/12/2026, so sessions stay searchable in the app sidebar, on claude.ai and in `claude --resume`.

## How it works
- `SKILL.md` only — no scripts. The same two files live in `~/.claude/skills/session-naming/` (nfm-work-skills,
  covers sessions with no repo) and in `.claude/skills/session-naming/` of each active repo (vessla, SkiTrip,
  telavio, PTSergiu). Keep all copies byte-identical.
- Desktop app: `mcp__ccd_session_mgmt__set_session_title` with `session_id: "self"`. Verified 05/12/2026 (Claude
  Code 2.1.311): it updates the app's session record (`title`, `titleSource: "tool"`, `previousTitles`) **and**
  appends `{"type":"custom-title",…}` to `~/.claude/projects/<folder>/<cli-session-id>.jsonl`.
- Terminal CLI: no self-rename tool, so the owner types `/rename <name>` (writes the same `custom-title` entry).

## Already built — check before adding
- The app auto-titles sessions (`titleSource: "auto"`); those titles are often generic ("Remediation tracker
  review" ×26), which is why this rule exists. `titleSource: "user"` = typed by the owner: never overwrite.
- The `file-chat-to-project` plugin skill does the same job for claude.ai chats, not Code sessions.
- One-off clean-up 05/12/2026: 104 vague local session names renamed; backup at
  `~/.claude/session-names-backup-2026-12-05.tsv` (file, session id, app id, old, new).

## Rules that must hold
- Name after the first answer, never before (05/12/2026).
- Never rename a session the owner named; never rename for a side question.
- No project or folder prefix ("NFM – …").
- Never edit message content in a session file; renames go through the tool or an appended `custom-title` line.

## Before you change it
Change all copies together (this repo + every repo listed above) and commit each repo's copy on `main`.

## Change log
- 05/12/2026 — created; self-rename via `set_session_title("self")` confirmed — owner's naming rule.
