# Technical Decisions

## DEC-001 — Active frontend repository
- **Date:** 2026-12-14
- **Decision:** Use `wrysit/toplad-frontend` on `main` as the active frontend source of truth.
- **Context:** User confirmed `toplad-next` no longer exists.
- **Consequences:** New frontend work, documentation, and fixes belong here. Keep the separate `toplad-trading-agent` backend/agent repository untouched unless explicitly requested.

## DEC-002 — Maintain a project knowledge base
- **Date:** 2026-12-14
- **Decision:** Keep durable project notes under `docs/`.
- **Context:** Preserve successful approaches, mistakes, bugs, project status, architecture, and development history between sessions.
- **Consequences:** Update relevant notes whenever meaningful changes are made.
