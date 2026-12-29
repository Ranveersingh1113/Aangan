# Aangan · Family Radio

**Speak once. Every home hears it when the time is right.**

[Live demo](https://aangan-radio.fly.dev) · [Architecture](ARCHITECTURE.md) · [Decisions](DECISIONS.md)

![The Aangan radio](public/radio/still.png)

Aangan is a shared radio for a family living in different homes. Hold one button and talk. Each home's radio plays the message when someone walks past, in a language they understand, and never during their night.

This is a working browser simulation of the radio and its companion app. Recording, delivery and translation are real. The hardware, motion sensor and clock controls are simulated.

## Try it

1. Select **Walk past** to hear Maa's message, then follow the steps to London, where it waits for morning.
2. Select **Take the tour** for a hands-free 90-second version.
3. Select **Invite** to create a family, then open the link on another device to exchange real recordings. Allow Sarvam translation when joining if you want your voice translated.

The demo server sleeps when idle, so the first visit can take a few seconds.

## Features

- Push-to-talk recordings of up to 60 seconds, delivered in the speaker's own voice
- Per-home quiet hours, time zones and Smart, Always or Manual playback
- Optional voice translation between Hindi, English, Marathi and Tamil
- Interactive 3D radio with a paired phone remote
- Memory Vault for saved messages, and Sunday Family Radio, a short show made from the week's messages
- Private 24-hour family rooms with single-use invite links

## Sarvam AI

| Model | Use |
|---|---|
| Saaras v3 | Speech to text |
| Sarvam Translate v1 | Text translation |
| Bulbul v3 | Translated speech, sample voices and the Sunday Radio host |

## Run locally

Requires Node 24 or later.

```sh
npm ci
cp .env.example .env.local   # optional: add SARVAM_API_KEY for live translation
npm run dev
```

Open http://localhost:3000. Everything except live translation works without a key.

## Test

```sh
npm run typecheck
npm test
npx playwright install firefox webkit   # once; Chrome must also be installed
npm run build && npm run test:e2e
```

`tests/manual/` holds checks that need a running server or paid Sarvam credits.

## Deploy

The app runs as one container with a persistent disk. For your own copy, change `app` in `fly.toml`, then:

```sh
fly apps create <name>
fly volumes create radio_data --size 1 --region iad
fly secrets set SARVAM_API_KEY=<key>
fly deploy --ha=false
fly ips allocate-v4 --shared && fly ips allocate-v6   # if the deploy did not add them
```

## Layout

```text
src/app/          page, styles and the /api route
src/components/   3D radio, guides and button help
src/lib/          playback engine, audio, languages, Sarvam client
public/           sample voices and radio textures
tests/            unit and API tests, plus manual checks
e2e/              browser tests
```
