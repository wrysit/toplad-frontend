# Mistakes to Avoid

Record failed approaches and regressions so future work does not repeat them.

## Confirmed items
- **Do not target toplad-next.** The user has confirmed that `toplad-next` no longer exists. The active frontend repository is `wrysit/toplad-frontend`.
- **Do not leave stale deployment destinations.** The current `index.html` points to `https://toplad-next.vercel.app`, which is no longer the active project. Confirm the intended destination before changing it; never invent a URL.
- **Do not treat README feature descriptions as runtime proof.** Test navigation, data loading, persistence, and integrations before marking them working.
- **Do not open the app directly with `file://` for integration testing.** The README warns that browser fetch requests may be blocked; use a local static server.

## Entries
_Add root causes and prevention steps as new issues are discovered._

- **Never use browser localStorage as the authoritative live-money risk limit.** Users can clear/reset or change browser storage; it cannot enforce an account-wide daily cap or prevent parallel sessions.
- **Do not promote an unmerged branch just because its name says `real-money-mode`.** Inspect its README, runtime path, tests, and security boundaries; branch names are not evidence of production readiness.
- **Keep wallet signing under explicit user control until a separate automated execution service has server-enforced limits and recovery.**
