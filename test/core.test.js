const test = require('node:test'), A = require('node:assert/strict'), fs = require('fs'), path = require('path');
const C = require('../core.js'), G = require('../guilloche.js'), Q = require('../lib/vietqr.js'), P = require('../paper.js'), jsQR = require('jsqr');
const DAY = '2026-12-25';
const job = (o) => Object.assign(C.newJob('trong', 'BG001', DAY), { items: [C.item('Dựng video', 1, 'video', 10000000)], rounds: 2, extraPrice: 500000, deposit: 40 }, o);

/* Bộ đọc ngược viết riêng cho kiểm thử: chữ -> số, không dùng lại mã của core. */
function unread(s) {
  const D = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9 }; let big = 0, mid = 0, grp = 0, last = null;
  for (const w of s.split(' ')) {
    if (w in D) { if (last !== null) throw new Error('hai chữ số liền nhau: ' + s); last = D[w]; } else if (w === 'trăm') { grp += last * 100; last = null; } else if (w === 'mươi') { grp += last * 10; last = null; } else if (w === 'mười') grp += 10; else if (w === 'linh' || w === 'lẻ') { /* chỉ để đọc */ }
    else if (w === 'nghìn' || w === 'ngàn') { mid += (grp + (last || 0)) * 1000; grp = 0; last = null; } else if (w === 'triệu') { mid += (grp + (last || 0)) * 1e6; grp = 0; last = null; } else if (w === 'tỷ') { big = (big + mid + grp + (last || 0)) * 1e9; mid = grp = 0; last = null; } else throw new Error('chữ lạ: ' + w);
  }
  return big + mid + grp + (last || 0);
}

