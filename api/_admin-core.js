// Logika panel admin di sisi server. Dipisah dari api/admin.js agar bisa diuji tanpa Firebase asli.
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const CATS = ["Kuliah", "BEM", "Kerja web", "Pribadi"];
const NAMES = ["Adit", "Jara"];
const COOKIE = "orbit_admin";
const SESSION_S = 8 * 3600;
export const MAX_TRIES = 5;
export const BLOCK_MS = 15 * 60 * 1000;
export const GLOBAL_TRIES = 30; // gabungan semua alamat IP, per 15 menit
export const MIN_PASSWORD = 8;

const sha = (s) => createHash("sha256").update(String(s)).digest();
const sameText = (a, b) => timingSafeEqual(sha(a), sha(b));

export async function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return `scrypt$${salt}$${(await scryptAsync(password, salt, 64)).toString("hex")}`;
}

class HttpError extends Error {
  constructor(status, code, extra = {}) { super(code); this.status = status; this.body = { error: code, ...extra }; }
}

const str = (v, max) => String(v ?? "").trim().slice(0, max);
const docId = (id) => { const s = String(id ?? ""); if (!s || s.includes("/") || s.length > 200) throw new HttpError(400, "id"); return s; };

function eventFields(v) {
  const out = {
    title: str(v?.title, 120), date: str(v?.date, 10), time: str(v?.time, 5), location: str(v?.location, 120),
    category: CATS.includes(v?.category) ? v.category : "Pribadi", deadline: v?.deadline === true,
    owner: NAMES.includes(v?.owner) ? v.owner : NAMES[0],
  };
  if (!out.title || !/^\d{4}-\d{2}-\d{2}$/.test(out.date) || !/^(\d{2}:\d{2})?$/.test(out.time)) throw new HttpError(400, "isi");
  return out;
}
function noteFields(v) {
  const out = {
    title: str(v?.title, 120), date: str(v?.date, 10), text: str(v?.text, 8000),
    category: CATS.includes(v?.category) ? v.category : "Pribadi",
    owner: NAMES.includes(v?.owner) ? v.owner : NAMES[0],
  };
  if (!out.title || !out.text || !/^\d{4}-\d{2}-\d{2}$/.test(out.date)) throw new HttpError(400, "isi");
  return out;
}

