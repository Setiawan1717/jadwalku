// Pengingat kegiatan (Vercel function).
// 1) Dipanggil cron (cron-job.org) tiap ~5 menit: kirim notifikasi untuk kegiatan yang sebentar lagi mulai.
// 2) Dipanggil tombol "Tes notifikasi" di web (POST dengan token login): kirim satu notifikasi uji.
// Env Vercel: FIREBASE_SERVICE_ACCOUNT (isi file JSON service account), CRON_SECRET (kata acak buatanmu),
// opsional APP_URL (alamat web, bawaan: alamat Vercel ini).

import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getAuth } from "firebase-admin/auth";

export const OFFSETS = [60, 30, 10]; // menit sebelum kegiatan
const WIB = 7 * 3600 * 1000;
const BAD_TOKEN = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"];

const pad = (n) => String(n).padStart(2, "0");

export function wibDate(ms) {
  const d = new Date(ms + WIB);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function eventMs(date, time) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || "");
  const t = /^(\d{2}):(\d{2})$/.exec(time || "");
  if (!m || !t) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]) - WIB;
}

// Mengembalikan offset (menit) yang harus dikirim sekarang, atau null.
export function dueOffset(remainingMin, sent = {}) {
  if (!(remainingMin > 0)) return null;
  const hit = OFFSETS.filter((o) => remainingMin <= o);
  if (!hit.length) return null;
  const smallest = Math.min(...hit);
  return sent[smallest] ? null : smallest;
}

export function remainingText(min) {
  if (min >= 50) return "1 jam lagi";
  return `${Math.max(1, Math.round(min))} menit lagi`;
}

function initAdmin() {
  if (getApps().length) return true;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return false;
  try {
    const sa = JSON.parse(raw);
    if (sa.private_key) sa.private_key = sa.private_key.replace(/\\n/g, "\n");
    initializeApp({ credential: cert(sa) });
    return true;
  } catch {
    return false;
  }
}

async function push(msg, userRef, tokenDocs, payload) {
  if (!tokenDocs.length) return 0;
  const tokens = tokenDocs.map((d) => d.id);
  const r = await msg.sendEachForMulticast({
    tokens,
    notification: { title: payload.title, body: payload.body },
    webpush: {
      headers: { Urgency: "high", TTL: "900" },
      fcmOptions: { link: payload.link },
      notification: { tag: payload.tag },
    },
  });
  await Promise.all(
    r.responses.map((x, i) =>
      !x.success && BAD_TOKEN.includes(x.error?.code) ? userRef.collection("tokens").doc(tokens[i]).delete() : null
    )
  );
  return r.successCount;
}

export async function runReminders(db, msg, appUrl, now = Date.now()) {
  const dates = [wibDate(now), wibDate(now + 24 * 3600 * 1000)];
  const users = await db.collection("users").listDocuments();
  let checked = 0, sent = 0;
  for (const userRef of users) {
    const tokenSnap = await userRef.collection("tokens").get();
    if (tokenSnap.empty) continue;
    const evSnap = await userRef.collection("events").where("date", "in", dates).get();
    for (const doc of evSnap.docs) {
      const e = doc.data();
      if (e.done || !e.time) continue;
      checked++;
      const ms = eventMs(e.date, e.time);
      if (ms == null) continue;
      const remaining = (ms - now) / 60000;
      const off = dueOffset(remaining, e.notif || {});
      if (off == null) continue;
      const mark = {};
      for (const o of OFFSETS) if (o >= off) mark[o] = true;
      await doc.ref.update({ notif: { ...(e.notif || {}), ...mark } });
      const owner = e.owner === "Jara" ? "Jara" : "Adit";
      const where = e.location ? ` di ${e.location}` : "";
      sent += await push(msg, userRef, tokenSnap.docs, {
        title: `${remainingText(remaining)}: ${e.title}`,
        body: `${e.time}${where} (${owner})`,
        link: appUrl,
        tag: doc.id,
      });
    }
  }
  return { checked, sent };
}

export default async function handler(req, res) {
  if (!initAdmin()) return res.status(501).json({ error: "no-service-account" });
  const db = getFirestore();
  const msg = getMessaging();
  const authz = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const secret = process.env.CRON_SECRET;
  const appUrl = process.env.APP_URL || `https://${req.headers.host}/`;

  const isCron = secret && (authz === secret || req.query?.key === secret);
  if (isCron) {
    try {
      return res.status(200).json(await runReminders(db, msg, appUrl));
    } catch (err) {
      return res.status(500).json({ error: "run", detail: String(err?.message || err).slice(0, 200) });
    }
  }

  if (req.method === "POST" && authz) {
    let uid;
    try { uid = (await getAuth().verifyIdToken(authz)).uid; } catch { return res.status(401).json({ error: "auth" }); }
    const userRef = db.collection("users").doc(uid);
    const tokenSnap = await userRef.collection("tokens").get();
    const n = await push(msg, userRef, tokenSnap.docs, {
      title: "Tes pengingat Orbit",
      body: "Kalau ini muncul, pengingat sudah aktif.",
      link: appUrl,
      tag: "tes",
    });
    return res.status(200).json({ sent: n });
  }

  return res.status(401).json({ error: "auth" });
}