test('đọc số: mốt, tư, lăm, linh, mười', () => {
  for (const [n, s] of [[0, 'không'], [1, 'một'], [4, 'bốn'], [5, 'năm'], [10, 'mười'], [11, 'mười một'], [14, 'mười bốn'], [15, 'mười lăm'], [20, 'hai mươi'], [21, 'hai mươi mốt'], [24, 'hai mươi tư'], [25, 'hai mươi lăm'], [100, 'một trăm'], [101, 'một trăm linh một'], [104, 'một trăm linh bốn'], [105, 'một trăm linh năm'], [110, 'một trăm mười'], [111, 'một trăm mười một'], [115, 'một trăm mười lăm'], [121, 'một trăm hai mươi mốt'], [155, 'một trăm năm mươi lăm'], [999, 'chín trăm chín mươi chín']]) A.equal(C.docSo(n), s);
});
test('đọc số: nghìn, triệu, tỷ và các nhóm số 0', () => {
  for (const [n, s] of [[1000, 'một nghìn'], [1005, 'một nghìn không trăm linh năm'], [1050, 'một nghìn không trăm năm mươi'], [10000, 'mười nghìn'], [21000, 'hai mươi mốt nghìn'], [500000, 'năm trăm nghìn'], [1000000, 'một triệu'], [1000005, 'một triệu không trăm linh năm'], [1005000, 'một triệu không trăm linh năm nghìn'], [1500000, 'một triệu năm trăm nghìn'], [24000000, 'hai mươi tư triệu'], [1000000000, 'một tỷ'], [1000000001, 'một tỷ không trăm linh một'], [2015000000, 'hai tỷ không trăm mười lăm triệu'], [1000000000000, 'một nghìn tỷ'], [1005000000000, 'một nghìn không trăm linh năm tỷ']]) A.equal(C.docSo(n), s);
  A.equal(C.docTien(6350000), 'Sáu triệu ba trăm năm mươi nghìn đồng');
});
test('đọc số kiểu miền Nam: lẻ, ngàn', () => { A.equal(C.docSo(105, { nam: true }), 'một trăm lẻ năm'); A.equal(C.docSo(1005000, { nam: true }), 'một triệu không trăm lẻ năm ngàn'); });
test('đọc số: đọc ngược lại đúng cho 0 tới 20.000 và 30.000 số bất kỳ tới 9.999 tỷ', () => {
  for (let n = 0; n <= 20000; n++) A.equal(unread(C.docSo(n)), n);
  let a = 7; const r = () => (a = (a * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 30000; i++) { const n = Math.floor(r() * Math.pow(10, 1 + Math.floor(r() * 13))), s = C.docSo(n); A.equal(unread(s), n, s); A.ok(!/mươi một|mươi năm|mười năm|mười mốt|mười tư|undefined|  /.test(s), s); }
});
test('đọc số: đầu vào hỏng không làm vỡ', () => { A.equal(C.docTien(NaN), ''); A.equal(C.docTien(Infinity), ''); A.equal(C.docSo(-15), 'âm mười lăm'); });

test('đọc tiền người dùng gõ', () => {
  for (const [s, n] of [['1.500.000', 1500000], ['1,500,000', 1500000], ['1500000', 1500000], ['500k', 500000], ['1,5tr', 1500000], ['1.5 triệu', 1500000], ['1tr5', 1500000], ['1tr250', 1250000], ['2 tỷ', 2e9], ['300 nghìn', 300000], ['450.000 đ', 450000], ['0', 0]]) A.equal(C.parseMoney(s), n, s);
  for (const s of ['', 'abc', '-5', '1.5', '1.50.000', '1,5tr5', '99999999999999', '1e9', '<b>1</b>']) A.equal(C.parseMoney(s), null, s);
});
test('số lượng lẻ và giảm giá', () => {
  A.equal(C.parseQty('1,5'), 1.5); A.equal(C.parseQty('-1'), null); A.equal(C.parseQty('1,2345'), null); A.equal(C.lineTotal({ qty: 1.1, price: 1000000 }), 1100000); A.equal(C.lineTotal({ qty: 0.333, price: 100 }), 33);
  A.deepEqual(C.parseDiscount('10%'), { type: 'phantram', value: 10 }); A.deepEqual(C.parseDiscount('500k'), { type: 'dong', value: 500000 }); A.equal(C.parseDiscount('101%'), null); A.equal(C.parseDiscount('mười'), null);
  A.equal(C.totals(job({ discount: { type: 'phantram', value: 7.5 } })).quote, 9250000); A.equal(C.totals(job({ discount: { type: 'dong', value: 99e6 } })).quote, 0);
});
test('ngày: hợp lệ, cộng ngày qua năm và năm nhuận', () => { A.ok(C.isDate('2028-02-29')); A.ok(!C.isDate('2027-02-29')); A.ok(!C.isDate('x')); A.equal(C.addDays('2026-12-25', 14), '2027-01-08'); A.equal(C.showDate('2026-12-05'), '05/12/2026'); });

test('vòng đã gồm dùng hết thì yêu cầu tiếp theo thành phát sinh', () => {
  const j = job(), a = C.addRequest(j, { ask: 'Đổi nhạc', date: DAY }), b = C.addRequest(j, { ask: 'Cắt cảnh', date: DAY }), c = C.addRequest(j, { ask: 'Đổi chữ', date: DAY });
  A.deepEqual([a.kind, b.kind, c.kind], ['gom', 'gom', 'vong']); A.deepEqual([c.no, c.price, c.status], [1, 500000, 'cho']); A.equal(C.roundsLeft(j), 0);
});
test('việc mới không trừ vòng sửa', () => { const j = job(), e = C.addRequest(j, { ask: 'Thêm clip', outside: true, price: 750000 }); A.equal(e.kind, 'ngoai'); A.equal(C.roundsLeft(j), 2); A.equal(e.no, 1); });
test('chỉ phát sinh đã duyệt mới vào tổng', () => {
  const j = job(), e = C.addRequest(j, { ask: 'Thêm clip', outside: true, price: 750000 }); A.equal(C.totals(j).total, 10000000); A.equal(C.totals(j).pending, 750000);
  C.setStatus(j, e.id, 'duyet'); A.equal(C.totals(j).total, 10750000); C.setStatus(j, e.id, 'tuchoi'); A.equal(C.totals(j).total, 10000000); A.equal(C.setStatus(j, e.id, 'linh tinh'), null);
});
test('chuyển vòng đã ghi thành phát sinh thì trả lại vòng', () => { const j = job(), a = C.addRequest(j, { ask: 'Thêm cảnh' }); A.equal(C.roundsLeft(j), 1); const e = C.toExtra(j, a.id); A.equal(C.roundsLeft(j), 2); A.equal(e.price, 500000); A.equal(C.toExtra(j, a.id), null); });
test('yêu cầu trống hoặc giá sai bị từ chối, không ghi gì', () => { const j = job({ rounds: 0 }); A.throws(() => C.addRequest(j, { ask: '  ' }), /Ghi lại/); A.throws(() => C.addRequest(j, { ask: 'a', price: -1 }), /Nhập giá/); A.throws(() => C.addRequest(j, { ask: 'a', price: 1.5 })); A.equal(j.log.length, 0); });
test('số PS không trùng sau khi xóa phiếu ở giữa', () => { const j = job(), mk = () => C.addRequest(j, { ask: 'x', outside: true, price: 1 }); mk(); const b = mk(); mk(); j.log.splice(j.log.indexOf(b), 1); A.equal(mk().no, 4); });

test('khoản thu: cọc, phát sinh, còn lại, đúng nội dung chuyển khoản', () => {
  const j = job({ status: 'chot' }), e = C.addRequest(j, { ask: 'Thêm clip', outside: true, price: 750000 }); C.setStatus(j, e.id, 'duyet'); const d = C.dues(j);
  A.deepEqual(d.map((x) => [x.memo, x.amount]), [['COC BG001', 4000000], ['PS1 BG001', 750000], ['CON LAI BG001', 6000000]]); A.equal(C.dues(job({ deposit: 0 }))[0].memo, 'THANH TOAN BG001'); A.equal(C.dues(job({ deposit: 100 })).length, 1);
});
test('tổng các khoản còn lại luôn bằng số khách còn nợ, kể cả trả dư hay bỏ duyệt', () => {
  let a = 11; const r = (n) => Math.floor(((a = (a * 48271) % 2147483647) / 2147483647) * n);
  for (let k = 0; k < 600; k++) { const j = job({ deposit: r(101), items: [C.item('a', 1 + r(5), '', r(9e6)), C.item('b', 1, '', r(5e6))], discount: r(2) ? { type: 'phantram', value: r(101) } : { type: 'dong', value: r(3e6) } });
    for (let i = r(5); i > 0; i--) C.setStatus(j, C.addRequest(j, { ask: 'x', outside: true, price: r(2e6) }).id, ['cho', 'duyet', 'tuchoi'][r(3)]);
    const keys = ['coc', 'conlai', 'ps:la', ...j.log.map((e) => 'ps:' + e.id)]; for (let i = r(5); i > 0; i--) C.addPayment(j, keys[r(keys.length)], 1 + r(8e6)); const t = C.totals(j), d = C.dues(j); A.equal(d.reduce((s, x) => s + x.left, 0), t.owed); A.ok(d.every((x) => x.left >= 0 && x.got + x.left === x.amount)); A.equal(t.total - t.received, t.owed - t.credit); }
});
test('ghi tiền nhận sai số thì báo lỗi', () => { const j = job(); for (const n of [0, -1, 1.5, NaN, null]) A.throws(() => C.addPayment(j, 'coc', n), /Nhập số tiền/); A.equal(j.paid.length, 0); });

test('tin nhắn xin duyệt có đủ yêu cầu, lý do, giá, chữ và câu trả lời mẫu', () => {
  const j = job({ contact: 'chị Hạnh', project: 'Video quán' }); C.addRequest(j, { ask: 'a' }); C.addRequest(j, { ask: 'b' }); const e = C.addRequest(j, { ask: 'Đổi màu áo' }), m = C.extraMessage(j, e);
  for (const s of ['Chào chị Hạnh,', '"Đổi màu áo"', 'gồm 2 vòng sửa', 'thêm thứ 1', '500.000 đ (Năm trăm nghìn đồng)', '"Duyệt PS1 BG001"', 'Video quán']) A.ok(m.includes(s), s);
  A.ok(C.extraMessage(job(), C.addRequest(j, { ask: 'c', outside: true, price: 0 })).includes('miễn phí')); A.ok(C.quoteMessage(job()).startsWith('Chào anh/chị,'));
});
test('dòng trống không lọt vào tin nhắn hay ảnh gửi khách', () => { const j = job(); j.items.push(C.item('', 1, '', 0)); A.equal(C.shownItems(j).length, 1); const c = fake(); P.quote(c, j, C.blankProfile(), 2000); A.ok(!c.said.some((x) => x.t === 'Hạng mục' && x.y > 1000)); A.equal((C.quoteMessage(j).match(/^- /gm) || []).length, 1); });
test('tin nhắn tổng hợp dùng số hiện tại', () => { const j = C.sample(DAY).jobs[0], m = C.statusMessage(j); for (const s of ['Tổng hiện tại: 6.350.000 đ', 'Đã nhận: 2.300.000 đ', 'Còn phải trả: 4.050.000 đ', 'duyệt PS2']) A.ok(m.includes(s), s); });

test('số báo giá: tăng dần, sạch để đưa vào nội dung chuyển khoản', () => { A.equal(C.nextNumber([]), 'BG001'); A.equal(C.nextNumber([{ number: 'BG009' }, { number: 'KHAC-77' }]), 'BG010'); A.equal(C.nextNumber([{ number: 'BG999' }]), 'BG1000'); A.equal(C.cleanNumber(' báo giá/12 '), 'BAO-GIA-12'); A.equal(Q.cleanMemo('COC ' + C.cleanNumber('Đợt 2')), 'COC DOT-2'); });
test('nhân bản: giữ hạng mục, bỏ vòng sửa và tiền đã nhận, không dính bản gốc', () => { const s = C.sample(DAY), c = C.duplicate(s.jobs[0], 'BG004', DAY); A.equal(c.log.length + c.paid.length, 0); A.equal(c.status, 'nhap'); A.equal(c.sample, false); A.equal(c.items.length, 4); c.items[0].price = 1; A.equal(s.jobs[0].items[0].price, 3500000); });
test('mẫu báo giá: giá được đánh dấu là ví dụ', () => { A.deepEqual(C.TEMPLATES.map((t) => t.name), ['Dựng video', 'Quay phim', 'Thiết kế', 'Website', 'Tờ trống']); for (const t of C.TEMPLATES.slice(0, 4)) { const j = C.newJob(t.id, 'BG001', DAY); A.ok(j.items.every((i) => i.vd)); A.equal(C.exampleCount(j), j.items.length + 1); } A.ok(C.isBlank(C.newJob('trong', 'BG001', DAY))); });

test('sao lưu rồi khôi phục ra đúng dữ liệu cũ', () => { const s = C.sample(DAY); A.deepEqual(C.restore(JSON.stringify(s)), s); });
test('file khôi phục hỏng: báo lỗi tiếng Việt', () => { for (const x of ['', 'abc', '[]', 'null', '{"jobs":[]}', '{"app":"khac","jobs":[{}]}']) A.throws(() => C.restore(x), /sao lưu/); A.throws(() => C.restore({ app: 'bao-gia-phat-sinh', jobs: [] }), /không có báo giá/); A.throws(() => C.restore({ app: 'bao-gia-phat-sinh', v: 9, jobs: [{}] }), /phiên bản mới/); });
test('file khôi phục có giá trị lạ được làm sạch', () => {
  const s = C.restore({ app: 'bao-gia-phat-sinh', cur: {}, profile: { bin: '1', account: '<b>12 34</b>', name: 5 }, jobs: [{ id: '"><x', number: 'bg/9', status: 'zz', date: '2026-99-99', deposit: 900, rounds: -4, items: [null, { price: 'NaN', qty: -2 }, { price: 1e99, qty: 1e99 }, 'x'], log: [{ kind: 'ngoai', status: 'hack', price: '7' }, 3], paid: [{ amount: -5 }, { amount: 10, due: 'lạ' }], discount: { type: 'phantram', value: 500 } }] }), j = s.jobs[0];
  A.match(j.id, /^[\w-]+$/); A.equal(j.number, 'BG-9'); A.equal(j.status, 'nhap'); A.equal(j.deposit, 100); A.equal(j.rounds, 0); A.equal(j.items.length, 2); A.equal(j.items[0].price, 0); A.equal(j.log[0].status, 'cho'); A.equal(j.paid.length, 1); A.equal(s.profile.account, 'b1234b'); const t = C.totals(j); A.ok(Object.values(t).every((v) => typeof v === 'boolean' || Number.isSafeInteger(v))); A.ok(t.tooBig);
});
test('phiếu phát sinh và tiền của nó vẫn khớp nhau khi mã bị trùng', () => { const s = C.sample(DAY), j = s.jobs[0], e = C.extrasOf(j)[0]; C.addPayment(j, 'ps:' + e.id, 600000, DAY); const two = C.restore({ app: 'bao-gia-phat-sinh', v: 1, jobs: [j, JSON.parse(JSON.stringify(j))] }); two.jobs.forEach((x) => A.equal(C.dues(x)[1].left, 0)); });
test('xóa mẫu chỉ xóa mẫu', () => { const s = C.sample(DAY), mine = C.duplicate(s.jobs[1], 'BG004', DAY); s.jobs.push(mine); s.profile.name = 'Tôi'; const c = C.clearSample(s, DAY); A.deepEqual(c.jobs, [mine]); A.equal(c.profile.name, 'Tôi'); A.equal(c.profile.account, ''); A.equal(c.profile.bin, ''); A.equal(C.clearSample(C.sample(DAY), DAY).jobs.length, 1); });
test('CSV: có BOM, đủ dòng, chặn công thức và dấu phẩy', () => { const s = C.sample(DAY); s.jobs[1].project = '=HYPERLINK("x")'; s.jobs[2].client = 'A, "B"\nC'; const t = C.toCSV(s.jobs); A.ok(t.startsWith('\ufeffSố báo giá,')); A.ok(t.includes(`"'=HYPERLINK(""x"")"`)); A.ok(t.includes('"A, ""B""\nC"')); A.ok(t.includes('BG001,Video giới thiệu quán mùa hè,Quán cà phê Mây Trưa (mẫu),Đang làm,09/12/2026,23/12/2026,5750000,600000,450000,6350000,2300000,4050000,2,3')); });
test('tìm không dấu, nhiều từ', () => { const j = C.sample(DAY).jobs; A.equal(C.search(j, 'may trua')[0].number, 'BG001'); A.equal(C.search(j, 'KHOA web').length, 1); A.equal(C.search(j, '').length, 3); A.equal(C.search(j, 'zzz').length, 0); });
test('500 báo giá tính xong nhanh', () => { const j = Array.from({ length: 500 }, (_, i) => C.duplicate(C.sample(DAY).jobs[0], 'BG' + i, DAY)), t0 = Date.now(); j.forEach((x) => { C.totals(x); C.dues(x); }); C.toCSV(j); A.ok(Date.now() - t0 < 1500); });

test('hoa văn: cùng số cho cùng hình, 500 số cho 500 hình khác nhau', () => { const f = (k) => G.rosettePaths(k, 400, 250).map((p) => p.d).join(''); A.equal(f('BG001'), f('BG001')); const seen = new Set(); for (let i = 1; i <= 500; i++) seen.add(JSON.stringify(G.genes('BG' + i))); A.equal(seen.size, 500); A.notEqual(f('BG001'), f('BG002')); });
test('hoa văn: nằm gọn trong khung và chừa lòng cho con số', () => { for (const k of ['BG001', 'BG077', '', 'Đ', 'x'.repeat(16)]) for (const l of G.rosette(k)) for (const [x, y] of l.pts) { const r = Math.hypot(x, y); A.ok(r <= 1.0001 && r > 0.48, k + ' ' + r); } A.ok(!/NaN|Infinity/.test(decodeURIComponent(G.frameTile('BG001', '#000') + G.ground('BG001', '#000')))); });
test('mã VietQR của khoản thu quét được và đúng nội dung', () => {
  const j = C.sample(DAY).jobs[0]; for (const d of C.dues(j).filter((x) => x.left)) { const s = Q.payload({ bin: '970436', account: '0123456789', amount: d.left, memo: d.memo }), m = Q.matrix(s, 'M'), k = 6, n = (m.length + 8) * k, px = new Uint8ClampedArray(n * n * 4).fill(255); m.forEach((r, y) => r.forEach((on, x) => { if (on) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const i = (((y + 4) * k + a) * n + (x + 4) * k + b) * 4; px[i] = px[i + 1] = px[i + 2] = 0; } })); const got = jsQR(px, n, n); A.equal(got.data, s); A.ok(s.includes('54' + String(d.left).length.toString().padStart(2, '0') + d.left)); A.ok(s.includes(d.memo)); }
});

