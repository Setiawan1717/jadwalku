// Fungsi Vercel: membaca kalimat kegiatan dengan Gemini (opsional).
// Env yang dibutuhkan di Vercel: GEMINI_API_KEY, FIREBASE_API_KEY (apiKey web Firebase).
// Opsional: GEMINI_MODEL (bawaan gemini-2.5-flash).

export const config = { maxDuration: 30 };

const CATS = ["Kuliah", "BEM", "Kerja web", "Pribadi"];

async function verifyUser(idToken) {
  const key = process.env.FIREBASE_API_KEY;
  if (!key || !idToken) return false;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  return r.ok;
}

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (arr.length >= 12) { hits.set(ip, arr); return true; }
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 500) for (const [k, v] of hits) if (!v.some((t) => now - t < 3600e3)) hits.delete(k);
  return false;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const demo = body?.demo === true;

  const apiKey = (demo && process.env.GEMINI_API_KEY_DEMO) || process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(501).json({ error: "no-key" });

  if (demo) {
    const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "x").split(",")[0].trim();
    if (limited(ip)) return res.status(429).json({ error: "limit" });
  } else {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!process.env.FIREBASE_API_KEY) return res.status(501).json({ error: "no-firebase-key" });
    if (!(await verifyUser(token))) return res.status(401).json({ error: "auth" });
  }

  const text = String(body?.text || "").slice(0, demo ? 150 : 300);
  const today = String(body?.today || "").slice(0, 10);
  if (!text) return res.status(400).json({ error: "empty" });

  const prompt = `Ubah kalimat kegiatan berbahasa Indonesia ini menjadi JSON.
Hari ini: ${today} (format YYYY-MM-DD). Zona waktu Asia/Jakarta.
Kalimat: """${text}"""
Balas HANYA JSON dengan kunci: title (string singkat), date (YYYY-MM-DD), time (HH:MM 24 jam atau string kosong), location (string atau kosong), category (salah satu dari ${CATS.join(", ")}), deadline (boolean, true jika itu batas waktu pengumpulan/penyelesaian).
Jika tanggal tidak disebut, pakai hari ini. Jangan mengarang jam atau lokasi yang tidak ada di kalimat.`;

  try {
    const models = [...new Set([process.env.GEMINI_MODEL, "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash-lite"].filter(Boolean))];
    let r = null, model = "", last = null;
    for (const m of models) {
      model = m;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0 },
          }),
          signal: AbortSignal.timeout(6000),
        });
      } catch (e) { last = { status: 0, model: m, detail: "timeout" }; r = null; continue; }
      if (r.ok) break;
      let detail = "";
      try { detail = String((await r.json())?.error?.message || "").slice(0, 120); } catch { /* abaikan */ }
      last = { status: r.status, model: m, detail };
      r = null;
      if (![404, 429, 500, 503, 504].includes(last.status)) break;
    }
    if (!r) return res.status(502).json({ error: "upstream", ...last });
    const data = await r.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const raw = parts.filter((x) => !x.thought && typeof x.text === "string").map((x) => x.text).join("\n")
      || parts.map((x) => x.text || "").join("\n");
    let j = {};
    try {
      const m = raw.replace(/```(?:json)?/gi, "").match(/\{[\s\S]*\}/);
      j = JSON.parse(m ? m[0] : "{}");
    } catch { j = {}; }
    if (Array.isArray(j)) j = j[0] || {};
    const ok = {
      title: String(j.title || "").slice(0, 120),
      date: /^\d{4}-\d{2}-\d{2}$/.test(j.date) ? j.date : today,
      time: /^\d{2}:\d{2}$/.test(j.time) ? j.time : "",
      location: String(j.location || "").slice(0, 120),
      category: CATS.includes(j.category) ? j.category : "Pribadi",
      deadline: j.deadline === true,
    };
    if (!ok.title) return res.status(502).json({ error: "bad", model, detail: (raw || JSON.stringify(data)).replace(/\s+/g, " ").slice(0, 140) });
    return res.status(200).json(ok);
  } catch (e) {
    return res.status(502).json({ error: "fail", detail: String(e?.message || e).slice(0, 160) });
  }
}
