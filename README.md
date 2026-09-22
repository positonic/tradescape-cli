# Tradescape CLI

Command-line interface for the Tradescape trading platform. Every command takes
`--json` and exits non-zero on failure, so it is safe to script against — or to
call from an agent.

## Install

```bash
cd tradescape-cli
bun install
bun run build
npm link   # or: bun link
```

## Authenticate

```bash
ts config set-url https://tradetronic.vercel.app
ts login
```

`ts login` accepts either credential and stores a durable one:

- Paste a **`ts_live_` API key** → verified and saved.
- Paste a **JWT** (from `POST /api/auth/extension-token`) → the CLI exchanges it
  for an API key, so you are not back here in 7 days.

Config lives in `~/.tradescape/config.json` (mode 0600). Environment variables
`TRADESCAPE_API_URL`, `TRADESCAPE_API_KEY` and
`TRADESCAPE_CLIENT_ENCRYPTION_KEY` override the file, for CI and one-off shells.

```bash
ts status          # connection + who you are + what is configured
ts whoami
ts auth keys list
ts auth keys create -n "laptop" --expires 90d
ts auth keys revoke <id>
ts logout
```

## Alerts

```bash
ts alerts list
ts alerts list -s pending -p BTC/USDT --json

# Directions and types are case-insensitive; a bare coin resolves to a pair
ts alerts create -p BTC/USDT -t 94200 -d above
ts alerts create -p ETH -t 3000 -d below --type candle -i 4h

ts alerts update <id> -t 95500 -d below
ts alerts cancel <id>
ts alerts delete <id>
```

### Importing alerts from text

The server parses free-form commentary into structured alerts:

```bash
ts alerts parse -t "BTC 4H close above 100k, ETH price 3.2k"
ts alerts import -f notes.txt --dry-run
ts alerts import -f notes.txt
cat notes.txt | ts alerts import -f -
```

`import` exits 1 if any alert failed, and prints what it skipped and why.

## Setups

```bash
ts setups list [-s active] [--public|--private] [--json]
ts setups get <id>
ts setups create -p BTC/USDT -d long -e 42000 -t 45000 -s 40000 --timeframe 4h -n "notes"
ts setups update <id> -e 43000          # unnamed levels are preserved
ts setups notes <id> "revised thesis"
ts setups privacy <id> public
ts setups pair <id> ETH/USDT
ts setups activate <id...> | ts setups deactivate <id...>
ts setups delete <id>
ts setups from-transcription <transcriptionId>
```

## Trades

```bash
ts trades list [-p BTC/USDT] [-l 50] [-o 0]
ts trades orders
ts trades positions [-s open]
ts trades position <id>          # position + its trades and orders
ts trades sync -e binance [-m incremental] [--since 2026-01-01]
```

### Exchange credentials

`trades sync`, `live subscribe` and `portfolio snapshot` send exchange API keys
to the server. Two setup steps:

```bash
# Must match the server's NEXT_PUBLIC_CLIENT_ENCRYPTION_KEY
ts config set-encryption-key <key>

ts keys add binance                # prompts for anything not passed as a flag
ts keys add binance -k <key> -s <secret>
ts keys add hyperliquid -w <wallet>
ts keys list
ts keys remove binance
ts keys clear
```

Credentials are stored in `~/.tradescape/keys.json`, AES-encrypted and mode
0600. That is protection against a stray `cat`, not against someone with access
to your account — the decryption key sits in the same directory. Treat the
machine as trusted, and prefer read-only exchange keys.

## Everything else

```bash
ts pairs list [-q BTC] | ts pairs resolve BTC
ts daily summary [-d 2026-01-15] | ts daily pnl --from … --to … | ts daily week
ts portfolio snapshot | list | latest | recent | stats | compare <a> <b> | cleanup
ts sources list | create <name>
ts live subscribe | unsubscribe | data | status
ts agents list | ask "what's my BTC exposure?" [-a <agentId>]
ts video list | add <url> | search <query> | count
ts transcription list | get <id> | create <text> | rename <id> <title>
```

## Scripting

```bash
# stdout is data, stderr is commentary, exit code is the verdict
ts alerts list --json | jq '.[] | select(.status == "PENDING") | .id'

if ! ts status --json > /dev/null; then
  echo "not authenticated" >&2
fi
```

## Development

```bash
bun install
bun run typecheck
bun run build
```

The CLI depends on `tradescape-sdk`. For local development against an unpublished
SDK, link it:

```bash
cd ../tradescape-sdk && bun link
cd ../tradescape-cli && bun link tradescape-sdk
```
