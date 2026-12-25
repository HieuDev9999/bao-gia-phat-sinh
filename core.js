/* core.js: toàn bộ phép tính của Báo giá Phát sinh. Không đụng tới giao diện, chạy được trong Node để kiểm thử. MIT. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.BaoGiaCore = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_PRICE = 1e12, MAX_TOTAL = 9999999999999, MAX_ITEMS = 200, MAX_ROUNDS = 20;

  /* ---------- Số và tiền ---------- */
  const fmt = (n) => { const s = String(Math.abs(Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return n < 0 ? '-' + s : s; };
  const vnd = (n) => fmt(n) + ' đ';
  const fmtQty = (n) => String(n).replace('.', ',');

  /** "1.500.000", "500k", "1,5tr", "1tr5", "2 tỷ" -> số nguyên đồng. Không đọc được thì trả null. */
  function parseMoney(raw) {
    let s = String(raw == null ? '' : raw).trim().toLowerCase().replace(/\s+/g, '').replace(/(đồng|vnđ|vnd|đ|₫)$/, '');
    if (!s) return null;
    const unit = { k: 1e3, 'nghìn': 1e3, 'ngàn': 1e3, tr: 1e6, 'triệu': 1e6, 'tỷ': 1e9, 'tỉ': 1e9 };
    const m = /^(\d+(?:[.,]\d+)?)(k|nghìn|ngàn|triệu|tr|tỷ|tỉ)(\d{0,3})$/.exec(s);
    let v;
    if (m) {
      if (m[3] && /[.,]/.test(m[1])) return null;
      v = Number(m[1].replace(',', '.')) * unit[m[2]] + (m[3] ? Number(m[3]) * unit[m[2]] / Math.pow(10, m[3].length) : 0);
      v = Math.round(v);
    } else if (/^\d+$/.test(s)) v = Number(s);
    else if (/^\d{1,3}(\.\d{3})+$/.test(s) || /^\d{1,3}(,\d{3})+$/.test(s)) v = Number(s.replace(/[.,]/g, ''));
    else return null;
    return Number.isFinite(v) && v <= MAX_PRICE ? v : null;
  }
  /** Số lượng, nhận số lẻ kiểu Việt Nam: "1,5". */
  function parseQty(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(',', '.');
    if (!/^\d+(\.\d{1,3})?$/.test(s)) return null;
    const v = Number(s); return v <= 1e6 ? v : null;
  }
  /** "10%" -> giảm theo phần trăm, "500.000" hoặc "500k" -> giảm số tiền, trống -> không giảm. */
  function parseDiscount(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return { type: 'dong', value: 0 };
    const p = /^(\d{1,3}(?:[.,]\d{1,2})?)\s*%$/.exec(s);
    if (p) { const v = Number(p[1].replace(',', '.')); return v <= 100 ? { type: 'phantram', value: v } : null; }
    const v = parseMoney(s); return v == null ? null : { type: 'dong', value: v };
  }
  const showDiscount = (d) => (!d || !d.value ? '' : d.type === 'phantram' ? fmtQty(d.value) + '%' : fmt(d.value));

  /* ---------- Đọc số thành chữ ---------- */
  const DIGIT = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  function group(n, full, w) {
    const t = Math.floor(n / 100), c = Math.floor((n % 100) / 10), d = n % 10, out = [];
    if (t || full) out.push(DIGIT[t], 'trăm');
    if (c === 0) { if (d) { if (out.length) out.push(w.linh); out.push(DIGIT[d]); } }
    else {
      if (c === 1) out.push('mười'); else out.push(DIGIT[c], 'mươi');
      if (d === 1) out.push(c === 1 ? 'một' : 'mốt'); else if (d === 4) out.push(c === 1 ? 'bốn' : 'tư'); else if (d === 5) out.push('lăm'); else if (d) out.push(DIGIT[d]);
    }
    return out;
  }
  function words(n, full, w) {
    const out = [];
    if (n >= 1e9) { out.push(...words(Math.floor(n / 1e9), full, w), 'tỷ'); n %= 1e9; full = true; }
    for (const [size, name] of [[1e6, 'triệu'], [1e3, w.nghin], [1, '']]) {
      const g = Math.floor(n / size); n %= size;
      if (g) { out.push(...group(g, full, w)); if (name) out.push(name); }
      if (g) full = true;
    }
    return out;
  }
  /** docSo(1055000) -> "một triệu không trăm năm mươi lăm nghìn". {nam:true} dùng "lẻ" và "ngàn". */
  function docSo(n, opt) {
    n = Math.round(Number(n)); if (!Number.isSafeInteger(n)) return '';
    const w = opt && opt.nam ? { linh: 'lẻ', nghin: 'ngàn' } : { linh: 'linh', nghin: 'nghìn' };
    if (n === 0) return 'không';
    return (n < 0 ? 'âm ' : '') + words(Math.abs(n), false, w).join(' ');
  }
  function docTien(n, opt) { const s = docSo(n, opt); return s ? s[0].toUpperCase() + s.slice(1) + ' đồng' : ''; }

  /* ---------- Ngày ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => isoOf(new Date());
  function isDate(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; const d = new Date(+m[1], +m[2] - 1, +m[3]); return +m[1] >= 1900 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoOf(new Date(y, m - 1, d + n)); };
  const showDate = (iso) => (isDate(iso) ? iso.split('-').reverse().join('/') : '');

  /* ---------- Một báo giá ---------- */
  let seq = 0;
  const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
  const item = (name, qty, unit, price, vd) => ({ id: uid(), name, qty, unit, price, vd: !!vd });
  const TERMS = 'Bắt đầu làm sau khi nhận cọc.\nMỗi vòng sửa: gom hết góp ý và gửi một lần.\nViệc ngoài danh sách trên được báo giá riêng, chỉ làm khi hai bên đồng ý.\nBàn giao file gốc sau khi thanh toán đủ.';
  const TEMPLATES = [
    { id: 'dung', name: 'Dựng video', note: 'Dựng, chỉnh màu, phụ đề', rounds: 2, extra: 500000, coc: 40, terms: TERMS, items: [['Dựng video chính, tối đa 3 phút', 1, 'video', 3500000], ['Chỉnh màu', 1, 'video', 800000], ['Phụ đề tiếng Việt', 1, 'video', 400000], ['Bản dọc 9:16 cắt ngắn', 3, 'clip', 350000]] },
    { id: 'quay', name: 'Quay phim', note: 'Quay, thiết bị, di chuyển', rounds: 1, extra: 800000, coc: 50, terms: 'Một ngày quay tính 8 tiếng tại hiện trường, quá giờ báo giá riêng.\nĐổi lịch cần báo trước 48 tiếng.\nMỗi vòng sửa: gom hết góp ý và gửi một lần.\nBàn giao file gốc sau khi thanh toán đủ.', items: [['Quay phim, một máy', 1, 'ngày', 3000000], ['Phụ quay và ánh sáng', 1, 'ngày', 1500000], ['Thu âm phỏng vấn', 1, 'buổi', 700000], ['Di chuyển trong thành phố', 1, 'chuyến', 300000]] },
    { id: 'thietke', name: 'Thiết kế', note: 'Logo, ấn phẩm, bài đăng', rounds: 3, extra: 300000, coc: 50, terms: TERMS, items: [['Thiết kế logo, 2 hướng ý tưởng', 1, 'bộ', 4000000], ['Bộ màu, chữ và cách dùng logo', 1, 'bộ', 1500000], ['Danh thiếp', 1, 'mẫu', 400000], ['Bài đăng mạng xã hội', 6, 'bài', 200000]] },
    { id: 'web', name: 'Website', note: 'Giao diện, lập trình, bàn giao', rounds: 2, extra: 700000, coc: 40, terms: 'Bắt đầu làm sau khi nhận cọc.\nKhách cung cấp nội dung và hình ảnh.\nTên miền và máy chủ do khách trả trực tiếp cho nhà cung cấp.\nViệc ngoài danh sách trên được báo giá riêng, chỉ làm khi hai bên đồng ý.\nSửa lỗi miễn phí 30 ngày sau bàn giao.', items: [['Thiết kế giao diện trang chủ', 1, 'trang', 3000000], ['Thiết kế trang trong', 4, 'trang', 900000], ['Lập trình, chạy tốt trên điện thoại', 5, 'trang', 800000], ['Cài đặt, bàn giao và hướng dẫn', 1, 'buổi', 1000000]] },
    { id: 'trong', name: 'Tờ trống', note: 'Tự nhập từ đầu', rounds: 2, extra: 0, coc: 0, terms: '', items: [['', 1, '', 0]] },
  ];
  /** Số báo giá đi vào nội dung chuyển khoản nên chỉ giữ chữ không dấu, số, dấu chấm và gạch nối. */
  const cleanNumber = (s) => plain(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9.\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 16);
  function nextNumber(jobs) {
    let max = 0; (jobs || []).forEach((j) => { const m = /^BG0*(\d{1,7})$/i.exec(j.number || ''); if (m) max = Math.max(max, +m[1]); });
    return 'BG' + String(max + 1).padStart(3, '0');
  }
  function newJob(tplId, number, day) {
    const t = TEMPLATES.find((x) => x.id === tplId) || TEMPLATES[TEMPLATES.length - 1], d = day || today();
    return { id: uid(), number: number || 'BG001', status: 'nhap', sample: false, client: '', contact: '', project: '', date: d, until: addDays(d, 14), agreed: '',
      items: t.items.map((a) => item(a[0], a[1], a[2], a[3], a[3] > 0)), discount: { type: 'dong', value: 0 }, rounds: t.rounds, extraPrice: t.extra, extraVd: t.extra > 0, deposit: t.coc, terms: t.terms, log: [], paid: [] };
  }
  /** Tờ trống chưa ai động tới: tạo báo giá mới thì dùng lại luôn số của nó. */
  const isBlank = (j) => j.status === 'nhap' && !j.log.length && !j.paid.length && !(j.project + j.client + j.contact + j.terms).trim() && j.items.every((i) => !i.name.trim() && !i.price);
  function duplicate(job, number, day) {
    const d = day || today(), c = JSON.parse(JSON.stringify(job));
    return Object.assign(c, { id: uid(), number, status: 'nhap', sample: false, date: d, until: addDays(d, 14), agreed: '', items: c.items.map((i) => Object.assign(i, { id: uid() })), log: [], paid: [] });
  }

  const lineTotal = (i) => Math.min(MAX_TOTAL, Math.round(Number(((Number(i.qty) || 0) * (Number(i.price) || 0)).toFixed(3))));
  /** Hạng mục đáng in ra: bỏ các dòng trống chưa có tên lẫn giá. */
  const shownItems = (job) => job.items.filter((i) => i.name.trim() || lineTotal(i));
  const isExtra = (e) => e.kind !== 'gom';
  const includedLog = (job) => job.log.filter((e) => !isExtra(e));
  const extrasOf = (job) => job.log.filter(isExtra);
  const roundsLeft = (job) => Math.max(0, job.rounds - includedLog(job).length);

  /** Mọi con số của một báo giá. Phát sinh chỉ vào tổng khi khách đã duyệt. */
  function totals(job) {
    const raw = job.items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.price) || 0), 0), subtotal = Math.min(MAX_TOTAL, job.items.reduce((s, i) => s + lineTotal(i), 0)), dc = job.discount || { value: 0 };
    const discount = Math.min(subtotal, dc.type === 'phantram' ? Math.round(subtotal * dc.value / 100) : dc.value || 0), quote = subtotal - discount;
    const sum = (st) => extrasOf(job).filter((e) => e.status === st).reduce((s, e) => s + e.price, 0);
    const extras = sum('duyet'), pending = sum('cho'), total = Math.min(MAX_TOTAL, quote + extras), received = job.paid.reduce((s, p) => s + p.amount, 0);
    return { subtotal, discount, quote, extras, pending, total, deposit: Math.round(quote * (job.deposit || 0) / 100), received, owed: Math.max(0, total - received), credit: Math.max(0, received - total), tooBig: raw > MAX_TOTAL || quote + extras > MAX_TOTAL };
  }
  /** Các khoản cần thu: cọc, từng phát sinh đã duyệt, phần còn lại. Tổng "left" luôn bằng số khách còn phải trả. */
  function dues(job) {
    const t = totals(job), got = {}; job.paid.forEach((p) => { got[p.due] = (got[p.due] || 0) + p.amount; });
    const list = [];
    if (t.deposit > 0) list.push({ key: 'coc', label: `Đặt cọc ${fmtQty(job.deposit)}%`, memo: 'COC ' + job.number, amount: t.deposit });
    extrasOf(job).filter((e) => e.status === 'duyet' && e.price > 0).forEach((e) => list.push({ key: 'ps:' + e.id, label: 'Phát sinh PS' + e.no, memo: `PS${e.no} ${job.number}`, amount: e.price }));
    const rest = t.quote - t.deposit;
    if (rest > 0) list.push({ key: 'conlai', label: t.deposit > 0 ? 'Phần còn lại' : 'Thanh toán', memo: (t.deposit > 0 ? 'CON LAI ' : 'THANH TOAN ') + job.number, amount: rest });
    let pool = 0; const seen = new Set();
    list.forEach((d) => { seen.add(d.key); d.got = Math.min(d.amount, got[d.key] || 0); pool += (got[d.key] || 0) - d.got; d.left = d.amount - d.got; });
    Object.keys(got).forEach((k) => { if (!seen.has(k)) pool += got[k]; });
    // Tiền trả dư ở khoản này được trừ sang khoản khác, bắt đầu từ khoản cuối.
    for (let i = list.length - 1; i >= 0 && pool > 0; i--) { const u = Math.min(pool, list[i].left); list[i].left -= u; list[i].got += u; pool -= u; }
    return list;
  }

  /* ---------- Vòng sửa và phát sinh ---------- */
  const nextExtraNo = (job) => extrasOf(job).reduce((m, e) => Math.max(m, e.no || 0), 0) + 1;
  /** Ghi một yêu cầu của khách. Còn vòng thì trừ vòng; hết vòng hoặc ngoài phạm vi thì thành phát sinh chờ duyệt. */
  function addRequest(job, r) {
    const ask = String(r.ask || '').trim().slice(0, 1000), date = isDate(r.date) ? r.date : today();
    if (!ask) throw new Error('Ghi lại điều khách yêu cầu, một câu ngắn là đủ.');
    const e = { id: uid(), kind: r.outside ? 'ngoai' : roundsLeft(job) > 0 ? 'gom' : 'vong', ask, date };
    if (isExtra(e)) {
      const price = r.price == null ? job.extraPrice : r.price;
      if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE) throw new Error('Nhập giá phát sinh, ví dụ 500.000 hoặc 500k.');
      Object.assign(e, { no: nextExtraNo(job), price, status: 'cho' });
    }
    job.log.push(e); return e;
  }
  /** Vòng sửa đã ghi nhưng thật ra là việc mới: chuyển thành phát sinh, trả lại vòng sửa. */
  function toExtra(job, id, price) {
    const e = job.log.find((x) => x.id === id); if (!e || isExtra(e)) return null;
    Object.assign(e, { no: nextExtraNo(job), kind: 'ngoai', price: price == null ? job.extraPrice : price, status: 'cho' }); return e;
  }
  const STATUS = { cho: 'Chờ khách duyệt', duyet: 'Đã duyệt', tuchoi: 'Khách không đồng ý' };
  function setStatus(job, id, status) { const e = job.log.find((x) => x.id === id && isExtra(x)); if (!e || !STATUS[status]) return null; e.status = status; return e; }
  function addPayment(job, due, amount, date) {
    if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_TOTAL) throw new Error('Nhập số tiền đã nhận, lớn hơn 0.');
    const p = { id: uid(), due, amount, date: isDate(date) ? date : today() }; job.paid.push(p); return p;
  }
  const stage = (job) => { if (job.status === 'nhap') return 'Đang soạn'; const t = totals(job); return t.owed === 0 && t.total > 0 && t.pending === 0 ? 'Đã thu đủ' : 'Đang làm'; };
  const exampleCount = (job) => job.items.filter((i) => i.vd && i.price > 0).length + (job.extraVd && job.extraPrice > 0 ? 1 : 0);

  /* ---------- Tin nhắn gửi khách ---------- */
  const hello = (job) => `Chào ${job.contact.trim() || 'anh/chị'},`;
  const you = (job) => job.contact.trim() || 'anh/chị';
  const projectOf = (job) => job.project.trim() ? `dự án "${job.project.trim()}"` : 'dự án của mình';
  function quoteMessage(job) {
    const t = totals(job), L = [hello(job), `Mình gửi báo giá ${job.number} cho ${projectOf(job)}:`];
    shownItems(job).forEach((i) => L.push(`- ${i.name.trim() || 'Hạng mục'}${i.qty !== 1 ? ` (${fmtQty(i.qty)}${i.unit.trim() ? ' ' + i.unit.trim() : ''})` : ''}: ${vnd(lineTotal(i))}`));
    if (t.discount) L.push(`Giảm giá: ${vnd(t.discount)}`);
    L.push(`Tổng cộng: ${vnd(t.quote)}`, job.rounds ? `Giá đã gồm ${job.rounds} vòng sửa.${job.extraPrice ? ` Vòng thêm: ${vnd(job.extraPrice)} mỗi vòng.` : ''}` : `Giá chưa gồm vòng sửa.${job.extraPrice ? ` Mỗi vòng: ${vnd(job.extraPrice)}.` : ''}`);
    if (t.deposit) L.push(`Đặt cọc ${fmtQty(job.deposit)}%: ${vnd(t.deposit)}`);
    if (isDate(job.until)) L.push(`Báo giá có giá trị đến ${showDate(job.until)}.`);
    L.push(`Nếu đồng ý, ${you(job)} nhắn lại "Đồng ý ${job.number}" giúp mình nhé. Cảm ơn ${you(job)}.`);
    return L.join('\n');
  }
  /** Tin nhắn tổng hợp sau khi đã chốt: giá ban đầu, phát sinh đã duyệt, đã nhận, còn lại. */
  function statusMessage(job) {
    const t = totals(job), ex = extrasOf(job), L = [hello(job), `Mình gửi tổng hợp chi phí ${projectOf(job)}, báo giá ${job.number}:`, `Giá báo ban đầu: ${vnd(t.quote)}`];
    ex.filter((e) => e.status === 'duyet').forEach((e) => L.push(`Phát sinh PS${e.no} (${e.ask}): ${vnd(e.price)}`)); if (t.extras) L.push(`Tổng hiện tại: ${vnd(t.total)}`);
    L.push(`Đã nhận: ${vnd(t.received)}`, `Còn phải trả: ${vnd(t.owed)}`, `Vòng sửa đã dùng: ${includedLog(job).length} trong ${job.rounds}`);
    ex.filter((e) => e.status === 'cho').forEach((e) => L.push(`Đang chờ ${you(job)} duyệt PS${e.no} (${e.ask}): ${vnd(e.price)}`)); L.push(`Cảm ơn ${you(job)}.`); return L.join('\n');
  }
  function extraReason(job, e) {
    if (e.kind === 'ngoai') return `Phần này nằm ngoài các hạng mục trong báo giá ${job.number}.`;
    const nth = job.log.filter((x) => x.kind === 'vong').indexOf(e) + 1;
    return job.rounds ? `Báo giá gồm ${job.rounds} vòng sửa và mình đã làm đủ, nên đây là vòng sửa thêm thứ ${nth}.` : `Báo giá chưa gồm vòng sửa, nên đây là vòng sửa tính riêng thứ ${nth}.`;
  }
  function extraMessage(job, e, opt) {
    return [hello(job), `Mình đã nhận yêu cầu mới cho ${projectOf(job)}:`, `"${e.ask}"`, extraReason(job, e),
      e.price > 0 ? `Chi phí phát sinh: ${vnd(e.price)} (${docTien(e.price, opt)}).` : 'Lần này mình hỗ trợ miễn phí.',
      `Nếu đồng ý, ${you(job)} nhắn lại "Duyệt PS${e.no} ${job.number}" để mình bắt đầu làm. Nếu chưa cần phần này thì cứ nhắn mình, mình giữ nguyên bản hiện tại.`, `Cảm ơn ${you(job)}.`].join('\n');
  }
  function payMessage(job, d, profile, bankName) {
    const L = [hello(job), `Mình gửi thông tin thanh toán cho ${projectOf(job)}, báo giá ${job.number}:`, `Khoản: ${d.label}`, `Số tiền: ${vnd(d.left)}`];
    if (profile.account && bankName) L.push(`Ngân hàng: ${bankName}`, `Số tài khoản: ${profile.account}`); if (profile.account && profile.owner) L.push(`Chủ tài khoản: ${profile.owner}`);
    L.push(`Nội dung chuyển khoản: ${d.memo}`, `Cảm ơn ${you(job)}.`); return L.join('\n');
  }

  /* ---------- Lưu, khôi phục, xuất bảng ---------- */
  const blankProfile = () => ({ name: '', contact: '', bin: '', account: '', owner: '', nam: false });
  const str = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, max);
  const int = (v, lo, hi, def) => { const n = Math.round(Number(v)); return typeof v !== 'object' && v !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
  const arr = (v, max) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, max) : []);
  const line = (v, max) => str(v, max).replace(/\s*\n\s*/g, ' ');
  function cleanJob(j, i, ids) {
    const id = (x) => { const s = /^[\w-]{1,40}$/.test(x) && !ids.has(x) ? x : uid(); ids.add(s); return s; };
    const o = { id: id(j.id), number: cleanNumber(str(j.number, 40)) || 'BG' + String(i + 1).padStart(3, '0'), status: j.status === 'chot' ? 'chot' : 'nhap', sample: j.sample === true, client: line(j.client, 160), contact: line(j.contact, 120), project: line(j.project, 200),
      date: isDate(j.date) ? j.date : today(), until: isDate(j.until) ? j.until : '', agreed: isDate(j.agreed) ? j.agreed : '',
      items: arr(j.items, MAX_ITEMS).map((x) => { const q = Number(x.qty); return { id: id(x.id), name: line(x.name, 300), qty: Number.isFinite(q) && q >= 0 ? Math.min(1e6, Math.round(q * 1000) / 1000) : 0, unit: line(x.unit, 40), price: int(x.price, 0, MAX_PRICE, 0), vd: x.vd === true }; }),
      rounds: int(j.rounds, 0, MAX_ROUNDS, 0), extraPrice: int(j.extraPrice, 0, MAX_PRICE, 0), extraVd: j.extraVd === true, deposit: int(j.deposit, 0, 100, 0), terms: str(j.terms, 4000) };
    const d = j.discount || {}, dv = Number(d.value);
    o.discount = d.type === 'phantram' && dv >= 0 && dv <= 100 ? { type: 'phantram', value: Math.round(dv * 100) / 100 } : { type: 'dong', value: int(d.value, 0, MAX_PRICE, 0) };
    let no = 0; const map = {};
    o.log = arr(j.log, 1000).map((e) => { const kind = ['gom', 'vong', 'ngoai'].includes(e.kind) ? e.kind : 'gom', r = { id: id(e.id), kind, ask: str(e.ask, 1000).trim() || 'Không ghi nội dung', date: isDate(e.date) ? e.date : o.date }; map[e.id] = r.id; if (kind !== 'gom') { no = Math.max(no + 1, int(e.no, 1, 9999, 1)); Object.assign(r, { no, price: int(e.price, 0, MAX_PRICE, 0), status: STATUS[e.status] ? e.status : 'cho' }); } return r; });
    o.paid = arr(j.paid, 1000).filter((p) => int(p.amount, 0, MAX_TOTAL, 0) > 0).map((p) => { const m = /^ps:(.+)$/.exec(String(p.due)); return { id: id(p.id), due: m ? 'ps:' + (map[m[1]] || m[1]).slice(0, 40) : p.due === 'coc' ? 'coc' : 'conlai', amount: int(p.amount, 1, MAX_TOTAL, 1), date: isDate(p.date) ? p.date : o.date }; });
    return o;
  }
  /** Kiểm tra và làm sạch dữ liệu đọc từ file hoặc bộ nhớ trình duyệt. Sai thì ném lỗi tiếng Việt. */
  function restore(input) {
    let d = input;
    if (typeof input === 'string') { try { d = JSON.parse(input.replace(/^\ufeff/, '')); } catch (e) { throw new Error('File này không phải bản sao lưu. Chọn file .json đã tải từ nút Sao lưu.'); } }
    if (!d || typeof d !== 'object' || d.app !== 'bao-gia-phat-sinh' || !Array.isArray(d.jobs)) throw new Error('File này không phải bản sao lưu của công cụ báo giá. Chọn file có tên bắt đầu bằng "sao-luu-bao-gia".');
    if (Number(d.v) > 1) throw new Error('Bản sao lưu này do phiên bản mới hơn tạo ra. Tải bản mới của công cụ rồi khôi phục lại.');
    const ids = new Set(), jobs = arr(d.jobs, 5000).map((j, i) => cleanJob(j, i, ids)), p = d.profile && typeof d.profile === 'object' ? d.profile : {};
    if (!jobs.length) throw new Error('Bản sao lưu này không có báo giá nào, nên chưa thay đổi gì.');
    return { app: 'bao-gia-phat-sinh', v: 1, jobs, cur: jobs.some((j) => j.id === d.cur) ? d.cur : jobs[0].id,
      profile: { name: line(p.name, 160), contact: line(p.contact, 200), bin: /^\d{6}$/.test(p.bin) ? String(p.bin) : '', account: str(p.account, 30).replace(/[^A-Za-z0-9]/g, '').slice(0, 19), owner: line(p.owner, 120), nam: p.nam === true } };
  }
  function toCSV(jobs) {
    const q = (v) => { let s = String(v == null ? '' : v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const head = ['Số báo giá', 'Dự án', 'Khách hàng', 'Tình trạng', 'Ngày lập', 'Hiệu lực đến', 'Giá báo', 'Phát sinh đã duyệt', 'Phát sinh chờ duyệt', 'Tổng hiện tại', 'Đã nhận', 'Còn phải trả', 'Vòng sửa đã dùng', 'Vòng sửa đã gồm'];
    return '\ufeff' + [head].concat(jobs.map((j) => { const t = totals(j); return [j.number, j.project, j.client, stage(j), showDate(j.date), showDate(j.until), t.quote, t.extras, t.pending, t.total, t.received, j.status === 'nhap' ? 0 : t.owed, includedLog(j).length, j.rounds]; })).map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
  }
  const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  /** Tìm không dấu theo số báo giá, dự án, khách. */
  function search(jobs, q) { const ks = plain(q || '').split(/\s+/).filter(Boolean); return ks.length ? jobs.filter((j) => { const t = plain([j.number, j.project, j.client, j.contact].join(' ')); return ks.every((k) => t.includes(k)); }) : jobs.slice(); }

  /* ---------- Dữ liệu mẫu (bịa hoàn toàn) ---------- */
  const SAMPLE_PROFILE = { name: 'Xưởng Phim Lá Me (mẫu)', contact: 'lame@example.com', bin: '970436', account: '0000000000', owner: 'NGUYEN VAN MAU', nam: false };
  function sample(day) {
    const d = day || today(), a = newJob('dung', 'BG001', addDays(d, -16)), b = newJob('web', 'BG002', addDays(d, -1)), c = newJob('thietke', 'BG003', addDays(d, -40));
    Object.assign(a, { sample: true, client: 'Quán cà phê Mây Trưa (mẫu)', contact: 'chị Hạnh', project: 'Video giới thiệu quán mùa hè', rounds: 3, status: 'chot', agreed: addDays(d, -14), deposit: 40 });
    a.items.forEach((i) => { i.vd = false; }); a.extraVd = false;
    addRequest(a, { ask: 'Đổi nhạc nền sang bản nhẹ hơn', date: addDays(d, -7) });
    addRequest(a, { ask: 'Cắt bớt cảnh pha máy, thêm cảnh sân vườn', date: addDays(d, -4) });
    setStatus(a, addRequest(a, { ask: 'Làm thêm phụ đề tiếng Anh', date: addDays(d, -3), outside: true, price: 600000 }).id, 'duyet');
    addRequest(a, { ask: 'Thêm một clip dọc 15 giây để chạy quảng cáo', date: addDays(d, -1), outside: true, price: 450000 });
    addPayment(a, 'coc', totals(a).deposit, addDays(d, -13));
    Object.assign(b, { sample: true, client: 'Tiệm gốm Bến Nâu (mẫu)', contact: 'anh Khoa', project: 'Website giới thiệu xưởng gốm', discount: { type: 'phantram', value: 5 } });
    Object.assign(c, { sample: true, client: 'Lớp vẽ Ô Cửa (mẫu)', contact: 'cô Vy', project: 'Bộ nhận diện lớp vẽ thiếu nhi', status: 'chot', agreed: addDays(d, -38) }); c.items.forEach((i) => { i.vd = false; }); c.extraVd = false;
    addRequest(c, { ask: 'Màu logo ấm hơn', date: addDays(d, -30) }); const t = totals(c); addPayment(c, 'coc', t.deposit, addDays(d, -37)); addPayment(c, 'conlai', t.quote - t.deposit, addDays(d, -20));
    return { app: 'bao-gia-phat-sinh', v: 1, profile: Object.assign({}, SAMPLE_PROFILE), jobs: [a, b, c], cur: a.id };
  }
  /** Bỏ dữ liệu mẫu, giữ lại mọi thứ người dùng tự nhập. */
  function clearSample(state, day) {
    const jobs = state.jobs.filter((j) => !j.sample), p = Object.assign({}, state.profile);
    for (const k of ['name', 'contact', 'bin', 'account', 'owner']) if (p[k] === SAMPLE_PROFILE[k]) p[k] = '';
    if (!p.account) p.bin = '';
    if (!jobs.length) jobs.push(newJob('trong', 'BG001', day));
    return { app: 'bao-gia-phat-sinh', v: 1, profile: p, jobs, cur: jobs.some((j) => j.id === state.cur) ? state.cur : jobs[0].id };
  }
  const isFakeAccount = (acc) => /^0+$/.test(String(acc || ''));

  return { MAX_PRICE, MAX_TOTAL, MAX_ITEMS, MAX_ROUNDS, STATUS, TEMPLATES, fmt, vnd, fmtQty, parseMoney, parseQty, parseDiscount, showDiscount, docSo, docTien, today, isDate, addDays, showDate, item, newJob, cleanNumber, nextNumber, isBlank, duplicate, lineTotal, shownItems, totals, dues, includedLog, extrasOf, roundsLeft, addRequest, toExtra, setStatus, addPayment, stage, exampleCount, quoteMessage, statusMessage, extraReason, extraMessage, payMessage, blankProfile, restore, toCSV, search, plain, sample, clearSample, isFakeAccount };
});
