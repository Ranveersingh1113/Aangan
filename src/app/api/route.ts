import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomUUID as uuid, createHash } from "node:crypto";
import { parseBuffer } from "music-metadata";
import { supported } from "../../lib/languages";
import { translate } from "../../lib/sarvam";
mkdirSync(".data", { recursive: true });
const db = new DatabaseSync(process.env.RADIO_DB || ".data/family.db");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, title TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY,token TEXT UNIQUE,room TEXT REFERENCES rooms(id) ON DELETE CASCADE,name TEXT,city TEXT,joined INTEGER,seen INTEGER,owner INTEGER);
CREATE TABLE IF NOT EXISTS voice_settings(id TEXT PRIMARY KEY REFERENCES clips(id) ON DELETE CASCADE,source TEXT, consent INTEGER);
CREATE TABLE IF NOT EXISTS versions(id TEXT REFERENCES clips(id) ON DELETE CASCADE,target TEXT,audio TEXT,PRIMARY KEY(id,target));
CREATE TABLE IF NOT EXISTS membership_cursor(id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE, after_seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY,room TEXT REFERENCES rooms(id) ON DELETE CASCADE,expires INTEGER);
CREATE TABLE IF NOT EXISTS clips(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE, sender TEXT REFERENCES people(id) ON DELETE CASCADE, room TEXT, k TEXT, audio TEXT,mime TEXT, at INTEGER,en TEXT, UNIQUE(sender,k));`);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const publicDemo = process.env.RADIO_PUBLIC === "1";
if (publicDemo) {
  // Keep room for SQLite's write-ahead log on the 1 GiB volume.
  db.exec(`PRAGMA max_page_count=163840;
    CREATE TABLE IF NOT EXISTS demo_limits(bucket TEXT PRIMARY KEY, hits INTEGER, expires INTEGER);`);
}
function take(bucket: string, limit: number, ttl: number) {
  const now = Date.now();
  return (
    db
      .prepare(
        `INSERT INTO demo_limits VALUES(?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET
      hits=CASE WHEN expires<=? THEN 1 ELSE hits+1 END,
      expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END
    WHERE hits<? OR expires<=?`,
      )
      .run(bucket, now + ttl, now, now, limit, now).changes > 0
  );
}
const json = (o: object, status = 200) =>
  Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
const deny = (error = "Access denied", status = 403) => json({ error }, status);
const clean = (x: unknown) =>
  typeof x === "string" ? x.trim().slice(0, 45) : "";
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length")) > 5500000)
      return deny("Recording too large", 413);
    if (publicDemo) {
      if (req.headers.get("sec-fetch-site") === "cross-site") return deny();
      if (!req.headers.get("content-length"))
        return deny("Request size required", 411);
    }
    const b = await req.json(),
      now = Date.now(),
      act = b.action;
    db.prepare("delete from rooms where expires<=?").run(now);
    db.prepare("delete from invites where expires<=?").run(now);
    const client = publicDemo
      ? hash(req.headers.get("fly-client-ip") || "guest")
      : "";
    const canTranslate = () =>
      !publicDemo ||
      (take("translate:" + client, 24, 3600000) &&
        take("all-translations", 120, 86400000));
    if (publicDemo && (act === "create" || act === "send" || act === "solo")) {
      db.prepare("DELETE FROM demo_limits WHERE expires<=?").run(now);
      if (!take(act + ":" + client, act === "create" ? 16 : 80, 3600000))
        return deny("Demo limit reached. Try again later.", 429);
    }
    if (act === "solo") {
      if (
        !supported(b.language) ||
        !supported(b.target) ||
        b.language === b.target ||
        b.consent !== true ||
        typeof b.audio !== "string" ||
        b.audio.length > 2600000 ||
        !process.env.SARVAM_API_KEY
      )
        return deny();
      const audio = Buffer.from(b.audio, "base64");
      const { format } = await parseBuffer(audio, "audio/wav", {
        duration: true,
      });
      if (
        format.container !== "WAVE" ||
        !format.duration ||
        format.duration > 60.5
      )
        return deny();
      if (!canTranslate()) return deny("Translation limit reached", 429);
      const out = await translate(
        new Blob([audio], { type: "audio/wav" }),
        b.language,
        b.target,
      );
      return json({
        translated: true,
        audio: out.toString("base64"),
        mime: "audio/wav",
      });
    }
    if (act === "create" || act === "join" || act === "preview") {
      const invite = db
        .prepare(
          "select r.* from rooms r join invites i on r.id=i.room where i.code=?",
        )
        .get(hash(clean(b.code)));
      if (act !== "create" && !invite)
        return deny(
          "Invite expired, revoked or already used. Ask for a new link.",
        );
      if (act === "preview") return json({ title: invite!.title });
      const token = uuid(),
        id = uuid(),
        room = String(invite?.id || uuid()),
        owner = act === "create";
      if (!clean(b.name) || !clean(b.city))
        return deny("Enter full name and home");
      if (owner)
        db.prepare("insert into rooms values(?,?,?)").run(
          room,
          clean(b.title) || "My family",
          now + 86400000,
        );
      else if (
        !db.prepare("delete from invites where code=?").run(hash(b.code))
          .changes
      )
        return deny();
      db.prepare("insert into people values(?,?,?,?,?,?,?,?)").run(
        id,
        hash(token),
        room,
        clean(b.name),
        clean(b.city),
        now,
        now,
        +owner,
      );

      // A timestamp alone cannot order a join and broadcast in the same millisecond.
      db.prepare(
        "insert into membership_cursor select ?, coalesce(max(seq),0) from clips where room=?",
      ).run(id, room);
      return json({ token, id, owner });
    }
    const me = db
      .prepare(
        "select p.*,r.title,r.expires,mc.after_seq from people p join rooms r on p.room=r.id left join membership_cursor mc on p.id=mc.id where token=?",
      )
      .get(hash(req.headers.get("authorization") || ""));
    if (!me) return deny("Session ended", 401);
    const { room, id } = me;
    if (act === "sync") {
      db.prepare("update people set seen=? where id=?").run(now, id);
      return json({
        title: me.title,
        expires: me.expires,
        people: db
          .prepare(
            "select id,name,city,seen from people where room=? order by joined",
          )
          .all(room),
        clips: db
          .prepare(
            'select id,seq,sender as "from",at,(select source from voice_settings where voice_settings.id=clips.id) as language from clips where room=? and sender<>? and seq>? and at>=? order by seq',
          )
          .all(
            room,
            id,
            me.after_seq ?? 0,
            me.after_seq === null ? Number(me.joined) + 1 : 0,
          ),
      });
    }
    if (act === "invite" && me.owner) {
      const code = uuid();
      db.prepare("delete from invites where room=?").run(room);
      db.prepare("insert into invites values(?,?,?)").run(
        hash(code),
        room,
        now + 3600000,
      );
      return json({ code });
    }
    if (act === "revoke" && me.owner) {
      db.prepare("delete from invites where room=?").run(room);
      return json({ ok: true });
    }
    if (act === "leave" || (act === "remove" && me.owner && b.id !== id)) {
      if (act === "leave" && me.owner)
        db.prepare("delete from rooms where id=?").run(room);
      else
        db.prepare("delete from people where room=? and id=?").run(
          room,
          act === "leave" ? id : b.id,
        );
      return json({ ok: true });
    }
    if (act === "send") {
      const k = clean(b.key);
      if (
        !k ||
        typeof b.audio !== "string" ||
        b.audio.length > 5000000 ||
        ![
          "audio/webm",
          "audio/mp4",
          "audio/mpeg",
          "audio/wav",
          "audio/ogg",
        ].includes(b.mime)
      )
        return deny("Invalid audio");
      if (db.prepare("select 1 from clips where sender=? and k=?").get(id, k))
        return json({ ok: true });
      const buf = Buffer.from(b.audio, "base64");
      const { format } = await parseBuffer(buf, b.mime, { duration: true });
      if (!format.duration || format.duration > 60.5 || format.duration < 0.25)
        return deny("Cannot verify audio duration", 400);
      if (
        Number(
          db.prepare("select count(*) as n from clips where sender=?").get(id)
            ?.n,
        ) >= 40
      )
        return deny("Guest recording limit reached");
      const clip = uuid();
      const inserted = db
        .prepare(
          "insert or ignore into clips(id,sender,room,k,audio,mime,at) values(?,?,?,?,?,?,?)",
        )
        .run(clip, id, room, k, b.audio, b.mime, Date.now());
      if (inserted.changes)
        db.prepare("insert into voice_settings values(?,?,?)").run(
          clip,
          supported(b.language) ? b.language : "hi-IN",
          +(b.consent === true),
        );
      return json({ ok: true });
    }
    if (act === "media") {
      const m = db
        .prepare(
          "select audio,mime,source,consent from clips left join voice_settings using(id) where room=? and id=? and sender<>? and seq>? and at>=?",
        )
        .get(
          room,
          clean(b.id),
          id,
          me.after_seq ?? 0,
          me.after_seq === null ? Number(me.joined) + 1 : 0,
        );
      if (!m) return deny();
      if (
        supported(b.target) &&
        supported(m.source) &&
        b.target !== m.source &&
        m.consent
      ) {
        const key = clean(b.id);
        const version = db
          .prepare("select audio from versions where id=? and target=?")
          .get(key, b.target);
        if (version)
          return json({
            audio: version.audio,
            mime: "audio/wav",
            translated: true,
          });
        if (process.env.SARVAM_API_KEY && canTranslate()) {
          try {
            const out = await translate(
              new Blob([Buffer.from(String(m.audio), "base64")], {
                type: String(m.mime),
              }),
              m.source,
              b.target,
            );
            if (
              !db
                .prepare(
                  "select 1 from people join rooms on people.room=rooms.id join clips on clips.room=rooms.id where people.id=? and clips.id=? and expires>?",
                )
                .get(id, key, Date.now())
            )
              return deny();
            const audio = out.toString("base64");
            db.prepare("insert or ignore into versions values(?,?,?)").run(
              key,
              b.target,
              audio,
            );
            return json({ audio, mime: "audio/wav", translated: true });
          } catch {
            console.warn("Translation unavailable");
          }
        }
      }
      return json({ audio: m.audio, mime: m.mime, translated: false });
    }
    return deny();
  } catch {
    return deny("Request failed. Check your recording and try again.", 400);
  }
}