// db: Firestore (admin SDK), getUid: () => uid akun bersama.
export function createAdminHandler({ db, getUid, env, now = () => Date.now() }) {
  const config = () => db.collection("adminConfig");
  const authRef = () => config().doc("auth");

  const clientIp = (req) => String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "x").split(",")[0].trim();
  const limitRefs = (req) => [
    { ref: config().doc("limit-" + sha(clientIp(req)).toString("hex").slice(0, 32)), max: MAX_TRIES },
    { ref: config().doc("limit-semua"), max: GLOBAL_TRIES },
  ];

  // Percobaan dicatat SEBELUM password dicek, supaya permintaan serentak tidak lolos dari batas.
  async function takeAttempt(req) {
    const limits = limitRefs(req);
    return db.runTransaction(async (tx) => {
      const t = now();
      const snaps = [];
      for (const l of limits) snaps.push(await tx.get(l.ref));
      const states = snaps.map((s) => { const d = s.exists ? s.data() : null; return d && d.resetAt > t ? d : { count: 0, resetAt: t + BLOCK_MS }; });
      const full = states.findIndex((s, i) => s.count >= limits[i].max);
      if (full >= 0) throw new HttpError(429, "diblokir", { minutes: Math.ceil((states[full].resetAt - t) / 60000) });
      states.forEach((s, i) => {
        const count = s.count + 1;
        // blokir dihitung 15 menit sejak percobaan salah terakhir yang mencapai batas
        tx.set(limits[i].ref, { count, resetAt: count >= limits[i].max ? t + BLOCK_MS : s.resetAt });
      });
      return limits[0].max - states[0].count - 1;
    });
  }
  async function clearAttempts(req) {
    const [mine, all] = limitRefs(req);
    await mine.ref.delete();
    await db.runTransaction(async (tx) => {
      const s = await tx.get(all.ref);
      if (s.exists && s.data().count > 0) tx.set(all.ref, { ...s.data(), count: s.data().count - 1 });
    });
  }

  async function readAuth() {
    const snap = await authRef().get();
    const d = snap.exists ? snap.data() : {};
    return { hash: d.hash || null, sessionKey: d.sessionKey || null };
  }

  async function checkPassword(req, password) {
    const { hash } = await readAuth();
    const initial = String(env.ADMIN_PASSWORD || "");
    if (!hash && initial.length < MIN_PASSWORD) throw new HttpError(501, "belum-disetel");
    const left = await takeAttempt(req);
    const given = String(password ?? "").slice(0, 200);
    let ok;
    if (hash) {
      const [, salt] = hash.split("$");
      ok = sameText(await hashPassword(given, salt), hash);
    } else ok = sameText(given, initial);
    if (!ok) {
      if (left <= 0) throw new HttpError(429, "diblokir", { minutes: BLOCK_MS / 60000 });
      throw new HttpError(401, "salah", { left });
    }
    await clearAttempts(req);
  }

  // Sidik password ikut ditandatangani: ganti/reset password otomatis mengakhiri sesi lama.
  const sign = (exp, auth) => createHmac("sha256", auth.sessionKey).update(`${exp}|${auth.hash || sha(env.ADMIN_PASSWORD || "").toString("hex")}`).digest("hex");
  const cookie = (value, maxAge) => `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${maxAge}`;

  async function startSession(res) {
    let auth = await readAuth();
    if (!auth.sessionKey) {
      await authRef().set({ sessionKey: randomBytes(32).toString("hex") }, { merge: true });
      auth = await readAuth();
    }
    const exp = Math.floor(now() / 1000) + SESSION_S;
    res.setHeader("Set-Cookie", cookie(`${exp}.${sign(exp, auth)}`, SESSION_S));
  }
  async function requireSession(req) {
    const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]{64})`).exec(req.headers.cookie || "");
    if (!m || +m[1] * 1000 < now()) throw new HttpError(401, "login");
    const auth = await readAuth();
    if (!auth.sessionKey || !sameText(sign(m[1], auth), m[2])) throw new HttpError(401, "login");
  }

  const userCol = async (name) => db.collection("users").doc(await getUid()).collection(name);
  const rows = async (name) => (await (await userCol(name)).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  // id dokumen HP adalah token notifikasinya, jadi yang dikirim ke browser hanya sidiknya.
  const publicId = (token) => sha(token).toString("hex").slice(0, 24);

  const actions = {
    async list() {
      const [events, notes, tokens] = await Promise.all([rows("events"), rows("notes"), rows("tokens")]);
      return { events, notes, devices: tokens.map((t) => ({ id: publicId(t.id), profile: t.profile || "", ua: t.ua || "", updatedAt: t.updatedAt || 0 })) };
    },
    async addEvent({ values }) { await (await userCol("events")).add({ ...eventFields(values), done: false, createdAt: now() }); },
    async updateEvent({ id, values }) {
      const patch = typeof values?.done === "boolean" && !("title" in values) ? { done: values.done } : { ...eventFields(values), notif: {} };
      await (await userCol("events")).doc(docId(id)).update(patch);
    },
    async deleteEvent({ id }) { await (await userCol("events")).doc(docId(id)).delete(); },
    async addNote({ values }) { await (await userCol("notes")).add({ ...noteFields(values), createdAt: now() }); },
    async updateNote({ id, values }) { await (await userCol("notes")).doc(docId(id)).update(noteFields(values)); },
    async deleteNote({ id }) { await (await userCol("notes")).doc(docId(id)).delete(); },
    async deleteDevice({ id }) {
      const col = await userCol("tokens");
      const hit = (await col.get()).docs.find((d) => publicId(d.id) === id);
      if (hit) await col.doc(hit.id).delete();
    },
  };

  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    try {
      if (req.method !== "POST") throw new HttpError(405, "method");
      if (!String(req.headers["content-type"] || "").startsWith("application/json")) throw new HttpError(415, "json");
      let body = req.body;
      if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
      const action = String(body?.action || "");

      if (action === "login") {
        await checkPassword(req, body.password);
        await startSession(res);
        return res.status(200).json({ ok: true });
      }
      if (action === "logout") {
        res.setHeader("Set-Cookie", cookie("", 0));
        return res.status(200).json({ ok: true });
      }

      await requireSession(req);
      if (action === "changePassword") {
        const next = String(body.next ?? "");
        if (next.length < MIN_PASSWORD || next.length > 200) throw new HttpError(400, "pendek");
        await checkPassword(req, body.current);
        await authRef().set({ hash: await hashPassword(next), sessionKey: randomBytes(32).toString("hex") });
        await startSession(res);
        return res.status(200).json({ ok: true });
      }
      if (!Object.hasOwn(actions, action)) throw new HttpError(400, "aksi");
      return res.status(200).json((await actions[action](body)) || { ok: true });
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json(err.body);
      console.error("admin:", err?.message || err);
      return res.status(500).json({ error: "server" });
    }
  };
}
