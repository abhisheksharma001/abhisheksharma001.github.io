import { skyline, byRepo } from "./skyline.mjs";

const $ = (s) => document.querySelector(s), root = document.documentElement;
const isNight = () => root.dataset.theme === "night";
const still = matchMedia("(prefers-reduced-motion: reduce)");
const onTheme = [];

const btn = $("#theme");
const label = () => (btn.textContent = isNight() ? "Day" : "Night");
label();
btn.addEventListener("click", () => {
  root.dataset.theme = isNight() ? "day" : "night";
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  label(); onTheme.forEach((f) => f());
});

// ---------- bricks and skyline ----------
let data;
function draw() {
  $("#pr-n").textContent = data.prs.length;
  $("#total").textContent = data.total.toLocaleString("en-US");
  const note = $("#brick");
  $("#wall").replaceChildren(...byRepo(data.prs).map(([repo, list]) => {
    const row = document.createElement("div"); row.className = "row";
    const a = document.createElement("a"); a.href = `https://github.com/${repo}`; a.textContent = repo.split("/")[1]; a.title = repo;
    const b = document.createElement("div"); b.className = "bricks";
    for (const p of list) {
      const k = document.createElement("a"); k.href = p.url; k.setAttribute("aria-label", `${repo} #${p.n}: ${p.title}`);
      const show = () => (note.textContent = `${repo} #${p.n}: ${p.title}`);
      k.addEventListener("pointerenter", show); k.addEventListener("focus", show); b.append(k);
    }
    row.append(a, b); return row;
  }));
  sky();
}
const sky = () => {
  const el = $("#skyline"); el.innerHTML = skyline(data.days, isNight() ? "night" : "day");
  el.scrollLeft = el.scrollWidth; // on a phone, open on the recent end
};
onTheme.push(() => data && sky());
const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); });
// Fresh numbers come from the profile repo's daily job; the copy in this repo covers for it if that fails.
get("https://raw.githubusercontent.com/abhisheksharma001/abhisheksharma001/main/data.json").catch(() => get("assets/data.json")).then((d) => { data = d; draw(); });

// ---------- island ----------
async function island() {
  const canvas = $("#island"), stage = $(".stage"), tags = $("#tags");
  let s;
  try { s = (await import("./scene.js")).createIsland(canvas); }
  catch (e) { console.warn("3D is not available, showing a picture instead.", e); stage.classList.add("still"); return; }

  const links = new Map(s.marks.map((m) => {
    const a = document.createElement("a"); a.href = `#${m.id}`; a.textContent = m.name;
    a.addEventListener("focus", () => { hot = m.id; kick(); }); a.addEventListener("blur", () => { hot = null; kick(); });
    tags.append(a); return [m.id, a];
  }));
  let hot = null, drag = null, yaw = -0.42, pan = 0, seen = true, raf = 0, t0 = performance.now(), settle = 0, small = false;
  const v = s.view;

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; small = innerWidth <= 860;
    s.size(w, h, Math.min(devicePixelRatio, 2));
    if (small) Object.assign(v, { halfW: Math.max(36, 30 * w / h), ox: 0, oy: 0, y: 1 });
    else Object.assign(v, { halfW: Math.max(56, 40 * w / h), ox: 0.17, oy: -0.1, y: 0 });
    kick();
  }
  function frame(now) {
    raf = 0;
    if (small) v.x += (pan - v.x) * 0.2; else v.yaw += (yaw - v.yaw) * 0.12;
    s.render(still.matches ? 0.9 : (now - t0) / 1000, hot);
    for (const m of s.marks) { const a = links.get(m.id), [x, y] = s.screen(m); a.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; a.classList.toggle("on", m.id === hot); }
    if (seen && !document.hidden && (!still.matches || settle-- > 0)) raf = requestAnimationFrame(frame);
  }
  function kick() { settle = 45; if (!raf) raf = requestAnimationFrame(frame); }

  const at = (e) => { const r = canvas.getBoundingClientRect(); return s.pick(e.clientX - r.left, e.clientY - r.top); };
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, yaw, pan, far: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (drag) {
      const dx = e.clientX - drag.x; drag.far = Math.max(drag.far, Math.abs(dx));
      if (small) pan = Math.max(-20, Math.min(20, drag.pan - dx * 2 * v.halfW / canvas.clientWidth));
      else yaw = Math.max(-1.15, Math.min(0.45, drag.yaw - dx * 0.004));
    } else hot = at(e);
    canvas.classList.toggle("hot", !!hot); kick();
  });
  canvas.addEventListener("pointerup", (e) => {
    const tap = drag && drag.far < 6; drag = null; if (!tap) return;
    const id = at(e); hot = id; kick();
    if (id) location.hash = "", (location.hash = id);
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerleave", () => { if (!drag) { hot = null; kick(); } });
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }).observe(stage);
  document.addEventListener("visibilitychange", () => !document.hidden && kick());
  still.addEventListener("change", kick);
  const theme = () => { s.setNight(isNight()); kick(); };
  onTheme.push(theme); theme(); size();
}
island();
