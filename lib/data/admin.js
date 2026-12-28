// Lapisan data ADMIN: semua lewat /api/admin. Server yang memeriksa sesi di setiap permintaan.
async function call(action, body = {}) {
  let r;
  try {
    r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) });
  } catch { throw Object.assign(new Error("jaringan"), { status: 0, info: {} }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "gagal"), { status: r.status, info: j });
  return j;
}

export const adminData = {
  login: (password) => call("login", { password }),
  logout: () => call("logout"),
  changePassword: (current, next) => call("changePassword", { current, next }),
  list: () => call("list"),
  addEvent: (values) => call("addEvent", { values }),
  updateEvent: (id, values) => call("updateEvent", { id, values }),
  deleteEvent: (id) => call("deleteEvent", { id }),
  addNote: (values) => call("addNote", { values }),
  updateNote: (id, values) => call("updateNote", { id, values }),
  deleteNote: (id) => call("deleteNote", { id }),
  deleteDevice: (id) => call("deleteDevice", { id }),
};
