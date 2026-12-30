// OpenFreeMap vector style: free, no key. Swapping to a keyed provider (MapTiler) is this URL only.
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

// The replay runs the whole route in the same time, whatever its length.
export const REPLAY_DURATION_MS = 12_000

// maplibre-gl 6 looks for its worker next to its own module, which the Next bundle does not serve,
// so a copy of `maplibre-gl/dist/maplibre-gl-worker.mjs` is served from `public/` (same origin, so
// the CSP keeps `worker-src 'self'`). `map-worker.test.ts` fails when the copy is stale.
export const MAP_WORKER_URL = '/assets/maplibre-gl-worker.mjs'
