# TopLad Development Knowledge Base

This folder is the persistent source of truth for project history, decisions, successful patterns, mistakes to avoid, and product specifications. Update it as part of meaningful development work.

## Project identity
- Active frontend repository: `wrysit/toplad-frontend`
- Default branch: `main`
- `toplad-next` is discontinued and no longer exists as an active project/repository. Do not target it, deploy to it, or use it as the assumed source of truth.
- The older `toplad-trading-agent` repository is a separate backend/agent project. Do not overwrite or casually restructure it while working on this frontend.

## Working rules
1. Inspect the current implementation before editing.
2. Preserve working UI, navigation, and responsive behaviour unless a change explicitly requires otherwise.
3. Do not replace real integrations with mock data or silently reintroduce mock data into live flows.
4. Keep frontend/backend boundaries clear; centralise API configuration and requests.
5. Make small, testable changes and verify the affected flow after each change.
6. Record important wins, regressions, root causes, and decisions in the relevant files in this folder.
7. Never claim a feature works until it has been exercised or otherwise verified.
8. Keep user-provided performance figures labelled as reported until supported by raw, reproducible evidence.
9. Fail closed on missing safety data; do not convert unknown values into a pass.
10. Never change trading risk constants or stage rules without explicit owner approval.

## Index
- [Project status](PROJECT_STATUS.md)
- [Grok Core specification](GROK_CORE_SPEC.md)
- [Grok Core source metrics and evidence notes](GROK_CORE_EVIDENCE.md)
- [Grok Core implementation roadmap and task register](GROK_CORE_ROADMAP.md)
- [What works](lessons/WHAT_WORKS.md)
- [Mistakes to avoid](lessons/MISTAKES_TO_AVOID.md)
- [Bug log](lessons/BUG_LOG.md)
- [Technical decisions](decisions/TECHNICAL_DECISIONS.md)
- [Development log](changelog/DEVELOPMENT_LOG.md)
- [Architecture overview](architecture/OVERVIEW.md)
