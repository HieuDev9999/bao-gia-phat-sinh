/* guilloche.js: hoa văn vân lưới (guilloche) như trên giấy bạc, sinh ra từ chính số báo giá.
   Cùng một số luôn ra cùng một hoa văn, khác số thì khác hoa văn. Chỉ là toán, không đụng giao diện. MIT. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Guilloche = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TAU = Math.PI * 2;
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function genes(key) {
    const r = rng(hash(key)), pick = (a, b) => a + Math.floor(r() * (b - a + 1)), f = (a, b) => a + r() * (b - a);
    return { lobes: pick(4, 9), dip: f(0.25, 0.8), swell: f(0.012, 0.045), turn: r() * TAU,
      lace: { n: pick(8, 26), m: pick(2, 4), k: pick(10, 15), c: f(0.86, 0.89), a: f(0.07, 0.12), b: f(0.008, 0.024), spin: r() * TAU },
      weave: { n: pick(16, 34), m: pick(3, 7), k: pick(7, 10), c: f(0.72, 0.76), a: f(0.045, 0.085), b: f(0.008, 0.022), spin: r() * TAU },
      rim: { n: pick(28, 54), m: pick(2, 3), k: 5, c: 0.6, a: f(0.02, 0.036), b: f(0.003, 0.008), spin: r() * TAU },
      wave: { n: pick(2, 3), k: pick(5, 7), a: f(0.62, 0.95), tw: pick(1, 2) } };
  }
  /** Các đường khép kín trong hình tròn đơn vị: [{band, pts:[[x,y],...]}]. Lòng bông hoa để trống cho con số. */
  function rosette(key) {
    const g = genes(key), out = []; let top = 0;
    for (const band of ['rim', 'weave', 'lace']) { const b = g[band], N = Math.max(260, b.n * 13), q = g.lobes, dip = band === 'rim' ? 0 : g.dip, sw = band === 'lace' ? g.swell : 0;
      for (let i = 0; i < b.k; i++) { const ph = (i / b.k) * TAU, pts = [];
        for (let j = 0; j < N; j++) { const t = (j / N) * TAU, lobe = Math.cos(q * t + g.turn), r = b.c + sw * lobe + b.a * (1 - dip * (1 - lobe) / 2) * Math.cos(b.n * t + ph + b.spin) + b.b * Math.cos(b.m * t + ph); top = Math.max(top, r); pts.push([r * Math.cos(t), r * Math.sin(t)]); }
        out.push({ band, pts }); } }
    out.forEach((l) => l.pts.forEach((p) => { p[0] /= top; p[1] /= top; }));
    return out;
  }
  /** Chuỗi path SVG tọa độ tương đối, đơn vị 0,1 để tài liệu gọn. */
  function toPath(pts, cx, cy, rx, ry, close) {
    let px = 0, py = 0, d = '';
    pts.forEach(([x, y], i) => { const X = Math.round((cx + x * rx) * 10), Y = Math.round((cy + y * ry) * 10); if (!i) d = `M${X} ${Y}l`; else d += `${X - px} ${Y - py} `; px = X; py = Y; });
    return d.trim() + (close === false ? '' : 'z');
  }
  /** Bông hoa bầu dục w x h, trả về [{band, d}] trong viewBox 0 0 w*10 h*10. */
  const rosettePaths = (key, w, h) => rosette(key).map((l) => ({ band: l.band, d: toPath(l.pts, w / 2, h / 2, w / 2 - 1, h / 2 - 1) }));

  /** Dải vân chạy dọc một đoạn dài len, dày t, số nhịp nguyên nên ghép liền mạch. */
  function band(key, len, t, period) {
    const w = genes(key).wave, reps = Math.max(1, Math.round(len / (period || t * 2))), out = [], N = reps * 28;
    for (let i = 0; i < w.k; i++) { const ph = (i / w.k) * TAU, pts = [];
      for (let j = 0; j <= N; j++) { const x = j / N, u = x * reps * TAU; pts.push([x * len, t / 2 + (t / 2) * 0.86 * Math.sin(u + ph) * (1 - w.a * 0.45 * (1 + Math.cos(w.tw * u)) / 2)]); }
      out.push(pts); }
    return out;
  }
  /** Khung bao quanh tờ giấy w x h, viền dày b. Trả về các đường thẳng và cong để vẽ lên canvas. */
  function frame(key, w, h, b) {
    const L = [], g = b * 0.1, t = b - g * 2, put = (len, map) => band(key, len, t, t * 2).forEach((p) => L.push(p.map(map)));
    put(w - 2 * b, ([x, y]) => [b + x, g + y]); put(w - 2 * b, ([x, y]) => [b + x, h - g - y]); put(h - 2 * b, ([x, y]) => [g + y, b + x]); put(h - 2 * b, ([x, y]) => [w - g - y, b + x]);
    for (const [x, y] of [[0, 0], [w - b, 0], [0, h - b], [w - b, h - b]]) corner(key, x, y, b, g).forEach((p) => L.push(p));
    for (const k of [g / 2, b - g / 2]) L.push([[k, k], [w - k, k], [w - k, h - k], [k, h - k], [k, k]]);
    return L;
  }
  function corner(key, x, y, b, g) {
    const n = genes(key).lace.n % 5 + 6, out = [], c = b / 2, R = c - g;
    for (let i = 0; i < 6; i++) { const ph = (i / 6) * TAU, p = []; for (let j = 0; j <= 120; j++) { const t = (j / 120) * TAU, r = R * (0.62 + 0.34 * Math.cos(n * t + ph)); p.push([x + c + r * Math.cos(t), y + c + r * Math.sin(t)]); } out.push(p); }
    for (const k of [g / 2, b - g / 2]) out.push([[x + k, y + k], [x + b - k, y + k], [x + b - k, y + b - k], [x + k, y + b - k], [x + k, y + k]]);
    return out;
  }
  const uri = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%2C/g, ',');
  /** Ảnh SVG 3x3 ô cho CSS border-image: góc 60, cạnh 120 lặp lại. */
  function frameTile(key, color) {
    const S = 240, d = frame(key, S, S, 60).map((p) => toPath(p, 0, 0, 1, 1, false)).join('');
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S * 10} ${S * 10}"><path fill="none" stroke="${color}" stroke-width="11" d="${d}"/></svg>`);
  }
  /** Nền sóng rất nhạt dưới cả tờ giấy, ghép kín bốn phía. */
  function ground(key, color) {
    const w = 240, h = 240, rows = 30, a = 5 + genes(key).wave.k, L = [];
    for (let i = -2; i < rows + 2; i++) { const p = []; for (let j = 0; j <= 48; j++) { const x = (j / 48) * w, u = (j / 48) * TAU; p.push([x, (i / rows) * h + a * Math.sin(u + (i / rows) * TAU * 2) + 3 * Math.sin(2 * u - (i / rows) * TAU)]); } L.push(toPath(p, 0, 0, 1, 1, false)); }
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w * 10} ${h * 10}"><path fill="none" stroke="${color}" stroke-width="6" d="${L.join('')}"/></svg>`);
  }
  return { hash, genes, rosette, rosettePaths, toPath, band, frame, frameTile, ground };
});
