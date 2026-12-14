# Project Status

Last updated: 2026-12-14

## Source of truth
- Repository: `wrysit/toplad-frontend`
- Branch: `main`
- Active project: TopLad Frontend
- Discontinued: `toplad-next` no longer exists. Do not refer to it as the active repository or deployment.

## Confirmed from the repository README
The project is documented as a standalone HTML/CSS/vanilla JavaScript frontend designed to integrate with the separate TopLad backend. The README describes a modular structure with CSS, JS API/config/state layers, page modules, and mock demo data.

The README's listed demo capabilities include navigation, responsive layout, theme switching, scanner and portfolio mock data, paper-position demo actions, and session settings. These are README claims, not a fresh runtime verification.

## Important inspection finding
The current `index.html` is an intro/landing page and contains a destination pointing to `https://toplad-next.vercel.app`. This is stale because `toplad-next` has been discontinued. Treat it as a known integration/deployment mismatch to investigate and correct after the intended current destination is confirmed. Do not guess a replacement URL.

## Immediate next steps
1. Review the source bundle the user is about to provide.
2. Inspect the full repository tree and actual deployed entry flow.
3. Confirm the intended current app destination and deployment configuration.
4. Audit intro animation, navigation, page loading, data sources, and backend API integration.
5. Update this file with verified status after testing.