/* Canvas giả: ghi lại chữ và tọa độ để chắc không chữ nào ra ngoài khung ảnh. */
function fake() { const c = { said: [], font: '', textAlign: 'left', bad: 0, measureText(t) { return { width: [...t].length * parseFloat(/([\d.]+)px/.exec(this.font)[1]) * 0.58 }; }, fillText(t, x, y) { const w = this.measureText(t).width, l = this.textAlign === 'left' ? x : this.textAlign === 'right' ? x - w : x - w / 2; this.said.push({ t, l, r: l + w, y }); } }; const ok = (...a) => { if (!a.every(Number.isFinite)) c.bad++; }; for (const k of ['fillRect', 'strokeRect', 'moveTo', 'lineTo', 'arc', 'translate', 'rotate', 'scale']) c[k] = ok; for (const k of ['beginPath', 'closePath', 'fill', 'stroke', 'save', 'restore']) c[k] = () => {}; return c; }
test('ảnh PNG: chữ nằm trong khung, kể cả tên rất dài và số rất lớn', () => {
  const s = C.sample(DAY), z = C.newJob('web', 'BG-2026-ABCDEFGH', DAY); Object.assign(z, { client: 'Tên khách rất dài '.repeat(9), contact: 'W'.repeat(120), project: 'Dự án '.repeat(33), rounds: 20 }); z.items[0].price = 1e12; z.items[1].name = 'x'.repeat(300); const p = Object.assign({}, s.profile, { name: 'M'.repeat(160), owner: 'N'.repeat(120) });
  const runs = [[1240, (c, h) => P.quote(c, s.jobs[0], s.profile, h)], [1240, (c, h) => P.quote(c, z, p, h)], [1240, (c, h) => P.quote(c, C.newJob('trong', 'BG001', DAY), C.blankProfile(), h)], [1080, (c, h) => P.extra(c, s.jobs[0], C.extrasOf(s.jobs[0])[1], s.profile, h)], [1080, (c, h) => P.pay(c, s.jobs[0], C.dues(s.jobs[0])[1], s.profile, h)]];
  for (const [W, fn] of runs) { const h = fn(fake(), null), c = fake(); A.equal(fn(c, h), h); A.equal(c.bad, 0); for (const x of c.said) if (x.t !== 'MẪU') A.ok(x.l > 40 && x.r < W - 40 && x.y > 40 && x.y < h - 40, JSON.stringify(x)); }
  const c = fake(); P.quote(c, s.jobs[0], s.profile, 2000); const all = c.said.map((x) => x.t).join('\n'); for (const t of ['Số BG001', '6.350.000 đ', 'MẪU', P.NOTE, '4.050.000 đ']) A.ok(all.includes(t), t); const real = fake(); P.pay(real, s.jobs[0], C.dues(s.jobs[0])[1], Object.assign({}, s.profile, { account: '0123456789' }), 1500); A.ok(!real.said.some((x) => x.t === 'MẪU'));
});
test('bản một file trong dist: có đủ mã, không gọi ra mạng', () => {
  const f = path.join(__dirname, '../dist/bao-gia-phat-sinh.html'); A.ok(fs.existsSync(f), 'chạy npm run build trước'); const s = fs.readFileSync(f, 'utf8'); A.ok(s.includes('BaoGiaCore') && s.includes('font/woff2')); A.ok(!/(?:src|href)=["'](?:https?:)?\/\//.test(s)); A.ok(!/url\(["']?https?:/.test(s)); A.ok(!/<script[^>]+src=|<link[^>]+rel="stylesheet"/.test(s)); A.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(s));
});
