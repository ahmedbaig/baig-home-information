# baig-home-weather

The Weather module of the baig.home dashboard: current conditions, a 7 day forecast and world time zones. It runs on its own at `weather.dashboard.example.com` and can also be mounted inside the dashboard shell.

Started from [svelte-frontend-template](https://github.com/ahmedbaig/svelte-frontend-template).

## Stack

Svelte 5 (runes only), SvelteKit 3 with `adapter-static` in SPA mode (config passed to `sveltekit({...})` in `vite.config.ts`, imports through `#lib/...`), TypeScript strict, Vite 8, pnpm workspaces. Tests use Vitest, Testing Library and Playwright.

## Layout

```
apps/weather      the Weather module, standalone SPA plus dist/module/module.js
  src/lib/constants.ts   module info, home place, API path, refresh timing, zone choices and storage key
  src/lib/weather/       types.ts, api.ts → *.svelte.ts state → *.svelte view
apps/shell        splash, login, nav rail and the module loader, for testing Weather inside the frame
packages/ui       paper glass tokens, fonts, components and motion (particle waves); tests/
packages/sdk      API client, ApiError, auth + refresh, session, SSE, scopes, module types; tests/
packages/mock     mock API core plus features/weather.ts, used in dev, preview and e2e; tests/
e2e/              Playwright specs, run against mock mode
docker/           nginx config used by the Dockerfile
```

`packages/sdk`, `packages/ui`, the mock core and `apps/shell` are copies of svelte-frontend-template. Only `packages/mock/src/features` and `apps/weather` are Weather code.

## Code rules

- Types in `types.ts` per package or feature folder, constants in `constants.ts`. No inline paths, keys or timings.
- Tests live in `tests/` next to `src/` (Vitest) and in `e2e/` (Playwright), never inside `src/`.
- Layering: `api.ts` → `*.svelte.ts` state → components. `module.ts` and the routes stay thin.

Inside `apps/weather/src/lib/weather`:

| File                 | What                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| `types.ts`           | `Forecast` (Open-Meteo field names), `Place`, `ForecastLoader`, `Zone`, `Sky` and the store status |
| `api.ts`             | Loader that calls the backend through the sdk client                                               |
| `sample.ts`          | Sample forecast and loader for `/lab`                                                              |
| `forecast.svelte.ts` | `ForecastStore`: load, refresh, keeps last good data on error                                      |
| `zones.svelte.ts`    | Saved time zones (localStorage for now)                                                            |
| `time.ts`            | Zone clock maths with `Intl`                                                                       |
| `format.ts`          | Number, time, compass and day formatting, `days()` summary                                         |
| `WeatherView.svelte` | The screen: header, Now card, radar, forecast strip, zones                                         |

## Commands

Node 24 and pnpm are required.

| Command                                              | What it does                                                                        |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `PUBLIC_MOCK=1 pnpm --filter @dashboard/weather dev` | Weather on :5181 with the mock API, `/lab` uses sample data over the particle field |
| `pnpm dev`                                           | Shell on :5173 and Weather on :5181, both in mock mode                              |
| `pnpm lint`                                          | Prettier check and ESLint                                                           |
| `pnpm check`                                         | svelte-check and tsc, no errors or warnings allowed                                 |
| `pnpm test`                                          | Unit and component tests                                                            |
| `pnpm build`                                         | Builds both apps, including the module build                                        |
| `pnpm e2e`                                           | Playwright against `vite preview` in mock mode. Run `pnpm build` first              |

## Backend contract

- `GET /api/v1/weather/forecast?lat=&lon=` needs the `weather:read` scope and returns Open-Meteo's `current` and `daily` fields plus `fetchedAt`.
- Session and login follow the dashboard edge: `GET /api/v1/session`, `POST /api/v1/auth/login`, `/refresh`, `/logout` with httpOnly cookies, one refresh across tabs (Web Locks). Writes send `X-Dashboard-Request: 1`. `PUBLIC_AUTH_MODE=dev` switches to the localhost dev login (`POST /api/v1/session/dev-login`), which is the default with the mock.
- Every request sends `X-Request-ID` and `X-Correlation-ID`. Errors use the `{ requestId, correlationId, errors: [...] }` envelope and the sdk turns them into `ApiError`.
- The browser never calls Open-Meteo or BOM directly. The Go weather service fetches and caches them.

## Micro frontend contract

`dist/module/module.js` exports `mount(target, ctx)` returning `{ unmount() }`. `ctx` is `{ apiBase, user, navigate, theme }` from `packages/sdk`. The shell reads a manifest of `{ id, title, url, scope }`:

| File                                  | Points at                                                | Used by             |
| ------------------------------------- | -------------------------------------------------------- | ------------------- |
| `apps/shell/static/manifest.dev.json` | `http://localhost:5181/src/module.ts`                    | `pnpm dev`          |
| `apps/shell/static/manifest.json`     | `http://localhost:4181/module/module.js`                 | preview and e2e     |
| `apps/shell/manifest.example.json`    | `https://weather.dashboard.example.com/module/module.js` | copy for production |

## Design rules

Paper glass, tokens in `packages/ui/src/tokens`: warm paper, ink, one blue accent, no orange, square corners, frosted panels, Archivo + Instrument Serif italic + Inter + Geist Mono. The source design is the Weather screen in baig-home-storybook.

## Motion

The shell and `/lab` use the shared particle waves from `packages/ui/src/motion`: a WebGL2 field behind the login screen and the frame, a dissolve on route changes and a distortion pulse when the module container changes. See the template README for the details and guards (reduced motion, hidden tab, DPR cap, frame budget).

## Docker

```sh
docker build --build-arg APP=weather -t dashboard-weather .
docker run -p 8080:8080 dashboard-weather
```

## License

MIT
