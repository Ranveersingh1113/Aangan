# Decisions

### 1. Simulate the radio in the browser
Judges can try it immediately, with no hardware to ship. **Cost:** motion, Wi-Fi and the clock are simulated, and the interface says so.

### 2. The receiving radio decides when to play
Each home applies its own time zone, quiet hours and playback mode. One recording can play now in Bengaluru and wait until morning in London. **Cost:** a message has no single delivery time.

### 3. Morning alone does not start playback
In Smart mode, waiting messages need fresh movement after quiet hours, so the radio is unlikely to play to an empty room. **Cost:** a message can wait longer. Always mode is available.

### 4. Keep the speaker's own voice
A parent's real voice is the point of the product. Untranslated recordings play exactly as uploaded, with no voice cloning. **Cost:** translated messages use a synthetic voice.

### 5. Play one version, not two
Listeners hear the original if they understand it and a translation otherwise. This replaced an earlier design that played both in sequence. If translation fails, the original plays.

### 6. Translation needs the sender's consent
It is off by default because it sends a family recording to Sarvam. **Cost:** people must opt in before others hear a translation.

### 7. Launch with four languages
In 24 short voice trials, Hindi, English, Marathi and Tamil were the strongest. Bengali was left out after it dropped a family term. **Limit:** this was a small functional check, not a review by native speakers.

### 8. Use the speaker's chosen language
There is no automatic language detection, so routing stays predictable. **Cost:** speaking a different or mixed language can reduce accuracy. Detection is the natural next step.

### 9. SQLite and polling
One file and a 1.4-second poll cover small family rooms without a separate database or realtime service. **Cost:** one server only. Move to Postgres and push updates to scale.

### 10. Fly.io instead of serverless hosting
SQLite needs a disk that survives restarts, which Vercel's functions do not provide. Fly.io kept the storage code unchanged. **Cost:** a few seconds to wake after idling.

### 11. Temporary guest rooms, no accounts
Joining takes one link, and data is removed after 24 hours. **Cost:** a real seven-day Sunday show needs longer-lived rooms.

### 12. Pre-generated audio for the tour
The tour works without an API key or a microphone and always sounds the same. In live rooms, family messages are real recordings.
