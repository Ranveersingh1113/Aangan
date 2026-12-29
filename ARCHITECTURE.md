# Architecture

One Next.js process serves the page and a single API route. SQLite on a persistent disk stores rooms and recordings. Each browser runs its own radio.

```mermaid
flowchart LR
  subgraph Sender
    Mic --> WAV[Mono 16 kHz WAV] --> Outbox[(IndexedDB outbox)]
  end
  Outbox -->|send| API["/api"]
  API <--> DB[(SQLite)]
  API <-->|on demand| Sarvam[Sarvam AI]
  subgraph Receiver
    Queue --> Rules{Quiet hours, mode, motion} --> Speaker
  end
  API -->|sync every 1.4 s| Queue
  API -->|media at playback| Speaker
```

## Client

| File | Role |
|---|---|
| `lib/studio.ts` | `Studio`, the state machine for playback, recording, sync, the tour and Sunday Radio |
| `lib/core.ts` | Pure rules: quiet hours, eligibility, delivery, clocks |
| `lib/audio.ts` | Chimes and WAV encoding |
| `lib/languages.ts` | Supported languages and the original-or-translated choice |
| `lib/sunday.ts` | Picks up to three messages for the weekly show |
| `components/Cabinet.tsx` | Three.js radio, with flat controls if WebGL fails |
| `app/page.tsx` | Companion app and layout |

The phone app and the 3D radio send commands to the same `Studio`, so they cannot disagree. Solo mode and the tour use three fictional homes in memory. Live rooms use the same engine with server data.

## Life of a message

1. **Record.** Holds under 0.5 seconds are discarded. Recording stops and sends at 60 seconds.
2. **Send.** The clip waits in IndexedDB until the server accepts it. A unique key per sender makes retries safe.
3. **Sync.** Receivers fetch only metadata, in server order. New members never see earlier messages.
4. **Decide.** The receiver checks power, its local quiet hours and its playback mode.
5. **Play.** The receiver requests the audio. If it needs another language and the sender agreed, the server runs Saaras → Sarvam Translate → Bulbul and caches the result per clip and language. Any failure plays the original.

## API

Every call is `POST /api` with an `action`.

| Action | Access |
|---|---|
| `create`, `solo` (translate a solo recording) | Public |
| `preview`, `join` | Valid invite |
| `sync`, `send`, `media`, `leave` | Member |
| `invite`, `revoke`, `remove` | Owner |

## Data and security

- Tables: `rooms`, `people`, `membership_cursor`, `invites`, `clips`, `voice_settings`, `versions`, `demo_limits`.
- Session tokens and invite codes are stored as SHA-256 hashes. Invites work once and last one hour.
- Rooms expire after 24 hours. Expired rooms and their recordings are deleted on the next API request.
- Uploads are limited by size, format and measured duration.
- The Sarvam key stays on the server.
- With `RADIO_PUBLIC=1`, limits apply per IP address per hour: 16 new rooms, 80 sends, 80 solo translation requests and 24 translations. All visitors share 120 translations per day.

## Hosting

Fly.io runs one 512 MB machine with a 1 GB encrypted volume mounted at `/app/.data`. It stops when idle and starts on the next request. Run only one instance, because SQLite lives on that machine's disk.

## Known limits

- Recordings are not end-to-end encrypted. The server can read them.
- Closing the tab ends access to a guest session. There are no accounts.
- Polling and SQLite suit a demo, not a large deployment.
