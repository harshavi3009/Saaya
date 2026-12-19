# Frontend rules (React + Vite + Tailwind)

- Structure: `src/shared/` (Harshavi: `api.js`, `live.js`, `mock.js`, `ui/` components, theme), `src/family/` (Harshavi),
  `src/elder/` and `src/public/` (Tanishka), `src/App.jsx` routes (Harshavi).
- Always call the backend through `src/shared/api.js` functions. Paths are relative (`/api/...`, `/ws`);
  `vite.config.js` proxies them to `VITE_PROXY_TARGET` (default `http://localhost:8000`).
- Mock mode: if `VITE_USE_MOCK=true`, `api.js` returns data from `mock.js` (built from the contract examples).
- Live updates: `useLive(onMessage)` hook in `src/shared/live.js` (WebSocket `/ws`, auto-reconnect).
- Current person: stored in localStorage key `saaya_person`, chosen on `/`. Pass it as `by` / `asked_by`.
- Mobile first (360 px wide). Big tap targets. Reuse `src/shared/ui` components; don't restyle per page.
- Plain JavaScript. Ask the human before adding a library.
