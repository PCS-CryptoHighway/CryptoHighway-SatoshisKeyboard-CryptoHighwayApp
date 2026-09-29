# Satoshi's Keyboard · presentation prototype

A clickable prototype of a trading game on live market data. No blockchain, no real money.

## Run

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

## Presenter panel

Press Option+Shift+D, or add `?presenter=1` to the URL.

## Info sheets

Every value and control has a small "i". Press `?` to show all of them.

## Deploy

The game server serves the build: `cryptohighway.app/fun` and `/ranked` return `index.html`, assets load from `/game/`
(Server `src/features/sk-web`, behind the `SK_WEB_ENABLED` flag; headers and CSP live there).

```bash
VITE_SK_API_BASE= bash scripts/deploy.sh --dry-run
```

`scripts/deploy.sh` runs the tests, builds here, checks the artefact, rsyncs `dist/` to the server's `web/dist.new`
and swaps it in; `/fun` answering 401 (or anything that does not name the new build) puts the old build back.
`VITE_SK_API_BASE` must be given: empty for the same origin, or the API's `https://` address.
Every build writes `dist/version.json` (`{sha, builtAt}`); an open page offers a reload when a newer one is served.
CI (`.github/workflows/ci.yml`) runs `npm ci`, the tests, the build and the deploy gate's self-test on every push.
