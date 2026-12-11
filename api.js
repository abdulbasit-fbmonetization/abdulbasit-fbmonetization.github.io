/* Replay Room – website aur Google Apps Script ke darmiyan rabta.
   API_URL khali ho to yeh demo data par chalta hai (sirf isi browser mein). */
window.RR = (function () {
  const C = window.CONFIG || {};
  const demo = !C.API_URL;
  const H = 3600e3;

  async function call(payload) {
    if (demo) return mock(JSON.parse(JSON.stringify(payload)));
    let r;
    try {
      r = await fetch(C.API_URL, { method: "POST", body: JSON.stringify(payload), headers: { "Content-Type": "text/plain;charset=utf-8" } });
    } catch (e) { throw new Error("Internet ya server se rabta nahi ho saka. Dobara koshish karein."); }
    const j = await r.json().catch(() => ({ ok: false, error: "Server ka jawab samajh nahi aaya." }));
    if (!j.ok) throw new Error(j.error || "Kuch ghalat ho gaya.");
    return j;
  }

  /* ---------------- Demo mode ---------------- */
  function load() {
    try { const s = JSON.parse(localStorage.getItem("rr_demo") || "null"); if (s) return s; } catch (e) {}
    const now = Date.now();
    return {
      students: [{ code: "DEMO01", name: "Ali Raza", phone: "0300-1234567", active: true },
                 { code: "DEMO02", name: "Sana Malik", phone: "0321-7654321", active: true }],
      classes: [
        { id: "c1", title: "Page setup aur niche selection", week: "Week 1", date: "Class 3", source: "demo-1", start: now - 6 * H, end: now + 42 * H },
        { id: "c2", title: "Monetization eligibility ki sharait", week: "Week 1", date: "Class 2", source: "demo-2", start: now - 30 * H, end: now + 18 * H },
        { id: "c3", title: "Reels ka algorithm kaise kaam karta hai", week: "Week 2", date: "Class 5", source: "demo-3", start: now - 44 * H, end: now + 4 * H },
        { id: "c4", title: "Facebook page ki basic theory", week: "Week 1", date: "Class 1", source: "demo-4", start: now - 80 * H, end: now - 32 * H },
        { id: "c5", title: "Content calendar banana", week: "Week 2", date: "Class 6", source: "demo-5", start: now + 20 * H, end: now + 68 * H }
      ],
      files: [{ id: "demo-6", name: "Class-7 Copyright aur original content.mp4", size: 1.3e9, created: now - 2 * H },
              { id: "demo-1", name: "Class-3 Page setup.mp4", size: 1.1e9, created: now - 7 * H }],
      views: [{ time: now - 3 * H, code: "DEMO02", name: "Sana Malik", classId: "c1", title: "Page setup aur niche selection" }]
    };
  }
  function save(s) { try { localStorage.setItem("rr_demo", JSON.stringify(s)); } catch (e) {} }
  const state = (c, now) => isNaN(c.start) || isNaN(c.end) ? "closed" : now < c.start ? "scheduled" : now < c.end ? "live" : "closed";
  function stu(s, code) {
    const x = s.students.find(v => v.code === String(code || "").trim().toUpperCase());
    if (!x) throw new Error("Code ghalat hai. (Demo code: DEMO01)");
    if (!x.active) throw new Error("Aap ka access band hai. Mentor se rabta karein.");
    return x;
  }
  async function mock(b) {
    await new Promise(r => setTimeout(r, 250));
    const s = load(), now = Date.now();
    if (b.action === "login") { const x = stu(s, b.code); return { ok: true, name: x.name, phone: x.phone }; }
    if (b.action === "list") {
      stu(s, b.code);
      return { ok: true, now, classes: s.classes.map(c => ({ ...c, state: state(c, now) })).filter(c => c.state !== "closed")
        .map(c => ({ id: c.id, title: c.title, week: c.week, date: c.date, start: c.start, end: c.end, state: c.state, embed: c.state === "live" ? { kind: "demo" } : null })) };
    }
    if (b.action === "view") {
      const x = stu(s, b.code), c = s.classes.find(v => v.id === b.id);
      if (c) s.views.unshift({ time: now, code: x.code, name: x.name, classId: c.id, title: c.title });
      save(s); return { ok: true };
    }
    if (b.action === "admin") {
      if (!b.pass) throw new Error("Password likhein. (Demo mein koi bhi password chalega)");
      const d = b.data || {}, find = id => { const c = s.classes.find(v => v.id === id); if (!c) throw new Error("Class nahi mili."); return c; };
      if (b.op === "saveClass") {
        const c = d.id ? find(d.id) : { id: "c" + now };
        Object.assign(c, { title: d.title || "Class recording", week: d.week || "", date: d.date || "", source: d.source });
        if (d.start || d.end) { c.start = Number(d.start) || now; c.end = Number(d.end); }
        if (!d.id) s.classes.unshift(c);
      }
      if (b.op === "open") { const c = find(d.id); c.start = Number(d.start) || now; c.end = Number(d.end); }
      if (b.op === "close") { const c = find(d.id); c.end = now; if (!(c.start <= now)) c.start = now; }
      if (b.op === "removeClass") s.classes = s.classes.filter(c => c.id !== d.id);
      if (b.op === "saveStudent") {
        let x = s.students.find(v => v.code === d.code);
        if (!x) { x = { code: Math.random().toString(36).slice(2, 8).toUpperCase(), active: true }; s.students.push(x); }
        if (d.name !== undefined) x.name = d.name;
        if (d.phone !== undefined) x.phone = d.phone;
        if (d.active !== undefined) x.active = !!d.active;
      }
      if (b.op === "removeStudent") s.students = s.students.filter(v => v.code !== d.code);
      save(s);
      return { ok: true, now, classes: s.classes.map(c => ({ ...c, state: state(c, now) })), students: s.students, views: s.views.slice(0, 300), files: s.files, folderUrl: "#" };
    }
    throw new Error("Unknown action");
  }

  /* ---------------- Shared helpers ---------------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  function left(ms) {
    if (ms <= 0) return "Khatam";
    const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / H), m = Math.floor(ms % H / 60e3);
    return d ? `${d} din ${h}g` : h ? `${h}g ${m}m` : `${m} minute`;
  }
  const when = t => new Date(t).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  function brand() {
    document.querySelectorAll("[data-brand]").forEach(e => e.textContent = C.PORTAL_NAME || "Replay Room");
    document.querySelectorAll("[data-sub]").forEach(e => e.textContent = C.SUBTITLE || "");
  }
  return { call, demo, esc, left, when, brand, H };
})();
