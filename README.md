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

Vercel with the Vite preset. `vercel.json` sets SPA rewrites, noindex and security headers.
