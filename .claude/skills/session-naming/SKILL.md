---
name: session-naming
description: Give every Claude Code session a meaningful, searchable name after the first answer, and rename it if the main subject changes.
---
> **Changing this skill?** First read [KNOWLEDGE.md](KNOWLEDGE.md) — what it is, what already exists and why; the change may be unnecessary or better done another way. After any change, update KNOWLEDGE.md in the same change.

# Name the session

After answering the first request (never before; the answer comes first), give this session a name:
`Subject – key detail`, about 60 characters at most, using the real names and numbers in the work
(contract, booking, container, customer, feature, version). No project or folder prefix.
Good: "Halcor 2883 – add EGHU3903857", "Ski App – Marilleva route fix".
Bad: "New session", "Fixes", "App addition", "Side chat", a truncated first message.

How:
- In the Claude desktop app (Code tab): call `mcp__ccd_session_mgmt__set_session_title` with
  `session_id: "self"` and the new title. Load it first with ToolSearch
  (`select:mcp__ccd_session_mgmt__set_session_title`) if it is only listed as deferred.
  It updates the sidebar and the session file that `claude --resume` reads.
- Anywhere else (terminal `claude`, no such tool): tell the owner in one line: `/rename <name>`.
- A subagent cannot rename the session it runs in: leave it to the main session.

Rename only when the main subject has clearly changed (two or more messages on something new),
never for a side question, and never if the owner named the session themselves
(`get_session` with "self" shows the current title; a title the owner typed is theirs).
If a new request clearly belongs in a different session, answer it, then suggest in one line
that the owner starts a new session for it.
