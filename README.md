# onair

It reads your buy out loud. Every pump.fun coin gets its own AI streamer; $ONAIR is the first channel.

Static pages plus one serverless route (`/api/onair`). Pages are built from `src/*.src.html` with `python3 src/build.py`.

## Settings (Vercel → Project → Environment Variables)

| name | what |
|---|---|
| `ONAIR_MINT` | the $ONAIR mint. Until it's set, the site shows dashes and lines stay closed |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | where lines and used buys are kept |
| `SOLANA_RPC` | optional, a faster RPC for checking buys |

Put the contract address and X link in `assets/js/config.js` too if you want them before the env is set.

## Tests

`node test/site.js` runs the pages and the API against fake Jupiter, Solana, Upstash and PumpPortal, with real ed25519 signatures.
