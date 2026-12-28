// Fungsi Vercel untuk panel admin (/admin).
// Env: ADMIN_PASSWORD (password awal, minimal 8 karakter), FIREBASE_SERVICE_ACCOUNT (sudah dipakai api/notify.js).
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { SHARED_EMAIL } from "../firebase-config.js";
import { createAdminHandler } from "./_admin-core.js";

let handler = null, uid = null;

function init() {
  if (handler) return true;
  try {
    if (!getApps().length) {
      const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      if (sa.private_key) sa.private_key = sa.private_key.replace(/\\n/g, "\n");
      initializeApp({ credential: cert(sa) });
    }
  } catch { return false; }
  handler = createAdminHandler({
    db: getFirestore(),
    getUid: async () => (uid ||= (await getAuth().getUserByEmail(SHARED_EMAIL)).uid),
    env: process.env,
  });
  return true;
}

export default async function admin(req, res) {
  if (!init()) return res.status(501).json({ error: "no-service-account" });
  return handler(req, res);
}
