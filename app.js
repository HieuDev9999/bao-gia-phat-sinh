/* app.js: giao diện. Mọi phép tính nằm trong core.js, hoa văn trong guilloche.js, ảnh PNG trong paper.js. */
(function () {
  'use strict';
  const C = window.BaoGiaCore, G = window.Guilloche, P = window.Paper, Q = window.VietQR, M = window.Motion;
  const KEY = 'bao-gia-phat-sinh', extrasBox = document.getElementById('extrasBlock'), $ = (id) => document.getElementById(id), vnd = C.vnd, fmt = C.fmt;

  /* ---------- Dựng phần tử: chữ người dùng luôn đi qua textContent ---------- */
  function h(tag, attrs, ...kids) {
    const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div'); if (cls.length) e.className = cls.join(' ');
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
    kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); }); return e;
  }
  const raw = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
  const ICON = { plus: 'M10 4v12M4 10h12', x: 'm5 5 10 10M15 5 5 15', check: 'm4 10.5 4 4 8-9', send: 'M17 3 9 11M17 3l-5 14-3-6-6-3z', print: 'M5.5 8V3h9v5M5.5 14H3V8h14v6h-2.5M5.5 11.5h9V17h-9z', copy: 'M7 7h9.5v9.5H7zM13 7V3.5H3.5V13H7', trash: 'M4 6h12M8 6V3.5h4V6M5.5 6l.8 10.5h7.4L14.5 6M8.5 9v4.5M11.5 9v4.5', edit: 'M4 16h3l9-9-3-3-9 9zM11 6l3 3', punch: 'M10 3v8M6.5 7.5 10 11l3.5-3.5M4 16.5h4a2 2 0 0 1 4 0h4', open: 'M5 9V6.5a5 5 0 0 1 9.5-2M4 9h12v8H4z', turn: 'M4 8h9a3.5 3.5 0 0 1 0 7H8M7 5 4 8l3 3' };
  const icon = (n) => raw(`<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[n]}"/></svg>`);
  const btn = (cls, label, on, ic, extra) => h('button.btn' + cls, Object.assign({ type: 'button', onclick: on }, extra), ic && icon(ic), h('span', null, label));

  /* ---------- Trạng thái ---------- */
  let state, refs = {}, saveT = 0;
  function load() { try { const s = localStorage.getItem(KEY); if (s) return C.restore(s); } catch (e) { /* bộ nhớ hỏng hoặc bị chặn: dùng dữ liệu mẫu */ } return C.sample(); }
  function saveNow() { clearTimeout(saveT); saveT = 0; try { localStorage.setItem(KEY, JSON.stringify(state)); $('storeWarn').hidden = true; } catch (e) { $('storeWarn').hidden = false; } }
  function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 150); }
  const job = () => state.jobs.find((j) => j.id === state.cur) || state.jobs[0];
  const locked = () => job().status === 'chot';
  const narrow = () => window.innerWidth < 1040;
  const words = (n) => C.docTien(n, { nam: state.profile.nam });

  /* ---------- Báo ngắn, có nút hoàn tác ---------- */
  function toast(msg, undo) {
    const box = $('toasts'); (document.querySelector('dialog[open]') || document.body).append(box); [...box.children].slice(0, -1).forEach((t) => t.remove()); let timer;
    const close = () => { clearTimeout(timer); if (!t.isConnected) return; const a = M.run(t, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 12px' }], { duration: 160, fill: 'forwards' }); a.finished.then(() => t.remove(), () => t.remove()); };
    const t = h('div.toast', null, h('span', null, msg), undo && h('button.link', { type: 'button', onclick: () => { undo(); clearTimeout(timer); t.remove(); } }, 'Hoàn tác'));
    box.append(t); M.run(t, [{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }], { duration: 320 }); timer = setTimeout(close, undo ? 9000 : 4500);
  }
  function showErr(el, msg, focus) { el.textContent = msg || ''; el.hidden = !msg; if (msg) { M.run(el, [{ translate: '-5px 0' }, { translate: '4px 0' }, { translate: '0 0' }], { duration: 220 }); if (focus) focus.focus(); } }

  /* ---------- Hộp thoại ---------- */
  function openDlg(d) {
    if (d.open) return; if ($('toasts').children.length) d.append($('toasts')); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    const inn = d.firstElementChild, from = d.classList.contains('book') ? '-48px 0' : narrow() ? '0 64px' : '0 22px'; M.run(inn, [{ opacity: 0, translate: from }, { opacity: 1, translate: '0 0' }], { duration: 380 });
  }
  const closeDlg = (d) => { if (!d.open) return; if (d.close) d.close(); else d.removeAttribute('open'); };
  document.querySelectorAll('dialog').forEach((d) => { d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) closeDlg(d); }); d.addEventListener('close', () => { if (d.contains($('toasts'))) document.body.append($('toasts')); }); });

  /* ---------- Ô sửa tại chỗ trên tờ giấy ---------- */
  function area(label, value, cls, opt, on) {
    const t = h('textarea', { rows: 1, 'aria-label': label, placeholder: opt.ph || '', maxlength: opt.max || 300, spellcheck: 'false', readonly: locked() });
    const w = h('span.grow' + cls, { 'data-v': value }, t); t.value = value; if (!value) w.dataset.v = opt.ph || '';
    t.addEventListener('input', () => { if (!opt.multi && /\n/.test(t.value)) { const at = t.selectionStart; t.value = t.value.replace(/\n+/g, ' '); try { t.setSelectionRange(at, at); } catch (e) { /* bỏ qua */ } } w.dataset.v = t.value || opt.ph || ''; on(t.value); save(); refresh(); });
    if (!opt.multi) t.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (opt.enter) opt.enter(); else t.blur(); } }); return w;
  }
  function input(label, value, cls, opt, on) { const i = h('input' + cls, Object.assign({ 'aria-label': label, value, readonly: locked(), autocomplete: 'off' }, opt)); i.addEventListener('input', () => { on(i.value, i); save(); refresh(); }); return i; }
  const mark = (i, ok) => { i.classList.toggle('bad', !ok); if (ok) i.removeAttribute('aria-invalid'); else i.setAttribute('aria-invalid', 'true'); };
  /** Ô tiền: gõ 1500000, 500k hay 1tr5 đều được; số thuần thì chấm hàng nghìn ngay khi gõ. */
  function live(i) {
    if (!/^[\d.]+$/.test(i.value)) return; const digits = i.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); if (!digits || digits.length > 13) return;
    const right = i.value.slice(i.selectionStart == null ? i.value.length : i.selectionStart).replace(/\D/g, '').length, s = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); if (s === i.value) return;
    i.value = s; let p = s.length, k = right; while (p > 0 && k > 0) { p--; if (s[p] !== '.') k--; } if (document.activeElement === i) try { i.setSelectionRange(p, p); } catch (e) { /* bỏ qua */ }
  }
  function money(label, value, cls, on, opt) {
    const i = input(label, value ? fmt(value) : '', cls, Object.assign({ inputmode: 'text', placeholder: '0', maxlength: 24 }, opt), (v) => { live(i); const n = i.value.trim() ? C.parseMoney(i.value) : 0; mark(i, n != null); if (n != null) on(n); sheetErr(n == null ? 'Không đọc được số tiền. Gõ kiểu 1.500.000, 500k hoặc 1tr5.' : ''); });
    i.addEventListener('blur', () => { const n = i.value.trim() ? C.parseMoney(i.value) : 0; if (n != null) i.value = n ? fmt(n) : ''; }); return i;
  }
  const sheetErr = (m) => { if (refs.err) { refs.err.textContent = m; refs.err.hidden = !m; } };

  /* ---------- Hoa văn ---------- */
  let roseT = 0;
  function paintPattern(draw) {
    const j = job(), s = $('sheet'); s.style.setProperty('--frame-img', `url("${G.frameTile(j.number, '#0e4633')}")`); s.style.setProperty('--ground', `url("${G.ground(j.number, 'rgba(31,122,120,.2)')}")`);
    const svg = raw(`<svg class="rose" viewBox="-20 -20 4040 2540" aria-hidden="true" fill="none">${G.rosettePaths(j.number, 400, 250).map((p) => `<path class="${p.band}" pathLength="1" d="${p.d}"/>`).join('')}</svg>`);
    refs.rose.replaceChildren(svg);
    if (draw && !M.reduced) svg.querySelectorAll('path').forEach((p, i, all) => M.run(p, [{ strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: 0.05 }, { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 }], { duration: 560, delay: (i / all.length) * 340, easing: 'cubic-bezier(.45,0,.2,1)' }));
  }

  /* ---------- Tờ báo giá ---------- */
  function renderSheet(how) {
    const j = job(), pr = state.profile, lock = locked(); refs = { lines: new Map() };
    const s = $('sheet'); s.classList.toggle('locked', lock); s.setAttribute('aria-label', 'Tờ báo giá ' + j.number);
    refs.err = h('p.err.sheet-err', { role: 'alert', hidden: true }); refs.rose = h('div.rose-box'); refs.total = h('output.total', { 'aria-live': 'off', 'data-v': C.totals(j).total }); refs.totalLabel = h('span.total-l');
    const num = input('Số báo giá', j.number, '.serial', { maxlength: 16, spellcheck: 'false', size: 8 }, (v, i) => {
      const n = C.cleanNumber(v), dup = state.jobs.some((x) => x !== j && x.number === n); mark(i, !!n && !dup); sheetErr(!n ? 'Số báo giá cần ít nhất một chữ hoặc số.' : dup ? `Số ${n} đã dùng cho báo giá khác. Đổi sang số khác để không nhầm khi khách chuyển khoản.` : '');
      if (!n || dup) return; j.number = n; clearTimeout(roseT); roseT = setTimeout(() => { if (job() === j) paintPattern(true); }, 260); });
    num.addEventListener('blur', () => { num.value = j.number; mark(num, true); sheetErr(''); });
    const date = (l, k) => h('label.date', null, h('span', null, l), input(l, j[k], '', { type: 'date' }, (v) => { j[k] = C.isDate(v) ? v : k === 'date' ? j.date : ''; }));
    refs.expired = h('p.expired', { hidden: true }, 'Báo giá đã quá ngày hiệu lực.');
    refs.stamp = h('div.stamp', { hidden: !lock }, h('b', null, 'ĐÃ CHỐT'), h('span', null, C.showDate(j.agreed)));
    const top = h('header.s-top', null,
      h('div.s-from', null, area('Tên bên báo giá', pr.name, '.f-name', { ph: 'Tên bạn hoặc xưởng', max: 160 }, (v) => { pr.name = v; }), area('Liên hệ của bạn', pr.contact, '.f-contact', { ph: 'Điện thoại hoặc email', max: 200 }, (v) => { pr.contact = v; })),
      h('div.s-no', null, h('label', null, h('span', null, 'Số'), num), date('Ngày lập', 'date'), date('Có giá trị đến', 'until'), refs.expired));
    const hero = h('div.s-hero', null,
      h('div.s-title', null, h('h2', null, 'BÁO GIÁ'), area('Tên dự án', j.project, '.f-project', { ph: 'Tên dự án', max: 200 }, (v) => { j.project = v; }),
        h('div.s-client', null, h('span.k', null, 'Khách hàng'), area('Tên khách hàng', j.client, '.f-client', { ph: 'Tên khách hoặc cửa hàng', max: 160 }, (v) => { j.client = v; }), h('span.k', null, 'Người liên hệ'), area('Người liên hệ', j.contact, '.f-person', { ph: 'chị Lan', max: 120 }, (v) => { j.contact = v; }))),
      h('div.cart', null, refs.rose, h('div.cart-in', null, refs.totalLabel, refs.total), refs.stamp));
    refs.strip = h('section.strip', { 'aria-label': 'Vòng sửa' }); refs.slot = h('div.extras-slot');
    refs.items = h('ul.items'); j.items.forEach((i) => refs.items.append(itemRow(i)));
    const table = h('section.table', { 'aria-label': 'Hạng mục' }, h('div.t-head', { 'aria-hidden': 'true' }, h('span', null, 'Hạng mục'), h('span.r', null, 'SL'), h('span', null, 'Đơn vị'), h('span.r', null, 'Đơn giá'), h('span.r', null, 'Thành tiền')), refs.items,
      h('p.empty', { hidden: true }, 'Chưa có hạng mục nào. Thêm việc bạn sẽ làm để tính tiền.'), h('button.add', { type: 'button', onclick: addItem }, icon('plus'), 'Thêm hạng mục'));
    refs.empty = table.querySelector('.empty');
    const row = (l, v, cls) => h('div.sum' + (cls || ''), null, h('span', null, l), v);
    refs.sub = h('span'); refs.discAmt = h('span.disc-amt');
    const disc = input('Giảm giá, theo phần trăm hoặc số tiền', C.showDiscount(j.discount), '.f-disc', { placeholder: '10% hoặc 500k', maxlength: 20 }, (v, i) => { const d = C.parseDiscount(v); mark(i, !!d); if (d) j.discount = d; sheetErr(d ? '' : 'Giảm giá: gõ phần trăm như 10%, hoặc số tiền như 500.000.'); });
    disc.addEventListener('blur', () => { disc.value = C.showDiscount(j.discount); mark(disc, true); });
    refs.ex = h('div.ex-lines'); refs.sum = h('strong'); refs.sumL = h('span'); refs.words = h('p.words');
    const sums = h('section.sums', { 'aria-label': 'Tổng tiền' }, refs.words, h('div.sum-box', null, row('Cộng', refs.sub, '.s-sub'), h('div.sum.s-disc', { hidden: lock && !j.discount.value }, h('span', null, 'Giảm giá'), h('span.disc', null, disc, refs.discAmt)), refs.ex, h('div.sum.grand', null, refs.sumL, refs.sum)));
    refs.dep = h('strong');
    const depIn = input('Phần trăm đặt cọc', String(j.deposit || ''), '.f-dep', { inputmode: 'numeric', maxlength: 3, placeholder: '0' }, (v, i) => { const n = v.trim() ? Number(v) : 0, ok = Number.isInteger(n) && n >= 0 && n <= 100; mark(i, ok); if (ok) j.deposit = n; sheetErr(ok ? '' : 'Phần trăm cọc là số từ 0 đến 100.'); });
    const foot = h('section.s-foot', null, h('div.dep', null, h('span', null, 'Đặt cọc'), h('span.dep-in', null, depIn, '%'), refs.dep),
      h('div.terms', { hidden: lock && !j.terms }, h('h3', null, 'Điều khoản'), area('Điều khoản', j.terms, '.f-terms', { ph: 'Ghi điều kiện làm việc, bàn giao, thanh toán', multi: true, max: 4000 }, (v) => { j.terms = v; })));
    const end = h('footer.s-end', null, h('p', null, P.NOTE), h('span.serial2', { 'aria-hidden': 'true' }, j.number)); refs.serial2 = end.lastChild;
    s.replaceChildren(top, h('div.swell'), refs.err, hero, refs.strip, refs.slot, table, sums, h('div.swell'), foot, end);
    renderStrip(); placeExtras(); paintPattern(how); refresh(true);
    if (how === 'swap') M.run(s, [{ opacity: 0, transform: 'translate(54px,-10px) rotate(1.1deg)' }, { opacity: 1, transform: 'none' }], { duration: 460 });
    if (how === 'load') M.run(s, [{ opacity: 0, transform: 'translateY(30px) rotate(-.5deg)' }, { opacity: 1, transform: 'none' }], { duration: 520 });
  }
  function itemRow(i) {
    const j = job(), out = h('output.i-total', { 'aria-live': 'off' }), vd = h('span.vd', { hidden: !i.vd }, 'giá ví dụ');
    const qty = input('Số lượng', C.fmtQty(i.qty), '.i-qty', { inputmode: 'decimal', maxlength: 9 }, (v, el) => { const n = v.trim() ? C.parseQty(v) : 0; mark(el, n != null); if (n != null) i.qty = n; sheetErr(n == null ? 'Số lượng là một số, ví dụ 2 hoặc 1,5.' : ''); });
    const price = money('Đơn giá', i.price, '.i-price', (n) => { const moved = n !== i.price; i.price = n; if (i.vd && moved) { i.vd = false; vd.hidden = true; } });
    const li = h('li.item', { 'data-flip': i.id, 'data-id': i.id }, area('Tên hạng mục', i.name, '.i-name', { ph: 'Việc bạn sẽ làm', enter: () => addItem(i) }, (v) => { i.name = v; }), h('span.i-q', null, qty, h('span.times', { 'aria-hidden': 'true' }, '×')), input('Đơn vị', i.unit, '.i-unit', { placeholder: 'đơn vị', maxlength: 40 }, (v) => { i.unit = v; }), h('span.i-p', null, price, vd), out,
      h('button.icon-btn.i-del', { type: 'button', 'aria-label': 'Xóa hạng mục này', title: 'Xóa hạng mục', onclick: () => { const at = j.items.indexOf(i); if (at < 0) return; change(() => { j.items.splice(at, 1); li.remove(); }); toast('Đã xóa ' + (i.name ? `“${short(i.name)}”` : 'một hạng mục') + '.', () => { j.items.splice(Math.min(at, j.items.length), 0, i); save(); if (job() === j) renderSheet(); }); } }, icon('x')));
    refs.lines.set(i.id, out); return li;
  }
  const short = (s) => (s.length > 34 ? s.slice(0, 32).trim() + '…' : s);
  function change(fn) { M.flip(refs.items, fn, { duration: 340 }); save(); refresh(); }
  function addItem(after) {
    const j = job(); if (locked()) return; if (j.items.length >= C.MAX_ITEMS) { sheetErr(`Một báo giá chứa tối đa ${C.MAX_ITEMS} hạng mục. Hãy gộp bớt hoặc tách thành hai báo giá.`); return; }
    const i = C.item('', 1, '', 0), at = after && after.id ? j.items.indexOf(after) + 1 : j.items.length, li = itemRow(i); change(() => { j.items.splice(at, 0, i); refs.items.insertBefore(li, refs.items.children[at] || null); }); li.querySelector('textarea').focus();
  }

  /** Cập nhật mọi con số suy ra, không dựng lại ô nhập nên không mất con trỏ. */
  function refresh(first) {
    const j = job(), t = C.totals(j); j.items.forEach((i) => { const o = refs.lines.get(i.id); if (o) o.textContent = fmt(C.lineTotal(i)); });
    refs.totalLabel.textContent = t.extras ? 'Tổng hiện tại' : 'Tổng cộng'; const long = vnd(t.total).length; refs.total.dataset.size = long > 17 ? 's' : long > 13 ? 'm' : 'l';
    if (first) { refs.total.dataset.v = t.total; refs.total.textContent = vnd(t.total); } else M.count(refs.total, t.total, vnd, 520);
    refs.sub.textContent = fmt(t.subtotal); refs.sub.parentNode.hidden = !t.discount && locked(); refs.discAmt.textContent = t.discount ? '-' + fmt(t.discount) : '';
    refs.sumL.textContent = t.extras ? 'Tổng hiện tại' : 'Tổng cộng'; refs.sum.textContent = vnd(t.total); refs.words.textContent = `Bằng chữ: ${words(t.total)}.`; refs.dep.textContent = t.deposit ? vnd(t.deposit) : 'không cần cọc'; refs.empty.hidden = j.items.length > 0; refs.serial2.textContent = j.number;
    refs.ex.replaceChildren(...(t.extras ? [h('div.sum', null, h('span', null, 'Giá báo ban đầu'), h('span', null, fmt(t.quote))), ...C.extrasOf(j).filter((e) => e.status === 'duyet').map((e) => h('div.sum', null, h('span', null, 'Phát sinh PS' + e.no), h('span', null, '+' + fmt(e.price))))] : []));
    refs.expired.hidden = !(j.status === 'nhap' && j.until && j.until < C.today()); if (t.tooBig) sheetErr('Tổng quá lớn, công cụ chỉ tính tới 9.999 tỷ đồng. Kiểm tra lại số lượng và đơn giá.');
    renderSide(first);
  }

  /* ---------- Dải vòng sửa ---------- */
  function renderStrip() {
    const j = job(), used = C.includedLog(j), n = Math.max(j.rounds, used.length), lock = locked(), left = C.roundsLeft(j);
    const grow = (i) => { i.style.setProperty('--n', Math.max(3, i.value.length)); return i; }, vdx = h('span.vd', { hidden: !j.extraVd || lock }, 'giá ví dụ'), rounds = input('Số vòng sửa đã gồm', String(j.rounds), '.f-rounds', { inputmode: 'numeric', maxlength: 2 }, (v, i) => { const k = v.trim() ? Number(v) : 0, ok = Number.isInteger(k) && k >= 0 && k <= C.MAX_ROUNDS; mark(i, ok); sheetErr(ok ? '' : `Số vòng sửa từ 0 đến ${C.MAX_ROUNDS}.`); if (ok) { j.rounds = k; holes(); } });
    const ol = h('ol.holes');
    function holes() {
      const m = Math.max(j.rounds, used.length), next = lock && C.roundsLeft(j) > 0 ? used.length : -1;
      ol.replaceChildren(...Array.from({ length: m }, (_, i) => { const e = lock ? used[i] : null, disc = h('span.hole', null, h('span.num', null, i + 1), h('span.cut'));
        const cell = i === next ? h('button.hole-b', { type: 'button', 'aria-label': `Bấm lỗ vòng sửa ${i + 1}`, onclick: () => openAsk() }, disc) : disc;
        return h('li' + (e ? '.used' : '') + (i === next ? '.next' : ''), null, cell, h('span.when', null, e ? C.showDate(e.date).slice(0, 5) : i === next ? 'bấm' : 'còn'), e && h('span.vh', null, `Vòng ${i + 1} đã dùng: ${e.ask}`)); }));
    }
    holes(); refs.holes = ol;
    const exIn = grow(money('Giá mỗi vòng thêm', j.extraPrice, '.f-extra', (v) => { if (v !== j.extraPrice) { j.extraVd = false; vdx.hidden = true; } j.extraPrice = v; })); ['input', 'blur'].forEach((ev) => exIn.addEventListener(ev, () => grow(exIn)));
    refs.stub = h('div.stub', null, h('span.stub-t', null, 'Vòng thêm'), h('span.stub-p', null, exIn, h('i', null, 'đ')), vdx);
    refs.strip.replaceChildren(h('div.strip-l', null, h('h3', null, 'Vòng sửa'), h('p', null, ...(lock ? [n ? (left ? `Còn ${left} trong ${j.rounds} vòng` : `Đã dùng hết ${j.rounds} vòng`) : 'Không gồm vòng nào'] : [h('span', null, 'Đã gồm'), rounds, h('span', null, 'vòng')]))), n || !lock ? ol : h('p.no-round', null, 'Mỗi lần sửa đều tính phát sinh'), refs.stub);
  }
  /** Lỗ vừa bấm: đầu bấm ấn xuống, lỗ mở, mẩu giấy rơi. DOM đã ở trạng thái cuối, đây chỉ là chuyển động. */
  function punch(idx) {
    const li = refs.holes.children[idx]; if (!li || M.reduced) return; see(refs.strip); const cut = li.querySelector('.cut'), r = li.querySelector('.hole').getBoundingClientRect(), fx = $('fx'), HIT = 190;
    const head = h('div.fx-head'), chad = h('div.fx-chad', null, h('span', null, idx + 1)); [head, chad].forEach((e) => { e.style.left = r.left + 'px'; e.style.top = r.top + 'px'; e.style.width = r.width + 'px'; e.style.height = r.height + 'px'; }); fx.append(chad, head);
    M.run(head, [{ transform: 'translateY(-84px) scale(1.12)', opacity: 0 }, { transform: 'translateY(-70px) scale(1.12)', opacity: 1, offset: 0.2, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translateY(0) scale(.96)', opacity: 1, offset: 0.42 }, { transform: 'translateY(2px) scale(.94)', opacity: 1, offset: 0.55, easing: 'cubic-bezier(.3,0,.3,1)' }, { transform: 'translateY(-80px) scale(1.1)', opacity: 0 }], { duration: 460, easing: 'linear' }).finished.then(() => head.remove(), () => head.remove());
    M.run(refs.strip, [{ transform: 'none' }, { transform: 'translateY(3px) scaleY(.985)', offset: 0.35 }, { transform: 'none' }], { duration: 260, delay: HIT - 40, easing: 'ease-out', fill: 'none' });
    M.run(cut, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(71% at 50% 50%)' }], { duration: 110, delay: HIT, easing: 'ease-out' });
    const fall = [], vx = 26 + Math.random() * 34, spin = 420 + Math.random() * 260; for (let k = 0; k <= 14; k++) { const u = k / 14; fall.push({ offset: u, opacity: u > 0.86 ? (1 - u) / 0.14 : 1, transform: `translate(${(vx * u + 7 * Math.sin(u * 9)).toFixed(1)}px,${(-26 * u + 330 * u * u).toFixed(1)}px) rotate(${(spin * u).toFixed(0)}deg) scaleY(${(1 - 0.75 * Math.abs(Math.sin(u * 7))).toFixed(2)}) scale(${(0.92 - 0.2 * u).toFixed(2)})` }); }
    M.run(chad, fall, { duration: 940, delay: HIT + 60, easing: 'linear' }).finished.then(() => chad.remove(), () => chad.remove());
    try { if (navigator.vibrate) navigator.vibrate(14); } catch (e) { /* bỏ qua */ }
  }
  /** Phiếu phát sinh xé ra khỏi cuống vé rồi trượt về chỗ của nó. */
  function tear(id) {
    if (M.reduced) return; if (narrow()) see(refs.strip); const el = document.querySelector(`.coupon[data-id="${id}"]`); if (!el) return; const a = refs.stub.getBoundingClientRect(), b = el.getBoundingClientRect(), s = b.width ? Math.min(1, Math.max(0.35, a.width / b.width)) : 1, dx = a.left - b.left, dy = a.top - b.top;
    el.style.zIndex = 5; el.style.transformOrigin = '0 0'; const at = (x, y, rot, k) => `translate(${x}px,${y}px) rotate(${rot}deg) scale(${k})`;
    M.run(el, [{ transform: at(dx, dy, 0, s), opacity: 0 }, { transform: at(dx, dy, 0, s), opacity: 1, offset: 0.06 }, { transform: at(dx + 6, dy + 5, 5, s), offset: 0.24, easing: 'cubic-bezier(.5,0,.2,1)' }, { transform: at(dx * 0.45, dy * 0.45 - 20, 7, (1 + s) / 2), offset: 0.55, easing: 'cubic-bezier(.2,.6,.2,1)' }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'ease-in-out' }).finished.then(() => { el.style.zIndex = el.style.transformOrigin = ''; }, () => {});
    M.run(refs.stub, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], { duration: 320, delay: 340, easing: M.ease.out });
    document.querySelectorAll('.coupon').forEach((c) => { if (c !== el) M.run(c, [{ transform: `translateY(${-b.height - 12}px)` }, { transform: 'none' }], { duration: 420, delay: 120, easing: M.ease.soft }); });
    try { if (navigator.vibrate) navigator.vibrate([10, 40, 10]); } catch (e) { /* bỏ qua */ }
  }
  function see(el) { const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > window.innerHeight - 90) el.scrollIntoView({ block: 'center' }); }

  /* ---------- Cột theo dõi ---------- */
  function placeExtras() { const b = extrasBox, want = narrow() ? refs.slot : $('side'); if (b.parentNode !== want) { if (want === refs.slot) want.append(b); else $('duesBlock').before(b); } }
  function renderSide(first) {
    const j = job(), t = C.totals(j), lock = locked(); renderOwed(j, t, lock, first); renderExtras(j, lock); renderDues(j, lock); renderRounds(j, lock); renderTail(j, lock); renderDock(j, t, lock); $('bookCount').textContent = state.jobs.length; $('notice').hidden = !state.jobs.some((x) => x.sample);
  }
  function renderOwed(j, t, lock, first) {
    const box = $('owed'); let n = box.querySelector('output'); const v = lock ? t.owed : t.total, key = j.id + lock;
    if (!n || box.dataset.k !== key || first) { n = h('output', { 'data-v': v }, vnd(v)); n.dataset.v = v; box.dataset.k = key; } else M.count(n, v, vnd, 620);
    n.dataset.size = vnd(v).length > 17 ? 's' : 'l'; const pct = t.total ? Math.min(1, t.received / t.total) : 0, old = box.querySelector('.meter i'), was = old ? Number(old.dataset.p) : pct, bar = h('i', { 'data-p': pct }); bar.style.transform = `scaleX(${pct})`;
    const note = lock ? [h('div.meter', { role: 'img', 'aria-label': `Đã nhận ${Math.round(pct * 100)} phần trăm` }, bar), h('p.owed-n', null, h('span', null, `Đã nhận ${vnd(t.received)}`), h('span', null, `Tổng ${vnd(t.total)}`))] : [h('p.owed-n', null, h('span', null, t.deposit ? `Cọc ${j.deposit}% là ${vnd(t.deposit)}` : 'Chưa đặt mức cọc'))];
    const main = lock ? [btn('.solid.big', 'Khách yêu cầu sửa', () => openAsk(), 'punch', { id: 'askBtn' }), btn('.line', 'Gửi tổng hợp', sendQuote, 'send', { id: 'sendBtn' }), btn('.line', 'In / lưu PDF', doPrint, 'print')]
      : [btn('.solid.big', 'Gửi báo giá cho khách', sendQuote, 'send', { id: 'sendBtn' }), btn('.line', 'Khách đã đồng ý', agree, 'check', { id: 'agreeBtn' }), btn('.line', 'In / lưu PDF', doPrint, 'print')];
    const err = box.querySelector('.err') || h('p.err', { id: 'sideErr', role: 'alert', hidden: true }); if (box.dataset.j !== j.id) { err.hidden = true; box.dataset.j = j.id; }
    box.replaceChildren(h('h2', null, lock ? (t.credit ? 'Khách trả dư ' + vnd(t.credit) : t.owed ? 'Khách còn phải trả' : t.total ? 'Đã thu đủ' : 'Khách còn phải trả') : 'Giá trị báo giá'), n, ...note, t.pending ? h('p.pend', null, `Chờ khách duyệt thêm ${vnd(t.pending)}, chưa cộng vào tổng.`) : '', h('div.acts', null, ...main), err);
    if (was !== pct) M.run(bar, [{ transform: `scaleX(${was})` }, { transform: `scaleX(${pct})` }], { duration: 640 });
  }
  function renderExtras(j, lock) {
    const box = extrasBox, list = C.extrasOf(j).slice().sort((a, b) => b.no - a.no); box.hidden = !lock && !list.length; if (box.hidden) { box.replaceChildren(); return; }
    box.replaceChildren(h('div.block-h', null, h('h2', null, 'Phát sinh'), list.length ? h('span', null, `${list.length} phiếu`) : ''), list.length ? h('ul.coupons', null, list.map((e) => coupon(j, e))) : h('p.hint', null, C.roundsLeft(j) ? 'Hết vòng sửa hoặc có việc mới thì phiếu phát sinh hiện ở đây.' : 'Đã hết vòng sửa. Yêu cầu tiếp theo sẽ thành phiếu phát sinh.'));
  }
  function coupon(j, e) {
    const set = (st) => () => { const old = e.status; C.setStatus(j, e.id, st); save(); renderStrip(); refresh(); if (st !== 'cho') { const s = document.querySelector(`.coupon[data-id="${e.id}"] .c-stamp`); M.run(s, [{ transform: 'rotate(-4deg) scale(2.1)', opacity: 0 }, { transform: 'rotate(-7deg) scale(.94)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-7deg) scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.5,0,.7,.4)' }); }
      toast(`PS${e.no}: ${C.STATUS[st].toLowerCase()}.${st === 'duyet' ? ' Đã cộng vào tổng.' : ''}`, () => { e.status = old; save(); if (job() === j) refresh(); }); };
    const acts = e.status === 'cho' ? [btn('.ink', 'Gửi tin nhắn xin duyệt', () => sendExtra(j, e), 'send', { 'data-act': 'send' }), h('div.row', null, btn('.line-ink', 'Khách duyệt', set('duyet'), 'check', { 'data-act': 'ok' }), btn('.line-ink', 'Không đồng ý', set('tuchoi'), 'x', { 'data-act': 'no' }))]
      : [h('div.row.end', null, h('button.link', { type: 'button', onclick: () => sendExtra(j, e) }, 'Xem tin nhắn'), h('button.link', { type: 'button', 'data-act': 'wait', onclick: set('cho') }, 'Đổi về chờ duyệt'))];
    return h('li.coupon', { 'data-id': e.id, 'data-status': e.status }, h('div.c-top', null, h('div', null, h('span.c-name', null, 'PHÁT SINH'), h('b.c-no', null, 'PS' + e.no)), h('strong.c-price', null, vnd(e.price))), h('p.c-ask', null, e.ask), h('p.c-meta', null, `${e.kind === 'vong' ? 'Vòng sửa thêm' : 'Việc mới'}, ${C.showDate(e.date)}`), h('p.c-stamp', null, C.STATUS[e.status]), ...acts,
      h('div.c-tools', null, h('button.icon-btn', { type: 'button', 'aria-label': `Sửa PS${e.no}`, title: 'Sửa', onclick: () => openAsk(e) }, icon('edit')), h('button.icon-btn', { type: 'button', 'aria-label': `Xóa PS${e.no}`, title: 'Xóa', onclick: () => dropLog(j, e) }, icon('trash'))));
  }
  function dropLog(j, e) { const at = j.log.indexOf(e); if (at < 0) return; j.log.splice(at, 1); save(); renderStrip(); refresh(); toast(C.includedLog({ log: [e] }).length ? 'Đã xóa vòng sửa, trả lại một vòng.' : `Đã xóa PS${e.no}.`, () => { j.log.splice(Math.min(at, j.log.length), 0, e); save(); if (job() === j) { renderStrip(); refresh(); } }); }

  function qrBox(d) {
    const p = state.profile; if (!P.canPay(p)) return h('button.no-qr', { type: 'button', onclick: openBank }, 'Thêm tài khoản nhận tiền để tạo mã VietQR');
    try { const box = h('div.qr', null, raw(Q.svg(Q.payload({ bin: p.bin, account: p.account, amount: d.left, memo: d.memo }), { title: 'Mã VietQR', dark: '#0b2e22' }))); if (C.isFakeAccount(p.account)) box.append(h('b.mau', null, 'MẪU')); return box; } catch (e) { return h('button.no-qr', { type: 'button', onclick: openBank }, e.message + '. Bấm để sửa thông tin nhận tiền.'); }
  }
  function renderDues(j, lock) {
    const box = $('duesBlock'); box.hidden = !lock; if (!lock) { box.replaceChildren(); return; } const list = C.dues(j), next = list.find((d) => d.left > 0), p = state.profile;
    box.replaceChildren(h('div.block-h', null, h('h2', null, 'Thu tiền')), list.length ? h('ul.dues', null, list.map((d) => {
      const last = j.paid.filter((x) => x.due === d.key).pop(), paidAll = d.left === 0, err = h('p.err', { role: 'alert', hidden: true });
      const amt = h('input', { inputmode: 'text', 'aria-label': 'Số tiền đã nhận cho ' + d.label, value: fmt(d.left), autocomplete: 'off', maxlength: 24, oninput: (ev) => live(ev.target) });
      const take = (ev) => { if (ev) ev.preventDefault(); const n = C.parseMoney(amt.value); try { const pay = C.addPayment(j, d.key, n == null ? 0 : n); save(); refresh(); toast(`Đã ghi nhận ${vnd(n)}.`, () => { j.paid = j.paid.filter((x) => x.id !== pay.id); save(); if (job() === j) refresh(); }); } catch (x) { showErr(err, x.message, amt); } };
      return h('li.due' + (paidAll ? '.done' : '') + (d === next ? '.now' : ''), { 'data-key': d.key }, h('div.d-top', null, h('div', null, h('strong', null, d.label), h('code', null, d.memo)), h('div.d-amt', null, h('b', null, vnd(paidAll ? d.amount : d.left)), h('span', null, paidAll ? (last ? 'Đã nhận ' + C.showDate(last.date) : 'Đã nhận đủ') : d.got ? `đã nhận ${fmt(d.got)}` : 'chưa nhận'))),
        paidAll ? (last ? h('button.link', { type: 'button', onclick: () => { const at = j.paid.indexOf(last); j.paid.splice(at, 1); save(); refresh(); toast('Đã bỏ khoản vừa ghi.', () => { j.paid.push(last); save(); if (job() === j) refresh(); }); } }, 'Bỏ ghi nhận') : '')
          : [d === next && h('div.d-qr', null, qrBox(d), h('p', null, ...(P.canPay(p) ? [h('b', null, P.bankName(p.bin)), h('br'), p.account, h('br'), h('span', null, 'Quét để chuyển đúng số tiền và nội dung.')] : ['Khách quét mã là có sẵn số tiền và nội dung chuyển khoản.']))), h('form.d-form', { onsubmit: take, novalidate: true }, amt, h('button.btn.ink', { type: 'submit', 'data-act': 'paid' }, 'Đã nhận')), err, h('button.link', { type: 'button', 'data-act': 'ask-pay', onclick: () => sendPay(j, d) }, 'Gửi thông tin chuyển khoản')]);
    })) : h('p.hint', null, 'Báo giá đang 0 đ nên chưa có khoản nào cần thu.'));
  }
  function renderRounds(j, lock) {
    const box = $('roundsBlock'), list = C.includedLog(j); box.hidden = !list.length; box.replaceChildren(...(list.length ? [h('div.block-h', null, h('h2', null, 'Vòng sửa đã dùng'), h('span', null, `${list.length} trong ${j.rounds}`)), h('ol.log', null, list.map((e, i) => h('li', { 'data-id': e.id }, h('div', null, h('b', null, `Vòng ${i + 1}`), h('time', { datetime: e.date }, C.showDate(e.date))), h('p', null, e.ask),
      h('div.row.end', null, h('button.link', { type: 'button', 'data-act': 'to-extra', onclick: () => { const keep = JSON.stringify(e); C.toExtra(j, e.id); save(); renderStrip(); refresh(); tear(e.id); toast(`Đã chuyển thành PS${e.no}, trả lại một vòng sửa.`, () => { Object.keys(e).forEach((k) => delete e[k]); Object.assign(e, JSON.parse(keep)); save(); if (job() === j) { renderStrip(); refresh(); } }); } }, 'Tính là phát sinh'), h('button.link', { type: 'button', 'aria-label': `Sửa vòng ${i + 1}`, onclick: () => openAsk(e) }, 'Sửa'), h('button.link', { type: 'button', 'aria-label': `Xóa vòng ${i + 1}`, onclick: () => dropLog(j, e) }, 'Xóa')))))] : []));
  }
  function renderTail(j, lock) { $('tailBlock').replaceChildren(btn('.text', 'Nhân bản', () => dup(j), 'copy', { id: 'dupBtn' }), lock ? btn('.text', 'Mở lại để sửa', reopen, 'open', { id: 'reopenBtn' }) : '', btn('.text', 'Xóa báo giá', () => dropJob(j), 'trash', { id: 'dropBtn' })); }
  function renderDock(j, t, lock) {
    const d = $('dock'), out = d.querySelector('output') || h('output'); out.textContent = vnd(lock ? t.owed : t.total);
    d.replaceChildren(h('div.dock-n', null, h('span', null, lock ? (t.owed || !t.total ? 'Còn phải trả' : 'Đã thu đủ') : 'Báo giá'), out), lock ? btn('.solid', 'Khách yêu cầu sửa', () => openAsk(), 'punch') : btn('.line', 'Đã đồng ý', agree, 'check'), lock ? '' : btn('.solid', 'Gửi khách', sendQuote, 'send'));
  }

  /* ---------- Hành động chính ---------- */
  function ready(j) { const t = C.totals(j); if (t.total > 0) return true; const m = 'Báo giá đang 0 đ. Nhập giá cho ít nhất một hạng mục trước.'; showErr($('sideErr'), m); if (narrow()) toast(m); const p = document.querySelector('.i-price'); if (p) p.focus(); else addItem(); return false; }
  function agree() {
    const j = job(); if (locked() || !ready(j)) return; j.status = 'chot'; j.agreed = C.today(); save(); renderSheet(); see(refs.stamp);
    M.run(refs.stamp, [{ transform: 'rotate(-2deg) scale(2.4)', opacity: 0 }, { transform: 'rotate(-9deg) scale(.93)', opacity: 1, offset: 0.62 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.5,0,.75,.4)' });
    M.stagger(document.querySelectorAll('.side > .block:not([hidden])'), [{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], { each: 60, duration: 380, delay: 120 }); toast(`Đã chốt ${j.number}. Từ giờ mỗi yêu cầu sửa được ghi lại.`, () => { j.status = 'nhap'; j.agreed = ''; save(); if (job() === j) renderSheet(); });
  }
  function reopen() { const j = job(), at = j.agreed; j.status = 'nhap'; j.agreed = ''; save(); renderSheet(); toast('Đã mở lại để sửa. Vòng sửa và tiền đã nhận vẫn giữ nguyên.', () => { j.status = 'chot'; j.agreed = at; save(); if (job() === j) renderSheet(); }); }
  function show(id) { state.cur = id; save(); renderSheet('swap'); try { window.scrollTo({ top: 0 }); } catch (e) { /* bỏ qua */ } }
  function dup(j) { const c = C.duplicate(j, C.nextNumber(state.jobs)); state.jobs.unshift(c); closeDlg($('dlgBook')); show(c.id); toast(`Đã nhân bản thành ${c.number}, chưa chốt.`); }
  function dropJob(j) {
    const at = state.jobs.indexOf(j), cur = state.cur; if (at < 0) return; state.jobs.splice(at, 1); let blank = null; if (!state.jobs.length) { blank = C.newJob('trong', 'BG001'); state.jobs.push(blank); }
    if (cur === j.id) show(state.jobs[Math.min(at, state.jobs.length - 1)].id); else { save(); renderSide(true); } renderBook();
    toast(`Đã xóa ${j.number}.`, () => { if (blank && state.jobs.length === 1 && !C.totals(blank).total && !blank.project) state.jobs = []; state.jobs.splice(Math.min(at, state.jobs.length), 0, j); show(cur === j.id || !state.jobs.some((x) => x.id === state.cur) ? j.id : state.cur); renderBook(); });
  }

  /* Ghi yêu cầu */
  let editing = null;
  function openAsk(e) {
    const j = job(); editing = e && e.id ? e : null; const ex = editing && editing.kind !== 'gom'; $('askText').value = editing ? editing.ask : ''; $('askDate').value = editing ? editing.date : C.today(); $('askPrice').value = ex ? fmt(editing.price) : j.extraPrice ? fmt(j.extraPrice) : '';
    $('askKind').hidden = !!editing; document.querySelector('[name=kind][value=vong]').checked = true; $('hAsk').textContent = editing ? (ex ? `Sửa PS${editing.no}` : 'Sửa vòng đã ghi') : 'Khách yêu cầu gì?'; showErr($('askErr'), ''); askUpdate(); openDlg($('dlgAsk')); $('askText').focus();
  }
  function askUpdate() {
    const j = job(), out = document.querySelector('[name=kind]:checked').value === 'ngoai', left = C.roundsLeft(j), ex = editing ? editing.kind !== 'gom' : out || !left, price = C.parseMoney($('askPrice').value), used = C.includedLog(j).length; $('askPriceBox').hidden = !ex; $('askNote').hidden = !!editing;
    $('askNote').textContent = out ? 'Việc mới không trừ vòng sửa. Phiếu phát sinh chờ khách duyệt rồi mới cộng vào tổng.' : left ? `Trừ vào vòng đã gồm. Ghi xong còn ${left - 1} vòng.` : j.rounds ? `Đã dùng hết ${j.rounds} vòng đã gồm, nên lần này là phát sinh.` : 'Báo giá không gồm vòng sửa, nên lần này là phát sinh.';
    $('askNote').classList.toggle('red', ex); $('askSave').textContent = editing ? 'Lưu thay đổi' : ex ? 'Tạo phát sinh' + (price ? ' ' + vnd(price) : '') : `Bấm lỗ vòng ${used + 1}`;
  }
  $('askForm').addEventListener('input', (e) => { if (e.target === $('askPrice')) live(e.target); askUpdate(); }); $('askForm').addEventListener('change', askUpdate);
  $('askForm').addEventListener('submit', (ev) => {
    ev.preventDefault(); const j = job(), ask = $('askText').value.trim(), ex = !$('askPriceBox').hidden, price = C.parseMoney($('askPrice').value);
    if (!ask) return showErr($('askErr'), 'Ghi lại điều khách yêu cầu, một câu ngắn là đủ.', $('askText')); if (ex && price == null) return showErr($('askErr'), 'Nhập giá phát sinh, ví dụ 500.000 hoặc 500k.', $('askPrice'));
    if (editing) { editing.ask = ask.slice(0, 1000); if (C.isDate($('askDate').value)) editing.date = $('askDate').value; if (ex) editing.price = price; closeDlg($('dlgAsk')); save(); renderStrip(); refresh(); return; }
    let e; try { e = C.addRequest(j, { ask, date: $('askDate').value, outside: document.querySelector('[name=kind]:checked').value === 'ngoai', price: ex ? price : undefined }); } catch (x) { return showErr($('askErr'), x.message, $('askText')); }
    closeDlg($('dlgAsk')); save(); renderStrip(); refresh(); if (e.kind === 'gom') punch(C.includedLog(j).length - 1); else tear(e.id); toast(e.kind === 'gom' ? `Đã ghi vòng ${C.includedLog(j).length}. Còn ${C.roundsLeft(j)} vòng.` : `Đã tạo PS${e.no}, chờ khách duyệt.`, () => { j.log = j.log.filter((x) => x !== e); save(); if (job() === j) { renderStrip(); refresh(); } });
  });

  /* Gửi khách */
  let pic = null;
  const fileName = (s) => C.plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'bao-gia';
  async function openSend(o) {
    $('hSend').textContent = o.title; $('sendText').value = o.text; $('sendWarn').textContent = o.warn || ''; $('sendWarn').hidden = !o.warn; $('sendSay').textContent = ''; const cv = h('canvas', { role: 'img', 'aria-label': 'Ảnh ' + o.title }), mine = pic = { cv, name: fileName(o.name) + '.png', ok: false }; $('sendPic').replaceChildren(cv); openDlg($('dlgSend'));
    try { if (document.fonts && document.fonts.load) await Promise.all(['700 40px Literata', '600 20px Literata', '500 20px Literata', 'italic 400 20px Literata', '400 20px "Be Vietnam Pro"', '500 20px "Be Vietnam Pro"', '600 20px "Be Vietnam Pro"'].map((f) => document.fonts.load(f, 'Aạếổđ1'))); } catch (e) { /* vẽ bằng phông có sẵn */ }
    if (pic !== mine) return; let ok = false; try { ok = P.render(cv, o.w, o.draw); } catch (e) { ok = false; } mine.ok = ok; if (!ok) $('sendPic').replaceChildren(h('p.hint', null, 'Trình duyệt này không vẽ được ảnh. Bạn vẫn chép được tin nhắn, hoặc dùng In / lưu PDF.')); else M.run(cv, [{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 0% 0)' }], { duration: 480 });
    ['savePic', 'copyPic'].forEach((id) => { $(id).disabled = !ok; }); $('copyPic').hidden = !(navigator.clipboard && window.ClipboardItem); $('sharePic').hidden = !(ok && navigator.share && navigator.canShare);
  }
  const noBank = () => (P.canPay(state.profile) ? '' : 'Chưa có tài khoản nhận tiền nên ảnh không có mã VietQR. Thêm ở nút Thông tin của bạn.');
  function sendQuote() { const j = job(); if (!ready(j)) return; const n = j.status === 'nhap' ? C.exampleCount(j) : 0; openSend({ title: (locked() ? 'Tổng hợp ' : 'Báo giá ') + j.number, text: locked() ? C.statusMessage(j) : C.quoteMessage(j), name: `bao-gia-${j.number}-${j.project}`, w: 1240, warn: n ? `Còn ${n} chỗ đang để giá ví dụ. Xem lại trước khi gửi.` : C.isFakeAccount(state.profile.account) ? 'Tài khoản đang là số mẫu 0000000000. Sửa ở nút Thông tin của bạn trước khi gửi thật.' : noBank(), draw: (x, H) => P.quote(x, j, state.profile, H) }); }
  function sendExtra(j, e) { openSend({ title: `Phát sinh PS${e.no}, ${j.number}`, text: C.extraMessage(j, e, { nam: state.profile.nam }), name: `phat-sinh-ps${e.no}-${j.number}`, w: 1080, draw: (x, H) => P.extra(x, j, e, state.profile, H) }); }
  function sendPay(j, d) { openSend({ title: d.label, text: C.payMessage(j, d, state.profile, P.bankName(state.profile.bin)), name: `thanh-toan-${d.memo}`, w: 1080, warn: C.isFakeAccount(state.profile.account) ? 'Tài khoản đang là số mẫu 0000000000. Sửa ở nút Thông tin của bạn trước khi gửi thật.' : noBank(), draw: (x, H) => P.pay(x, j, d, state.profile, H) }); }
  const say = (m) => { $('sendSay').textContent = m; M.run($('sendSay'), [{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 200 }); };
  $('copyText').addEventListener('click', async () => { const t = $('sendText'); try { await navigator.clipboard.writeText(t.value); say('Đã chép. Mở khung chat và dán.'); } catch (e) { t.focus(); t.select(); let ok = false; try { ok = document.execCommand && document.execCommand('copy'); } catch (x) { ok = false; } say(ok ? 'Đã chép. Mở khung chat và dán.' : 'Chưa chép tự động được. Chữ đã được chọn sẵn, bấm Ctrl+C hoặc nhấn giữ để chép.'); } });
  const blobOf = () => new Promise((ok, no) => { if (!pic || !pic.ok) no(new Error()); else pic.cv.toBlob((b) => (b ? ok(b) : no(new Error())), 'image/png'); });
  $('savePic').addEventListener('click', async () => { try { const name = pic.name; download(await blobOf(), name); say(`Đã tải ${name}.`); } catch (e) { say('Không tạo được ảnh. Dùng In / lưu PDF thay thế.'); } });
  $('copyPic').addEventListener('click', async () => { try { await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blobOf() })]); say('Đã chép ảnh. Mở khung chat và dán.'); } catch (e) { say('Trình duyệt không cho chép ảnh. Bấm Tải ảnh PNG rồi gửi file.'); } });
  $('sharePic').addEventListener('click', async () => { try { const f = new File([await blobOf()], pic.name, { type: 'image/png' }); if (!navigator.canShare({ files: [f] })) throw new Error('no'); await navigator.share({ files: [f], text: $('sendText').value }); } catch (e) { if (e.name !== 'AbortError') say('Không chia sẻ được từ đây. Bấm Tải ảnh PNG rồi gửi file.'); } });
  function download(data, name, type) { const b = data instanceof Blob ? data : new Blob([data], { type }), a = h('a', { href: URL.createObjectURL(b), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

  /* ---------- Bản in A4 ---------- */
  function buildPrint() {
    const j = job(), p = state.profile, t = C.totals(j), chot = locked(), dep = chot ? C.dues(j).find((d) => d.left > 0) : t.deposit ? { label: `Đặt cọc ${j.deposit}%`, left: t.deposit, memo: 'COC ' + j.number } : null, ex = C.extrasOf(j).filter((e) => e.status === 'duyet'), used = C.includedLog(j).length;
    const tr = (...c) => h('tr', null, c.map((x, i) => h('td' + (i ? '.r' : ''), null, x))), kv = (k, v, cls) => h('p' + (cls || ''), null, h('span', null, k), h('b', null, v));
    const cart = h('div.p-cart', null, raw(`<svg viewBox="-20 -20 4040 2540" fill="none">${G.rosettePaths(j.number, 400, 250).map((q) => `<path class="${q.band}" d="${q.d}"/>`).join('')}</svg>`), h('div', null, h('span', null, t.extras ? 'Tổng hiện tại' : 'Tổng cộng'), h('strong', { 'data-size': vnd(t.total).length > 13 ? 's' : 'l' }, vnd(t.total))));
    const page = h('div.p-page', null, h('div.p-top', null, h('div', null, h('strong.p-name', null, p.name || 'Bên báo giá'), h('p', null, p.contact)), h('div.r', null, h('strong.p-no', null, 'Số ' + j.number), h('p', null, 'Ngày lập ' + C.showDate(j.date)), j.until ? h('p', null, 'Có giá trị đến ' + C.showDate(j.until)) : '')), h('div.swell'),
      h('div.p-hero', null, h('div', null, h('h1', null, 'BÁO GIÁ'), h('p.p-proj', null, j.project || 'Dự án chưa đặt tên'), h('p.p-k', null, 'Khách hàng'), h('p.p-client', null, [j.client, j.contact].filter((s) => s.trim()).join(', ') || 'Chưa ghi tên khách')), cart),
      h('div.p-strip', null, h('strong', null, j.rounds ? `Giá đã gồm ${j.rounds} vòng sửa` : 'Giá chưa gồm vòng sửa'), h('span.p-holes', null, Array.from({ length: Math.max(j.rounds, used) }, (_, i) => h('i' + (chot && i < used ? '.on' : ''), null, i + 1))), j.extraPrice ? h('span', null, `Vòng thêm: ${vnd(j.extraPrice)} mỗi vòng`) : ''),
      h('table.p-items', null, h('thead', null, h('tr', null, h('th', null, 'Hạng mục'), h('th.r', null, 'Số lượng'), h('th.r', null, 'Đơn giá'), h('th.r', null, 'Thành tiền'))), h('tbody', null, C.shownItems(j).map((i) => tr(i.name || 'Hạng mục', (C.fmtQty(i.qty) + ' ' + i.unit).trim(), fmt(i.price), fmt(C.lineTotal(i)))), ex.map((e) => tr(`Phát sinh PS${e.no}: ${e.ask}`, '', 'đã duyệt', fmt(e.price))))),
      h('div.p-sum', null, h('p.p-words', null, `Bằng chữ: ${words(t.total)}.`), h('div', null, t.discount ? kv('Cộng', fmt(t.subtotal)) : '', t.discount ? kv('Giảm giá' + (j.discount.type === 'phantram' ? ' ' + C.showDiscount(j.discount) : ''), '-' + fmt(t.discount)) : '', t.extras ? kv('Giá báo ban đầu', fmt(t.quote)) : '', kv(t.extras ? 'Tổng hiện tại' : 'Tổng cộng', vnd(t.total), '.big'), chot && t.received ? kv('Đã nhận', vnd(t.received)) : '', chot ? kv('Còn phải trả', vnd(t.owed), '.owe') : '')),
      h('div.p-foot', null, h('div', null, j.terms.trim() ? h('h3', null, 'Điều khoản') : '', h('p.p-terms', null, j.terms.trim())), dep ? h('div.p-pay', null, P.canPay(p) ? qrBox(dep) : '', h('p', null, h('b', null, `${dep.label}: ${vnd(dep.left)}`)), P.canPay(p) ? h('p', null, `${P.bankName(p.bin)}, ${p.account}`) : '', p.owner ? h('p', null, p.owner) : '', h('p.p-memo', null, 'Nội dung: ' + dep.memo)) : ''),
      h('div.p-last', null, h('div.p-sign', null, h('div', null, h('b', null, 'Khách hàng xác nhận'), h('span', null, 'Ký, ghi rõ họ tên')), h('div', null, h('b', null, 'Bên báo giá'), h('span', null, 'Ký, ghi rõ họ tên'))), h('div.p-end', null, h('span', null, P.NOTE), h('b', null, j.number))));
    page.style.setProperty('--frame-img', `url("${G.frameTile(j.number, '#0e4633')}")`); page.style.setProperty('--ground', `url("${G.ground(j.number, 'rgba(31,122,120,.2)')}")`); $('print').replaceChildren(page);
  }
  const TITLE = document.title; window.addEventListener('beforeprint', () => { buildPrint(); const j = job(); document.title = `Bao gia ${j.number}${j.project ? ' - ' + j.project.replace(/[\\/:*?"<>|]/g, ' ') : ''}`; }); window.addEventListener('afterprint', () => { document.title = TITLE; $('print').replaceChildren(); });
  function doPrint() { if (!ready(job())) return; buildPrint(); try { window.print(); } catch (e) { toast('Trình duyệt không mở được hộp in. Bấm Ctrl+P để in.'); } }

  /* ---------- Sổ báo giá ---------- */
  function renderBook() {
    const q = $('bookSearch').value, all = state.jobs, list = C.search(all, q), owed = all.filter((j) => j.status === 'chot').reduce((s, j) => s + C.totals(j).owed, 0); $('bookSum').replaceChildren('Khách còn phải trả ', h('b', null, vnd(owed)), ` trong ${all.filter((j) => j.status === 'chot').length} việc đã chốt.`);
    $('bookList').replaceChildren(...(list.length ? list.map((j) => { const t = C.totals(j), st = C.stage(j);
      return h('li' + (j.id === state.cur ? '.cur' : ''), { 'data-id': j.id }, h('button.b-open', { type: 'button', 'aria-current': j.id === state.cur ? 'true' : null, onclick: () => { closeDlg($('dlgBook')); if (j.id !== state.cur) show(j.id); } }, h('span.b-no', null, j.number), h('span.b-main', null, h('strong', null, j.project || 'Dự án chưa đặt tên'), h('span', null, j.client || 'Chưa ghi tên khách')), h('span.b-amt', null, h('b', null, vnd(j.status === 'chot' && t.owed ? t.owed : t.total)), h('span', { 'data-st': st }, st === 'Đang làm' ? 'còn phải trả' : st.toLowerCase()))),
        h('span.b-tools', null, h('button.icon-btn', { type: 'button', 'aria-label': `Nhân bản ${j.number}`, title: 'Nhân bản', onclick: () => dup(j) }, icon('copy')), h('button.icon-btn', { type: 'button', 'aria-label': `Xóa ${j.number}`, title: 'Xóa', onclick: () => dropJob(j) }, icon('trash')))); }) : [h('li.none', null, `Không có báo giá nào khớp “${short(q)}”. Thử gõ số báo giá hoặc một phần tên khách.`)]));
  }
  $('openBook').addEventListener('click', () => { $('bookSearch').value = ''; showErr($('bookErr'), ''); renderBook(); openDlg($('dlgBook')); M.stagger([...$('bookList').children].slice(0, 14), [{ opacity: 0, translate: '-18px 0' }, { opacity: 1, translate: '0 0' }], { each: 28, duration: 320, delay: 80 }); });
  $('bookSearch').addEventListener('input', renderBook);
  $('backup').addEventListener('click', () => { const n = `sao-luu-bao-gia-${C.today()}.json`; download(JSON.stringify(state, null, 1), n, 'application/json'); toast(`Đã tải ${n}. Cất file này ở nơi an toàn.`); });
  $('csv').addEventListener('click', () => { download(C.toCSV(state.jobs), `bang-bao-gia-${C.today()}.csv`, 'text/csv;charset=utf-8'); toast(`Đã tải bảng ${state.jobs.length} báo giá.`); });
  $('restoreBtn').addEventListener('click', () => $('restoreFile').click());
  $('restoreFile').addEventListener('change', async (ev) => { const f = ev.target.files && ev.target.files[0]; if (!f) return; try { if (f.size > 30e6) throw new Error('File quá lớn, không giống bản sao lưu của công cụ này.'); const s = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('Không đọc được file. Chọn lại file hoặc tải lại bản sao lưu.')); r.readAsText(f); }), next = C.restore(s), old = state; state = next; showErr($('bookErr'), ''); closeDlg($('dlgBook')); show(state.cur); toast(`Đã khôi phục ${state.jobs.length} báo giá.`, () => { state = old; show(state.cur); }); } catch (e) { showErr($('bookErr'), e.message); } finally { try { ev.target.value = ''; } catch (e) { /* bỏ qua */ } } });

  /* ---------- Thông tin của bạn ---------- */
  $('pBank').append(h('option', { value: '' }, 'Chọn ngân hàng'), ...Q.BANKS.map(([b, n]) => h('option', { value: b }, n)));
  function openBank() { const p = state.profile; $('pName').value = p.name; $('pContact').value = p.contact; $('pBank').value = p.bin; $('pAcc').value = p.account; $('pOwner').value = p.owner; $('pNam').checked = p.nam; showErr($('bankErr'), ''); openDlg($('dlgBank')); }
  $('openBank').addEventListener('click', openBank);
  $('bankForm').addEventListener('submit', (ev) => {
    ev.preventDefault(); const acc = $('pAcc').value.replace(/[\s.\-]/g, ''), bin = $('pBank').value; if (acc && !/^[A-Za-z0-9]{4,19}$/.test(acc)) return showErr($('bankErr'), 'Số tài khoản cần 4 đến 19 chữ số hoặc chữ cái, không dấu.', $('pAcc')); if (acc && !bin) return showErr($('bankErr'), 'Chọn ngân hàng của số tài khoản này để tạo được mã VietQR.', $('pBank')); if (bin && !acc) return showErr($('bankErr'), 'Nhập số tài khoản, hoặc bỏ chọn ngân hàng.', $('pAcc'));
    Object.assign(state.profile, { name: $('pName').value.trim(), contact: $('pContact').value.trim(), bin, account: acc, owner: $('pOwner').value.trim(), nam: $('pNam').checked }); save(); closeDlg($('dlgBank')); renderSheet(); toast('Đã lưu thông tin của bạn.');
  });

  /* ---------- Tạo mới, xóa mẫu ---------- */
  $('tplList').append(...C.TEMPLATES.map((t) => h('li', null, h('button', { type: 'button', 'data-tpl': t.id, onclick: () => { state.jobs = state.jobs.filter((x) => !C.isBlank(x)); const j = C.newJob(t.id, C.nextNumber(state.jobs)); state.jobs.unshift(j); closeDlg($('dlgNew')); show(j.id); const f = document.querySelector('.f-project textarea'); if (f) f.focus(); } }, h('strong', null, t.name), h('span', null, t.note), h('span.tpl-n', null, t.items[0][0] ? `${t.items.length} hạng mục` : 'không có sẵn gì')))));
  $('openNew').addEventListener('click', () => openDlg($('dlgNew')));
  $('clearSample').addEventListener('click', () => { const old = state; state = C.clearSample(state); show(state.cur); toast('Đã xóa dữ liệu mẫu. Điền thẳng lên tờ giấy để bắt đầu.', () => { state = old; show(state.cur); }); });

  /* ---------- Khởi động ---------- */
  window.addEventListener('pagehide', () => { if (saveT) saveNow(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) saveNow(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { try { const cur = state.cur; state = C.restore(e.newValue); if (state.jobs.some((j) => j.id === cur)) state.cur = cur; renderSheet(); if ($('dlgBook').open) renderBook(); } catch (x) { /* giữ nguyên */ } } });
  let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(placeExtras, 120); });
  state = load(); renderSheet('load'); if (!state.jobs.some((j) => j.sample)) $('notice').hidden = true;
  M.stagger(document.querySelectorAll('.side > section:not([hidden])'), [{ opacity: 0, translate: '18px 0' }, { opacity: 1, translate: '0 0' }], { each: 55, duration: 420, delay: 160 });
})();
