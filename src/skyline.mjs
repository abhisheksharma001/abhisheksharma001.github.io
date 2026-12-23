// Pure functions that turn data.json into SVG. Same file is used by the profile repo's daily job.
const THEMES = {
  day: { flat: "#a9d483", ramp: ["#7fb84f", "#ffc93c", "#f58a2c", "#e23d28"], ink: "#1d2747", brick: ["#e23d28", "#c93220"] },
  night: { flat: "#28406b", ramp: ["#3f6fd1", "#8fe0c0", "#ffc93c", "#ff7a5c"], ink: "#eef1ff", brick: ["#ff7a5c", "#e65f42"] },
};
const shade = (hex, k) => "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");
const n1 = (n) => +n.toFixed(1);

// days: [["2026-01-01", 12], ...] oldest first. Each day is one block; height grows with the square root of its count.
export function skyline(days, theme = "day") {
  const t = THEMES[theme], max = Math.max(1, ...days.map((d) => d[1]));
  const lead = new Date(days[0][0] + "T00:00:00Z").getUTCDay();
  const ax = 14.6, ay = 3.6, bx = 9, by = -6, H = 120; // week step and weekday step on screen
  const items = days.map(([date, n], i) => ({ date, n, w: Math.floor((i + lead) / 7), d: (i + lead) % 7 }));
  const weeks = items.at(-1).w + 1, W = weeks * ax + 7 * bx + 16, top = H + 7 * -by + 8, HT = top + weeks * ay + 14;
  items.sort((a, b) => b.d === a.d ? a.w - b.w : a.d - b.d); // back row first
  const out = items.map(({ date, n, w, d }) => {
    const r = Math.sqrt(n / max), h = n ? 4 + r * (H - 4) : 2;
    const c = n ? t.ramp[Math.min(3, Math.floor(r * 4))] : t.flat;
    const x = 8 + w * ax + (6 - d) * bx, y = top + w * ay + (6 - d) * by, g = 0.88;
    const P = (u, v, z) => `${n1(x + u * ax * g + v * bx * g)} ${n1(y + u * ay * g + v * by * g - z)}`;
    return `<g><title>${date}: ${n}</title>` +
      `<path fill="${shade(c, 0.86)}" d="M${P(0, 0, 0)}L${P(1, 0, 0)}L${P(1, 0, h)}L${P(0, 0, h)}z"/>` +
      `<path fill="${shade(c, 0.66)}" d="M${P(1, 0, 0)}L${P(1, 1, 0)}L${P(1, 1, h)}L${P(1, 0, h)}z"/>` +
      `<path fill="${shade(c, 1.08)}" d="M${P(0, 0, h)}L${P(1, 0, h)}L${P(1, 1, h)}L${P(0, 1, h)}z"/></g>`;
  });
  const total = days.reduce((a, d) => a + d[1], 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(HT)}" role="img" aria-label="${total.toLocaleString("en-US")} GitHub contributions in the last year, one block per day">${out.join("")}</svg>`;
}

export function byRepo(prs) {
  const m = new Map();
  for (const p of prs) m.set(p.repo, [...(m.get(p.repo) ?? []), p]);
  return [...m].sort((a, b) => b[1].length - a[1].length);
}

export function wall(prs, theme = "day") {
  const t = THEMES[theme], rows = byRepo(prs), LX = 250, bw = 26, bh = 14, per = 24;
  let y = 6, s = "";
  for (const [repo, list] of rows) {
    const lines = Math.ceil(list.length / per);
    s += `<text x="${LX - 16}" y="${y + 12}" text-anchor="end" font-size="15" font-weight="600" fill="${t.ink}">${repo.split("/")[1]}</text>`;
    list.forEach((_, i) => {
      const r = Math.floor(i / per), x = LX + (i % per) * bw + (r % 2) * 8;
      s += `<rect x="${x}" y="${y + r * (bh + 2)}" width="${bw - 2}" height="${bh}" fill="${t.brick[(i + r) % 2]}"/>`;
    });
    s += `<text x="${LX + Math.min(per, list.length) * bw + (lines > 1 ? 16 : 6)}" y="${y + 12}" font-size="14" font-weight="700" fill="${t.ink}">${list.length}</text>`;
    y += lines * (bh + 2) + 12;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 930 ${y}" font-family="ui-sans-serif,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif" role="img" aria-label="${prs.length} merged pull requests in ${rows.length} projects">${s}</svg>`;
}
