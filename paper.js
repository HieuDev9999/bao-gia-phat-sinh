/* paper.js: vẽ báo giá, phiếu phát sinh và phiếu thanh toán thành ảnh PNG để gửi qua tin nhắn. Vẽ trên canvas, không gọi mạng. MIT. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./core.js'), require('./guilloche.js'), require('./lib/vietqr.js')); else root.Paper = make(root.BaoGiaCore, root.Guilloche, root.VietQR);
})(typeof self !== 'undefined' ? self : this, function (C, G, Q) {
  'use strict';
  const K = { paper: '#e6f1e6', light: '#f3f9f1', ink: '#0e4633', soft: '#3b6353', teal: '#1f7a78', red: '#a81f1b', strip: '#d3e6d6', desk: '#35493f' };
  const SERIF = 'Literata, Georgia, serif', SANS = '"Be Vietnam Pro", system-ui, sans-serif';
  const font = (size, weight, fam, it) => `${it ? 'italic ' : ''}${weight || 400} ${size}px ${fam || SANS}`;

  function wrap(ctx, text, max) {
    const out = [];
    String(text).split('\n').forEach((para) => {
      let cur = '';
      para.split(/\s+/).filter(Boolean).forEach((w) => {
        const t = cur ? cur + ' ' + w : w;
        if (ctx.measureText(t).width <= max) { cur = t; return; }
        if (cur) out.push(cur); cur = w;
        while (ctx.measureText(cur).width > max && cur.length > 1) { let n = cur.length - 1; while (n > 1 && ctx.measureText(cur.slice(0, n)).width > max) n--; out.push(cur.slice(0, n)); cur = cur.slice(n); }
      });
      out.push(cur);
    });
    return out;
  }
  /** Viết chữ có xuống dòng, trả về y sau dòng cuối. */
  function text(ctx, s, x, y, o) {
    ctx.font = font(o.size, o.weight, o.fam, o.it); ctx.fillStyle = o.color || K.ink; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
    const lh = o.lh || Math.round(o.size * 1.42), lines = o.max ? wrap(ctx, s, o.max) : [String(s)];
    lines.forEach((l, i) => ctx.fillText(l, x, y + o.size + i * lh)); return y + lines.length * lh;
  }
  function fit(ctx, s, max, size, weight, fam) { ctx.font = font(size, weight, fam); while (ctx.measureText(s).width > max && size > 12) { size--; ctx.font = font(size, weight, fam); } return size; }
  function poly(ctx, pts, map, close) { ctx.beginPath(); pts.forEach((p, i) => { const q = map ? map(p) : p; if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); if (close) ctx.closePath(); ctx.stroke(); }
  function rosette(ctx, key, cx, cy, w, h, lw) { ctx.lineWidth = lw || 0.8; ctx.lineJoin = 'round'; G.rosette(key).forEach((l) => { ctx.strokeStyle = l.band === 'weave' ? K.teal : K.ink; poly(ctx, l.pts, ([x, y]) => [cx + x * w / 2, cy + y * h / 2], true); }); }
  function base(ctx, key, w, h, b) {
    ctx.fillStyle = K.paper; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(31,122,120,.17)'; ctx.lineWidth = 0.9;
    const a = 12 + G.genes(key).wave.k; for (let y = -30; y < h + 30; y += 16) { ctx.beginPath(); for (let x = 0; x <= w; x += 12) { const yy = y + a * Math.sin(x / 95 + y / 60) + 5 * Math.sin(x / 47 - y / 110); if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); } ctx.stroke(); }
    ctx.strokeStyle = K.ink; ctx.lineWidth = 1; ctx.save(); ctx.translate(12, 12); G.frame(key, w - 24, h - 24, b).forEach((p) => poly(ctx, p)); ctx.restore();
  }
  /** Nét kẻ kiểu khắc: dày ở giữa, nhọn hai đầu. */
  function rule(ctx, x, y, w) { ctx.fillStyle = K.ink; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - 2.6); ctx.lineTo(x + w, y); ctx.lineTo(x + w / 2, y + 2.6); ctx.closePath(); ctx.fill(); hair(ctx, x + w * 0.12, y + 8, w * 0.76); }
  function hair(ctx, x, y, w, c) { ctx.strokeStyle = c || 'rgba(14,70,51,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); }
  function disc(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function qr(ctx, d, p, x, y, size) {
    Q.draw(ctx, Q.payload({ bin: p.bin, account: p.account, amount: d.left, memo: d.memo }), x, y, size, { dark: '#0b2e22' });
    if (C.isFakeAccount(p.account)) { ctx.save(); ctx.translate(x + size / 2, y + size / 2); ctx.rotate(-0.32); ctx.fillStyle = K.light; ctx.fillRect(-size * 0.36, -size * 0.15, size * 0.72, size * 0.3); ctx.strokeStyle = K.red; ctx.lineWidth = 4; ctx.strokeRect(-size * 0.36, -size * 0.15, size * 0.72, size * 0.3); ctx.fillStyle = K.red; ctx.font = font(size * 0.19, 700, SERIF); ctx.textAlign = 'center'; ctx.fillText('MẪU', 0, size * 0.082); ctx.restore(); }
  }
  const canPay = (p) => !!(p.bin && p.account), bankName = (bin) => (Q.BANKS.find((b) => b[0] === bin) || [])[1] || '';
  const NOTE = 'Đây là báo giá và đề nghị thanh toán, không phải hóa đơn điện tử.';

  /** Vẽ báo giá. h = null: chỉ đo và trả về chiều cao cần có. */
  function quote(ctx, job, prof, h) {
    const W = 1240, b = 46, X = 104, R = W - X, IW = R - X, t = C.totals(job), draw = h != null, agreed = job.status === 'chot', opt = { nam: prof.nam }; if (draw) base(ctx, job.number, W, h, b);
    let y = 92;
    const y0 = y; y = text(ctx, prof.name || 'Bên báo giá', X, y, { size: 32, weight: 600, fam: SERIF, max: 640, lh: 42 }); if (prof.contact) y = text(ctx, prof.contact, X, y, { size: 21, color: K.soft, max: 640 });
    let yr = text(ctx, 'Số ' + job.number, R, y0 - 2, { size: fit(ctx, 'Số ' + job.number, 360, 36, 700, SERIF), weight: 700, fam: SERIF, color: K.red, align: 'right', lh: 46 }); yr = text(ctx, 'Ngày lập ' + C.showDate(job.date), R, yr, { size: 20, color: K.soft, align: 'right' }); if (job.until) yr = text(ctx, 'Có giá trị đến ' + C.showDate(job.until), R, yr, { size: 20, color: K.soft, align: 'right' });
    y = Math.max(y, yr) + 24; rule(ctx, X, y, IW); y += 44;
    const cy = y + 158, rw = 500; rosette(ctx, job.number, R - rw / 2, cy, rw, 312, 0.85);
    text(ctx, t.extras ? 'Tổng hiện tại' : 'Tổng cộng', R - rw / 2, cy - 56, { size: 21, color: K.soft, align: 'center' }); const ts = fit(ctx, C.vnd(t.total), rw * 0.5, 46, 700, SERIF); text(ctx, C.vnd(t.total), R - rw / 2, cy - ts / 2 - 2, { size: ts, weight: 700, fam: SERIF, align: 'center' });
    let yl = text(ctx, 'BÁO GIÁ', X - 3, y - 2, { size: 78, weight: 700, fam: SERIF, lh: 104 }); yl = text(ctx, job.project || 'Dự án chưa đặt tên', X, yl, { size: 32, weight: 500, fam: SERIF, max: 490, lh: 42 }) + 16;
    yl = text(ctx, 'Khách hàng', X, yl, { size: 20, color: K.soft }); yl = text(ctx, [job.client, job.contact].filter((s) => s.trim()).join(', ') || 'Chưa ghi tên khách', X, yl, { size: 24, weight: 600, max: 490, lh: 34 });
    y = Math.max(yl, cy + 158) + 34;
    // Dải vòng sửa
    const used = C.includedLog(job).length, n = Math.max(job.rounds, used), per = 11, rows = Math.max(1, Math.ceil(n / per)), sh = 92 + rows * 66; ctx.fillStyle = K.strip; ctx.fillRect(12, y, W - 24, sh);
    for (let x = 24; x < W - 12; x += 18) { disc(ctx, x, y, 4, K.paper); disc(ctx, x, y + sh, 4, K.paper); }
    text(ctx, n ? `Giá đã gồm ${job.rounds} vòng sửa` : 'Giá chưa gồm vòng sửa', X, y + 18, { size: 26, weight: 600, fam: SERIF }); if (job.extraPrice) text(ctx, `Vòng thêm: ${C.vnd(job.extraPrice)} mỗi vòng`, R, y + 20, { size: 22, weight: 500, align: 'right' });
    for (let i = 0; i < n; i++) { const hx = X + 26 + (i % per) * 74, hy = y + 98 + Math.floor(i / per) * 66; if (agreed && i < used) { disc(ctx, hx, hy, 24, K.desk); } else { disc(ctx, hx, hy, 25, K.light); ctx.strokeStyle = K.ink; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(hx, hy, 25, 0, Math.PI * 2); ctx.stroke(); text(ctx, String(i + 1), hx, hy - 18, { size: 24, weight: 600, fam: SERIF, align: 'center' }); } }
    if (agreed && used) text(ctx, `Đã dùng ${used}`, R, y + 78, { size: 22, color: K.soft, align: 'right' });
    y += sh + 40;
    // Hạng mục
    const cQ = X + 590, cP = X + 800, head = { size: 20, color: K.soft }; text(ctx, 'Hạng mục', X, y, head); [['Số lượng', cQ], ['Đơn giá', cP], ['Thành tiền', R]].forEach(([s, x]) => text(ctx, s, x, y, Object.assign({ align: 'right' }, head))); y += 38; hair(ctx, X, y, IW, K.ink); y += 14;
    const line = (name, q, p, v) => { const y1 = text(ctx, name, X, y, { size: 24, max: 440, lh: 34 }); ctx.textAlign = 'right'; if (q) { const qs = fit(ctx, q, 130, 23, 400, SANS); text(ctx, q, cQ, y, { size: qs, align: 'right' }); } if (p) text(ctx, p, cP, y, { size: fit(ctx, p, 186, 23, 400, SANS), align: 'right' }); text(ctx, v, R, y, { size: fit(ctx, v, 200, 24, 600, SANS), weight: 600, align: 'right' }); y = y1 + 10; hair(ctx, X, y, IW); y += 12; };
    C.shownItems(job).forEach((i) => line(i.name.trim() || 'Hạng mục', (C.fmtQty(i.qty) + ' ' + i.unit).trim(), C.fmt(i.price), C.fmt(C.lineTotal(i))));
    const ex = C.extrasOf(job).filter((e) => e.status === 'duyet');
    const sum = (l, v, big, c) => { ctx.font = font(big ? 28 : 23, big ? 700 : 500, big ? SERIF : SANS); text(ctx, l, Math.min(cP, R - ctx.measureText(v).width - 28), y, { size: big ? 25 : 22, color: big ? K.ink : K.soft, weight: big ? 600 : 400, align: 'right' }); text(ctx, v, R, y, { size: big ? 28 : 23, weight: big ? 700 : 500, fam: big ? SERIF : SANS, align: 'right', color: c }); y += big ? 46 : 38; };
    y += 8; if (t.discount) { sum('Cộng', C.fmt(t.subtotal)); sum('Giảm giá' + (job.discount.type === 'phantram' ? ' ' + C.showDiscount(job.discount) : ''), '-' + C.fmt(t.discount)); }
    if (ex.length) { sum('Giá báo ban đầu', C.vnd(t.quote)); y += 6; text(ctx, 'Phát sinh khách đã duyệt', X, y, { size: 26, weight: 600, fam: SERIF }); y += 48; hair(ctx, X, y, IW, K.ink); y += 14; ex.forEach((e) => line(`PS${e.no}. ${e.ask}`, '', C.showDate(e.date), C.fmt(e.price))); y += 8; }
    sum(ex.length ? 'Tổng hiện tại' : 'Tổng cộng', C.vnd(t.total), true); if (agreed && t.received) { sum('Đã nhận', C.vnd(t.received)); sum('Còn phải trả', C.vnd(t.owed), true, K.red); }
    y = text(ctx, 'Bằng chữ: ' + C.docTien(t.total, opt) + '.', X, y + 6, { size: 24, fam: SERIF, it: true, max: IW, lh: 34 }) + 26;
    // Điều khoản và mã chuyển khoản
    const due = agreed ? C.dues(job).find((d) => d.left > 0) : t.deposit > 0 ? { label: `Đặt cọc ${C.fmtQty(job.deposit)}%`, left: t.deposit, memo: 'COC ' + job.number } : null, pay = due && canPay(prof); hair(ctx, X, y, IW, K.ink); y += 26;
    let ya = y, yb = y; const lw = pay ? 560 : IW;
    if (due) { ya = text(ctx, `${due.label}: ${C.vnd(due.left)}`, X, ya, { size: 27, weight: 600, fam: SERIF, max: lw, lh: 38 }) + 8; }
    if (pay) { ya = text(ctx, `${bankName(prof.bin)}, số tài khoản ${prof.account}${prof.owner ? '\n' + prof.owner : ''}\nNội dung: ${due.memo}`, X, ya, { size: 22, max: lw, lh: 34 }) + 14; ctx.fillStyle = '#fff'; ctx.fillRect(R - 300, y, 300, 300); qr(ctx, due, prof, R - 300, y, 300); yb = y + 316; }
    if (job.terms.trim()) { ya = text(ctx, 'Điều khoản', X, ya + 6, { size: 24, weight: 600, fam: SERIF, lh: 38 }); ya = text(ctx, job.terms.trim(), X, ya, { size: 21, max: lw, lh: 32 }); }
    y = Math.max(ya, yb) + 34; rule(ctx, X, y, IW); y += 22; text(ctx, NOTE, X, y, { size: 19, color: K.soft }); text(ctx, job.number, R, y - 4, { size: 26, weight: 700, fam: SERIF, color: K.red, align: 'right' });
    return Math.ceil(y + 100);
  }

  function slip(ctx, key, h, no, title, W) { const X = 100, R = W - X; if (h != null) base(ctx, key, W, h, 44); let y = 88; text(ctx, title, X - 2, y, { size: 54, weight: 700, fam: SERIF, lh: 74 }); text(ctx, no, R, y + 10, { size: 36, weight: 700, fam: SERIF, color: K.red, align: 'right' }); return y + 84; }
  function cartouche(ctx, key, W, y, label, v) { const rw = 600, cy = y + 180; rosette(ctx, key, W / 2, cy, rw, 360, 0.95); text(ctx, label, W / 2, cy - 64, { size: 24, color: K.soft, align: 'center' }); const s = fit(ctx, v, rw * 0.5, 56, 700, SERIF); text(ctx, v, W / 2, cy - s / 2 - 2, { size: s, weight: 700, fam: SERIF, align: 'center' }); return y + 360; }
  function extra(ctx, job, e, prof, h) {
    const W = 1080, X = 100, IW = W - 200, R = W - X, key = job.number + '-PS' + e.no, t = C.totals(job); let y = slip(ctx, key, h, 'PS' + e.no, 'PHÁT SINH', W);
    y = text(ctx, `Báo giá ${job.number}${job.project ? ', ' + job.project : ''}`, X, y, { size: 24, color: K.soft, max: IW }) + 18; rule(ctx, X, y, IW); y = cartouche(ctx, key, W, y + 40, C.STATUS[e.status], C.vnd(e.price)) + 26;
    y = text(ctx, C.docTien(e.price, { nam: prof.nam }) + '.', W / 2, y, { size: 26, fam: SERIF, it: true, align: 'center', max: IW }) + 26;
    y = text(ctx, `Yêu cầu ngày ${C.showDate(e.date)}`, X, y, { size: 22, color: K.soft }); y = text(ctx, e.ask, X, y + 2, { size: 32, weight: 500, fam: SERIF, max: IW, lh: 44 }) + 14;
    y = text(ctx, C.extraReason(job, e), X, y, { size: 24, max: IW, lh: 36 }) + 26; hair(ctx, X, y, IW, K.ink); y += 20;
    const row = (l, v, big) => { text(ctx, l, X, y, { size: 24, color: big ? K.ink : K.soft, weight: big ? 600 : 400 }); text(ctx, v, R, y, { size: big ? 29 : 25, weight: big ? 700 : 500, fam: big ? SERIF : SANS, align: 'right' }); y += 46; };
    const before = e.status === 'duyet' ? t.total - e.price : t.total; row('Tổng trước phát sinh này', C.vnd(before)); row(e.status === 'duyet' ? 'Tổng hiện tại' : 'Tổng nếu đồng ý', C.vnd(before + e.price), true);
    if (e.status === 'cho') y = text(ctx, `Đồng ý thì nhắn lại “Duyệt PS${e.no} ${job.number}”.`, X, y + 14, { size: 26, weight: 600, max: IW, lh: 38 });
    y += 26; rule(ctx, X, y, IW); y = text(ctx, NOTE, X, y + 22, { size: 19, color: K.soft, max: IW }); return Math.ceil(y + 74);
  }
  function pay(ctx, job, d, prof, h) {
    const W = 1080, X = 100, IW = W - 200, key = job.number + '-' + d.memo; let y = slip(ctx, key, h, job.number, 'THANH TOÁN', W);
    y = text(ctx, d.label + (job.project ? ', ' + job.project : ''), X, y, { size: 24, color: K.soft, max: IW }) + 18; rule(ctx, X, y, IW); y = cartouche(ctx, key, W, y + 40, d.label, C.vnd(d.left)) + 30;
    if (canPay(prof)) { const s = 460; ctx.fillStyle = '#fff'; ctx.fillRect((W - s) / 2, y, s, s); qr(ctx, d, prof, (W - s) / 2, y, s); y += s + 22;
      y = text(ctx, `${bankName(prof.bin)}  ${prof.account}`, W / 2, y, { size: 32, weight: 600, align: 'center' }); if (prof.owner) y = text(ctx, prof.owner, W / 2, y, { size: 24, color: K.soft, align: 'center', max: IW }); }
    y = text(ctx, 'Nội dung: ' + d.memo, W / 2, y + 6, { size: 30, weight: 700, fam: SERIF, color: K.red, align: 'center' }) + 24; rule(ctx, X, y, IW); y = text(ctx, NOTE, X, y + 22, { size: 19, color: K.soft, max: IW }); return Math.ceil(y + 74);
  }

  /** Đo chiều cao rồi vẽ lên canvas thật. fn(ctx, h) là một trong ba hàm trên. Trả về false khi trình duyệt không có canvas. */
  function render(canvas, W, fn) {
    const ctx = canvas.getContext && canvas.getContext('2d'); if (!ctx) return false;
    canvas.width = 1; canvas.height = 1; const h = fn(ctx, null), k = Math.min(1, 12000 / h); canvas.width = Math.round(W * k); canvas.height = Math.round(h * k); ctx.scale(k, k); fn(ctx, h); return true;
  }
  return { K, NOTE, wrap, quote, extra, pay, render, canPay, bankName };
});
