const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[m]));

const DEFAULT_CATS = {
  ecosystem: 'Hệ sinh thái & SaaS',
  booking: 'Du lịch & Booking',
  corporate: 'Doanh nghiệp & Giáo dục',
  static: 'Hệ thống Site Tĩnh'
};

const ic = window.ic;
let CATS = { ...DEFAULT_CATS };
let cats = [];            // [{id,name,order}] lưu ở Firestore (collection categories)
const C = window.cloudy;
const PER_PAGE = 8;
let page = 1;
let items = [], inquiries = [], editing = null, activeInquiryId = null, curImg = '';

/* ---- Hiệu ứng Spotlight theo chuột & Theme Switcher ---- */
document.addEventListener('mousemove', e => {
  const card = e.target.closest('.spotlight-card');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  card.style.setProperty('--my', `${e.clientY - rect.top}px`);
});

if (localStorage.getItem('cloudy-admin-theme') === 'light') {
  document.body.classList.add('light-mode');
}
if ($('b-theme')) {
  $('b-theme').onclick = () => {
    const isLight = document.body.classList.toggle('light-mode');
    localStorage.setItem('cloudy-admin-theme', isLight ? 'light' : 'dark');
  };
}

/* ---- Mobile Sidebar Drawer ---- */
function toggleSidebar(open) {
  const sb = $('sidebar');
  const bd = $('sidebar-backdrop');
  if (!sb || !bd) return;
  sb.classList.toggle('-translate-x-full', !open);
  bd.classList.toggle('hidden', !open);
}
if ($('b-open-sidebar')) $('b-open-sidebar').onclick = () => toggleSidebar(true);
if ($('b-close-sidebar')) $('b-close-sidebar').onclick = () => toggleSidebar(false);
if ($('sidebar-backdrop')) $('sidebar-backdrop').onclick = () => toggleSidebar(false);

/* ---- Toast Notification ---- */
function toast(m, t = 'ok') {
  const d = document.createElement('div');
  d.className = 'glass-panel fade-up px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2.5 shadow-xl ' +
    (t === 'err' ? 'border-rose-500/50 text-rose-300' : 'border-cyan-500/40');
  d.innerHTML = `<span class="${t === 'err' ? 'text-rose-400' : 'text-cyan-400'}">${ic(t === 'err' ? 'alert' : 'checkCircle', 'w-5 h-5')}</span><span>${esc(m)}</span>`;
  $('toast').appendChild(d);
  setTimeout(() => {
    d.style.opacity = '0';
    d.style.transform = 'translateY(-8px)';
    d.style.transition = 'all .25s ease';
    setTimeout(() => d.remove(), 260);
  }, 3800);
}

const show = id => ['v-boot', 'v-nocfg', 'v-app'].forEach(x => $(x).classList.toggle('hidden', x !== id));

function errMsg(e) {
  const c = (e && e.code) || '';
  if (c.includes('permission')) return 'Không có quyền ghi/đọc. Kiểm tra Firestore Rules và email admin.';
  if (c.includes('unavailable') || c.includes('network')) return 'Mất kết nối mạng.';
  return (e && e.message) || 'Có lỗi xảy ra';
}

function sync(state) {
  const s = $('sync');
  s.textContent = state === 'busy' ? '● Đang lưu...' : '● Đã đồng bộ';
  s.className = 'mono text-[11px] px-2.5 py-1 rounded-full border ' + (
    state === 'busy'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
  );
}

/* ---- Cập nhật 4 thẻ KPI Dashboard ---- */
function updateDashboardStats() {
  const totalProj = items.length;
  const featProj = items.filter(p => p.featured).length;
  if ($('kpi-total-proj')) $('kpi-total-proj').textContent = String(totalProj);
  if ($('kpi-feat-proj')) $('kpi-feat-proj').textContent = `${featProj} nổi bật`;
  if ($('nav-proj-cnt')) $('nav-proj-cnt').textContent = String(totalProj);

  const totalInq = inquiries.length;
  const unreadInq = inquiries.filter(x => (x.status || 'unread') === 'unread').length;
  const handledInq = inquiries.filter(x => x.status === 'handled').length;
  if ($('kpi-unread-inq')) $('kpi-unread-inq').textContent = String(unreadInq);
  if ($('kpi-total-inq')) $('kpi-total-inq').textContent = `/ ${totalInq} tổng tin`;

  const rate = totalInq > 0 ? Math.round((handledInq / totalInq) * 100) : 100;
  if ($('kpi-handled-rate')) $('kpi-handled-rate').textContent = `${rate}%`;
  if ($('kpi-handled-cnt')) $('kpi-handled-cnt').textContent = `${handledInq} đã xử lý`;
  if ($('kpi-handled-bar')) $('kpi-handled-bar').style.width = `${rate}%`;

  // Thống kê danh mục nhiều nhất & tổng công nghệ
  const catCounts = {};
  const techSet = new Set();
  items.forEach(p => {
    const label = CATS[p.category] || p.cl || 'Khác';
    catCounts[label] = (catCounts[label] || 0) + 1;
    (p.tech || []).forEach(t => techSet.add(t.toLowerCase()));
  });
  const topCat = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0];
  if ($('kpi-top-cat')) $('kpi-top-cat').textContent = topCat ? topCat[0] : 'Chưa có dữ liệu';
  if ($('kpi-tech-count')) $('kpi-tech-count').textContent = `${techSet.size} công nghệ đang triển khai`;
  renderOverview({ catCounts, techCount: techSet.size });
}

async function reload() {
  const [projs, inqs, cl] = await Promise.all([
    C.listProjects(),
    typeof C.listInquiries === 'function' ? C.listInquiries().catch(() => []) : [],
    typeof C.listCategories === 'function' ? C.listCategories().catch(() => []) : []
  ]);
  cats = Array.isArray(cl) && cl.length ? cl : Object.entries(DEFAULT_CATS).map(([id, name], i) => ({ id, name, order: i, virtual: true }));
  CATS = Object.fromEntries(cats.map(c => [c.id, c.name]));
  items = projs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  inquiries = Array.isArray(inqs) ? inqs : [];
  fillCatSelects();
  updateDashboardStats();
  render();
  renderInquiries();
}

async function run(fn, ok) {
  sync('busy');
  try {
    await fn();
    updateDashboardStats();
    if (ok) toast(ok);
  } catch (e) {
    toast(errMsg(e), 'err');
    try { await reload(); } catch (_) {}
  } finally {
    sync('ok');
  }
}

/* ---- Chuyển tab Tổng quan / Dự án / Liên hệ ---- */
const TAB_META = {
  overview: ['Bảng điều khiển', 'Tổng quan số liệu dự án & liên hệ khách hàng'],
  projects: ['Dự án Portfolio', 'Thêm, sửa, sắp xếp dự án — website cập nhật ngay'],
  inquiries: ['Liên hệ & Báo giá', 'Tin nhắn khách gửi từ form và trợ lý AI']
};
let curTab = 'overview';

function switchTab(tab) {
  if (!TAB_META[tab]) tab = 'overview';
  curTab = tab;
  ['overview', 'projects', 'inquiries'].forEach(t => {
    const sec = $('sec-' + t);
    if (sec) {
      const on = t === tab;
      sec.classList.toggle('hidden', !on);
      if (on) { sec.classList.remove('tab-enter'); void sec.offsetWidth; sec.classList.add('tab-enter'); }
    }
  });
  if ($('b-add')) $('b-add').classList.toggle('is-off', tab === 'inquiries');
  if ($('page-title')) $('page-title').textContent = TAB_META[tab][0];
  if ($('page-sub')) $('page-sub').textContent = TAB_META[tab][1];
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  toggleSidebar(false);
  window.scrollTo({ top: 0 });
  try { history.replaceState(null, '', '#' + tab); } catch (_) {}
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { switchTab(t.dataset.tab); return; }
  const g = e.target.closest('[data-goto]');
  if (g) {
    const k = g.dataset.goto;
    if (k === 'projects-new') { switchTab('projects'); openEd(null); }
    else switchTab(k);
  }
});

/* ---- Danh sách dự án ---- */
function render() {
  updateDashboardStats();
  const q = $('q').value.trim().toLowerCase();
  $('cnt').textContent = `${items.length}`;
  const cf = $('cat-filter') ? $('cat-filter').value : 'all';
  const rows = items.map((p, i) => ({ p, i }))
    .filter(({ p }) => cf === 'all' || p.category === cf)
    .filter(({ p }) => !q || (p.title + ' ' + (p.cl || '') + ' ' + (p.tech || []).join(' ')).toLowerCase().includes(q));
  
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  if (page > pages) page = pages;
  const slice = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  $('list').innerHTML = rows.length ? slice.map(({ p, i }) => `
    <div class="glass-card spotlight-card fade-up p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 sm:items-center group">
      <div class="w-full sm:w-32 h-36 sm:h-20 rounded-xl overflow-hidden shrink-0 bg-slate-900/80 border border-white/10 flex items-center justify-center text-[var(--muted)] relative">
        ${p.image
          ? `<img src="${esc(p.image)}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" alt="">`
          : ic('monitor', 'w-7 h-7')}
        ${p.featured ? `<span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/90 text-slate-950 shadow inline-flex items-center gap-1">${ic('star', 'w-3 h-3')}Nổi bật</span>` : ''}
      </div>
      <div class="min-w-0 flex-1">
        <div class="font-bold text-sm sm:text-base truncate group-hover:text-cyan-400 transition-colors">${esc(p.title)}</div>
        <div class="text-xs text-[var(--muted)] truncate mt-0.5">${esc(p.subtitle || p.summary || '')}</div>
        <div class="mt-2 flex flex-wrap items-center gap-1.5">
          <span class="mono text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-400 border border-cyan-500/20">${esc(CATS[p.category] || p.cl || 'Chưa phân loại')}</span>
          ${p.year ? `<span class="mono text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-[var(--muted)] border border-white/10">${esc(p.year)}</span>` : ''}
          ${(p.tech || []).slice(0, 3).map(t => `<span class="mono text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300">${esc(t)}</span>`).join('')}
        </div>
      </div>
      <div class="flex items-center justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
        <button data-a="up" data-i="${i}" class="btn2 icon" title="Di chuyển lên" ${i === 0 ? 'disabled' : ''}>${ic('chevD', 'w-4 h-4 rotate-180')}</button>
        <button data-a="dn" data-i="${i}" class="btn2 icon" title="Di chuyển xuống" ${i === items.length - 1 ? 'disabled' : ''}>${ic('chevD', 'w-4 h-4')}</button>
        <button data-a="ed" data-i="${i}" class="btn2 sm">${ic('edit', 'w-4 h-4')}Sửa</button>
        <button data-a="del" data-i="${i}" class="btn2 sm danger">${ic('trash', 'w-4 h-4')}Xóa</button>
      </div>
    </div>
  `).join('') :
  `<div class="glass-panel p-12 text-center text-[var(--muted)]">
    <div class="mb-2 flex justify-center opacity-70">${ic('folderOpen', 'w-9 h-9')}</div>
    <div class="font-semibold text-sm">Chưa có dự án nào phù hợp</div>
    <div class="mt-4 flex flex-wrap gap-2.5 justify-center">
      <button data-a="seed" class="btn">${ic('sparkle', 'w-4 h-4')}Nhập 12 dự án mẫu</button>
      <button data-a="new" class="btn2">${ic('plus', 'w-4 h-4')}Thêm dự án mới</button>
    </div>
  </div>`;
  renderPager(pages, rows.length);
}

function pageList(cur, n) {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  const set = new Set([1, 2, n - 1, n, cur - 1, cur, cur + 1].filter(x => x >= 1 && x <= n));
  const arr = [...set].sort((a, b) => a - b), out = [];
  arr.forEach((x, k) => { if (k && x - arr[k - 1] > 1) out.push('…'); out.push(x); });
  return out;
}

function renderPager(pages, total) {
  const el = $('pager');
  if (!el) return;
  if (total <= PER_PAGE) { el.innerHTML = total ? `<span class="pager-info">${total} dự án</span>` : ''; return; }
  const from = (page - 1) * PER_PAGE + 1, to = Math.min(total, page * PER_PAGE);
  el.innerHTML = `<span class="pager-info">${from}–${to} / ${total} dự án</span>
    <div class="pager-nav">
      <button type="button" data-pg="prev" class="pg" ${page === 1 ? 'disabled' : ''} aria-label="Trang trước">${ic('chevL', 'w-4 h-4')}</button>
      ${pageList(page, pages).map(x => x === '…' ? '<span class="pg-dots">…</span>' : `<button type="button" data-pg="${x}" class="pg ${x === page ? 'on' : ''}">${x}</button>`).join('')}
      <button type="button" data-pg="next" class="pg" ${page === pages ? 'disabled' : ''} aria-label="Trang sau">${ic('chevR', 'w-4 h-4')}</button>
    </div>`;
}

if ($('pager')) $('pager').addEventListener('click', e => {
  const b = e.target.closest('[data-pg]');
  if (!b || b.disabled) return;
  const v = b.dataset.pg;
  page = v === 'prev' ? page - 1 : v === 'next' ? page + 1 : +v;
  render();
  const top = $('sec-projects'); if (top) window.scrollTo({ top: Math.max(0, top.offsetTop - 70), behavior: 'smooth' });
});

$('list').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.dataset.i, a = b.dataset.a;
  if (a === 'new') return openEd(null);
  if (a === 'seed') {
    try {
      const r = await fetch('data/projects.json');
      const d = await r.json();
      await seed(d);
    } catch (x) {
      toast(errMsg(x), 'err');
    }
    return;
  }
  if (a === 'ed') return openEd(i);
  if (a === 'del') {
    const p = items[i];
    if (!confirm(`Xóa dự án "${p.title}"? Website sẽ cập nhật ngay.`)) return;
    items.splice(i, 1);
    render();
    return run(() => C.deleteProject(p.id), 'Đã xóa dự án.');
  }
  if (a === 'up' || a === 'dn') {
    const j = a === 'up' ? i - 1 : i + 1;
    [items[i], items[j]] = [items[j], items[i]];
    items.forEach((p, k) => p.order = k);
    render();
    run(() => C.saveOrder(items), 'Đã cập nhật thứ tự hiển thị.');
  }
});

$('q').addEventListener('input', () => { page = 1; render(); });
if ($('cat-filter')) $('cat-filter').addEventListener('change', () => { page = 1; render(); });
const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

async function seed(list) {
  const arr = list.map((p, i) => ({ ...p, id: p.id ? ('p' + p.id) : newId(), order: i }));
  sync('busy');
  try {
    await C.saveMany(arr);
    await reload();
    toast(`Đã nhập thành công ${arr.length} dự án.`);
  } catch (e) {
    toast(errMsg(e), 'err');
  } finally {
    sync('ok');
  }
}

/* ---- Thông báo & liên hệ từ khách ---- */
const STATUS_META = {
  unread: { label: 'Mới chưa đọc', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  read: { label: 'Đã đọc', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  handled: { label: 'Đã liên hệ', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' }
};

function fmtTime(iso) {
  if (!iso) return 'Vừa xong';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('vi-VN');
}

function updateInquiryBadge() {
  const unreadCount = inquiries.filter(x => (x.status || 'unread') === 'unread').length;
  const tb = $('tabbar-badge');
  if (tb) { tb.textContent = String(unreadCount); tb.classList.toggle('hidden', unreadCount === 0); }
  const badge = $('inq-badge');
  if (!badge) return;
  if (unreadCount > 0) {
    badge.textContent = String(unreadCount);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

/* ---- Nhận diện khách quay lại (trùng SĐT hoặc Email) ---- */
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
function contactKeys(contact) {
  const c = String(contact || ''), keys = [];
  const m = c.match(EMAIL_RE);
  if (m) keys.push('e:' + m[0].toLowerCase());
  const digits = c.replace(m ? m[0] : '', '').replace(/[^0-9+]/g, '').replace(/^\+?84/, '0');
  if (digits.replace(/\D/g, '').length >= 9) keys.push('t:' + digits.replace(/\D/g, ''));
  return keys;
}
function contactParts(contact) {
  const c = String(contact || ''), m = c.match(EMAIL_RE);
  const d = c.replace(m ? m[0] : '', '').replace(/[^0-9+]/g, '').replace(/^\+?84/, '0').replace(/\D/g, '');
  return { email: m ? m[0] : '', phone: d.length >= 9 ? d : '' };
}
let repCount = new Map();
function buildRepeat() {
  const byKey = new Map();
  inquiries.forEach(q => contactKeys(q.contact).forEach(k => byKey.set(k, (byKey.get(k) || 0) + 1)));
  repCount = new Map(inquiries.map(q => [q.id, Math.max(1, ...contactKeys(q.contact).map(k => byKey.get(k) || 1))]));
}
const repOf = id => repCount.get(id) || 1;
const repBadge = n => n >= 2 ? `<span class="rep-badge" title="Khách này đã liên hệ ${n} lần (trùng SĐT hoặc Email)">${ic('repeat', 'w-3 h-3')}×${n}</span>` : '';
function sameCustomer(item) {
  const ks = new Set(contactKeys(item.contact));
  return inquiries.filter(x => x.id !== item.id && contactKeys(x.contact).some(k => ks.has(k)));
}

function renderInquiries() {
  buildRepeat();
  updateInquiryBadge();
  updateDashboardStats();
  const q = ($('inq-q')?.value || '').trim().toLowerCase();
  const st = $('inq-filter')?.value || 'all';
  const filtered = inquiries.filter(item => {
    const curStatus = item.status || 'unread';
    if (st !== 'all' && curStatus !== st) return false;
    if (!q) return true;
    const rf = $('inq-rep') ? $('inq-rep').value : 'all', rc = repOf(item.id);
    if (rf === '2plus' && rc < 2) return false;
    if (rf === '2' && rc !== 2) return false;
    if (rf === '3' && rc !== 3) return false;
    if (rf === '4' && rc !== 4) return false;
    if (rf === '5' && rc < 5) return false;
    if (!q) return true;
    const hay = [item.name, item.contact, item.service, item.message, item.source].join(' ').toLowerCase();
    return hay.includes(q);
  });

  $('inq-cnt').textContent = `${filtered.length}/${inquiries.length}`;
  renderInqPills(st);

  if (!filtered.length) {
    $('inq-list').innerHTML = `
      <div class="glass-panel p-12 text-center text-[var(--muted)]">
        <div class="mb-2 flex justify-center opacity-70">${ic('inbox', 'w-9 h-9')}</div>
        <div class="font-semibold text-sm">Không có tin nhắn liên hệ nào phù hợp.</div>
      </div>`;
    return;
  }

  $('inq-list').innerHTML = filtered.map(item => {
    const curStatus = item.status || 'unread';
    const meta = STATUS_META[curStatus] || STATUS_META.unread;
    return `
      <div data-inq-id="${esc(item.id)}" class="glass-card spotlight-card fade-up p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${curStatus === 'unread' ? '!border-rose-500/40' : ''}">
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-bold text-sm sm:text-base">${esc(item.name || 'Khách liên hệ')}</span>
            ${repBadge(repOf(item.id))}
            <span class="mono text-[10px] px-2 py-0.5 rounded-full border ${meta.cls}">${esc(meta.label)}</span>
            <span class="mono text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-[var(--muted)] border border-white/10">${esc(item.source || 'Website')}</span>
            <span class="mono text-[10px] text-[var(--muted)]">${esc(fmtTime(item.createdAtIso))}</span>
            ${(item.replies || []).length ? `<span class="mono text-[10px] text-emerald-300">${ic('reply', 'w-3 h-3')} ${(item.replies || []).length} phản hồi</span>` : ''}
          </div>
          <div class="text-xs text-cyan-400 font-semibold">${esc(item.contact || '')} <span class="text-[var(--muted)] font-normal">• ${esc(item.service || '')}</span></div>
          <p class="text-xs opacity-85 line-clamp-2 leading-relaxed">${esc(item.message || '')}</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5" data-stop-open="1">
          <button data-act="view" data-id="${esc(item.id)}" class="btn2 sm">${ic('eye', 'w-4 h-4')}Xem</button>
          ${curStatus !== 'handled' ? `<button data-act="handled" data-id="${esc(item.id)}" class="btn2 sm ok">${ic('check', 'w-4 h-4')}Đã liên hệ</button>` : ''}
          <button data-act="del" data-id="${esc(item.id)}" class="btn2 sm danger">${ic('trash', 'w-4 h-4')}Xóa</button>
        </div>
      </div>`;
  }).join('');
}

async function setInquiryStatus(id, status) {
  const idx = inquiries.findIndex(x => x.id === id);
  if (idx === -1) return;
  inquiries[idx].status = status;
  renderInquiries();
  if (activeInquiryId === id) openInquiryModal(id, false);
  await run(() => C.updateInquiryStatus(id, status), status === 'handled' ? 'Đã đánh dấu đã liên hệ.' : 'Đã cập nhật trạng thái tin nhắn.');
}

async function deleteInquiryItem(id) {
  if (!confirm('Xóa tin nhắn liên hệ này khỏi danh sách quản lý?')) return;
  inquiries = inquiries.filter(x => x.id !== id);
  renderInquiries();
  if (activeInquiryId === id) closeInquiryModal();
  await run(() => C.deleteInquiry(id), 'Đã xóa tin nhắn liên hệ.');
}

let rpChannel = 'email';
const CH_LBL = { email: 'Email', zalo: 'Zalo', sms: 'SMS / Gọi' };
const CH_ICON = { email: 'mail', zalo: 'msg', sms: 'phone' };

function setChannel(ch, item) {
  rpChannel = ch;
  document.querySelectorAll('#rp-channels .ch-btn').forEach(b => b.classList.toggle('active', b.dataset.ch === ch));
  const p = contactParts(item && item.contact);
  const to = ch === 'email' ? (p.email || '(Khách chưa để lại email)') : (p.phone || '(Khách chưa để lại số điện thoại)');
  if ($('rp-to')) $('rp-to').textContent = (ch === 'email' ? 'Gửi tới: ' : ch === 'zalo' ? 'Zalo: ' : 'SĐT: ') + to;
  if ($('rp-send-lbl')) $('rp-send-lbl').textContent = ch === 'email' ? 'Gửi Email & ghi nhận' : ch === 'zalo' ? 'Mở Zalo & ghi nhận' : 'Gửi SMS & ghi nhận';
}

function renderHistory(item) {
  const hs = (item.replies || []).slice().sort((a, b) => String(b.atIso).localeCompare(String(a.atIso)));
  if ($('rp-cnt')) $('rp-cnt').textContent = String(hs.length);
  $('rp-history').innerHTML = hs.length ? hs.map(r => `
    <div class="hist-item">
      <div class="hist-ico">${ic(CH_ICON[r.channel] || 'chat', 'w-4 h-4')}</div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2"><b class="text-xs">${esc(CH_LBL[r.channel] || r.channel)}${r.logOnly ? ' · ghi nhận' : ''}</b><span class="mono text-[10px] text-[var(--muted)]">${esc(fmtTime(r.atIso))}</span></div>
        <p class="text-[12.5px] leading-relaxed mt-1 whitespace-pre-line opacity-90">${esc(r.text || '(Đã liên hệ trực tiếp, không có nội dung)')}</p>
      </div>
    </div>`).join('') : `<div class="text-center text-xs text-[var(--muted)] py-6">Chưa có trao đổi nào. Nội dung bạn gửi sẽ được lưu tại đây.</div>`;
}

function openInquiryModal(id, autoMarkRead = true) {
  const item = inquiries.find(x => x.id === id);
  if (!item) return;
  const sameOpen = activeInquiryId === id && !$('inq-modal').classList.contains('hidden');
  activeInquiryId = id;
  const curStatus = item.status || 'unread';
  const meta = STATUS_META[curStatus] || STATUS_META.unread;

  $('inq-m-status').textContent = meta.label;
  $('inq-m-status').className = `mono text-[11px] px-2.5 py-0.5 rounded-full border ${meta.cls}`;
  $('inq-m-name').textContent = item.name || 'Khách liên hệ';
  $('inq-m-meta').textContent = `${fmtTime(item.createdAtIso)} • Nguồn: ${item.source || 'Website'}`;
  $('inq-m-contact').textContent = item.contact || '(Không có)';
  $('inq-m-service').textContent = item.service || '(Không có)';
  $('inq-m-message').textContent = item.message || '';

  const n = repOf(id), rb = $('inq-m-rep');
  rb.classList.toggle('hidden', n < 2); rb.classList.toggle('inline-flex', n >= 2);
  rb.innerHTML = n >= 2 ? `${ic('repeat', 'w-3 h-3')} Khách quay lại · lần thứ ${n}` : '';
  const others = sameCustomer(item);
  $('inq-m-other').classList.toggle('hidden', !others.length);
  $('inq-m-other-list').innerHTML = others.map(o => `<button type="button" data-open-inq="${esc(o.id)}" class="other-row"><span class="truncate">${esc((o.message || o.service || '').slice(0, 70))}</span><span class="mono text-[10px] text-[var(--muted)] shrink-0">${esc(fmtTime(o.createdAtIso))}</span></button>`).join('');

  const p = contactParts(item.contact), q = [];
  if (p.email) q.push(`<a class="chip-act" href="mailto:${esc(p.email)}">${ic('mail', 'w-3.5 h-3.5')}${esc(p.email)}</a>`);
  if (p.phone) q.push(`<a class="chip-act" href="tel:${esc(p.phone)}">${ic('phone', 'w-3.5 h-3.5')}${esc(p.phone)}</a>`);
  $('inq-m-quick').innerHTML = q.join('');

  if (!sameOpen) {
    $('rp-text').value = '';
    setChannel(p.email ? 'email' : p.phone ? 'zalo' : 'email', item);
  }
  renderHistory(item);

  $('inq-modal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  /* Mở đọc thư => tự cập nhật “đã đọc” */
  if (autoMarkRead && curStatus === 'unread') {
    setInquiryStatus(id, 'read').catch(() => {});
  }
}

document.addEventListener('click', e => {
  const ch = e.target.closest('#rp-channels .ch-btn');
  if (ch && activeInquiryId) { setChannel(ch.dataset.ch, inquiries.find(x => x.id === activeInquiryId)); return; }
  const o = e.target.closest('[data-open-inq]');
  if (o) openInquiryModal(o.dataset.openInq, true);
});

async function sendReply(logOnly) {
  const item = inquiries.find(x => x.id === activeInquiryId);
  if (!item) return;
  const text = $('rp-text').value.trim();
  const p = contactParts(item.contact);
  if (!logOnly) {
    if (!text) return toast('Hãy nhập nội dung phản hồi trước khi gửi.', 'err');
    if (rpChannel === 'email' && !p.email) return toast('Khách chưa để lại email — hãy chọn Zalo hoặc SMS.', 'err');
    if (rpChannel !== 'email' && !p.phone) return toast('Khách chưa để lại số điện thoại — hãy chọn Email.', 'err');
  }
  const reply = { channel: rpChannel, text, atIso: new Date().toISOString(), by: ($('user-name') && $('user-name').textContent) || 'Admin', logOnly: Boolean(logOnly) };
  if (!logOnly) {
    if (rpChannel === 'email') {
      const subj = encodeURIComponent('Phản hồi yêu cầu của bạn — Cloudy Dont');
      window.open(`mailto:${p.email}?subject=${subj}&body=${encodeURIComponent(text)}`, '_blank');
    } else if (rpChannel === 'zalo') {
      try { await navigator.clipboard.writeText(text); toast('Đã sao chép nội dung — dán vào khung chat Zalo.'); } catch (_) {}
      window.open(`https://zalo.me/${p.phone}`, '_blank', 'noopener');
    } else {
      window.open(`sms:${p.phone}?body=${encodeURIComponent(text)}`, '_blank');
    }
  }
  item.replies = [...(item.replies || []), reply];
  item.status = 'handled';
  $('rp-text').value = '';
  renderInquiries();
  openInquiryModal(item.id, false);
  await run(() => (typeof C.addInquiryReply === 'function' ? C.addInquiryReply(item.id, reply, 'handled') : C.updateInquiryStatus(item.id, 'handled')), 'Đã lưu phản hồi — trạng thái: Đã liên hệ.');
}
if ($('rp-send')) $('rp-send').onclick = () => sendReply(false);
if ($('rp-log')) $('rp-log').onclick = () => sendReply(true);

function closeInquiryModal() {
  activeInquiryId = null;
  $('inq-modal').classList.add('hidden');
  if ($('ed').classList.contains('hidden')) document.body.style.overflow = '';
}

$('inq-m-close').onclick = closeInquiryModal;
$('inq-modal').addEventListener('click', e => { if (e.target === $('inq-modal')) closeInquiryModal(); });
$('inq-m-mark-read').onclick = () => { if (activeInquiryId) setInquiryStatus(activeInquiryId, 'read'); };
$('inq-m-mark-handled').onclick = () => { if (activeInquiryId) setInquiryStatus(activeInquiryId, 'handled'); };
$('inq-m-delete').onclick = () => { if (activeInquiryId) deleteInquiryItem(activeInquiryId); };

$('inq-list').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-act]');
  if (btn) {
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    if (act === 'view') return openInquiryModal(id, true);
    if (act === 'handled') return setInquiryStatus(id, 'handled');
    if (act === 'del') return deleteInquiryItem(id);
    return;
  }
  const card = e.target.closest('[data-inq-id]');
  if (card) openInquiryModal(card.dataset.inqId, true);
});

$('inq-q').addEventListener('input', renderInquiries);
$('inq-filter').addEventListener('change', renderInquiries);
if ($('inq-rep')) $('inq-rep').addEventListener('change', renderInquiries);
if ($('inq-pills')) $('inq-pills').addEventListener('click', e => {
  const b = e.target.closest('[data-st]');
  if (!b) return;
  $('inq-filter').value = b.dataset.st;
  renderInquiries();
});
$('b-inq-refresh').onclick = () => run(reload, 'Đã làm mới dữ liệu.');

/* ---- Tổng quan (biểu đồ, danh sách gần đây) ---- */
function renderInqPills(active) {
  const box = $('inq-pills');
  if (!box) return;
  const n = k => inquiries.filter(x => (x.status || 'unread') === k).length;
  const defs = [['all', 'Tất cả', inquiries.length], ['unread', 'Mới', n('unread')], ['read', 'Đã đọc', n('read')], ['handled', 'Đã liên hệ', n('handled')]];
  box.innerHTML = defs.map(([k, l, c]) => `<button type="button" data-st="${k}" class="pill ${active === k ? 'on' : ''}">${l}<b>${c}</b></button>`).join('');
}

function greetWord() {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

function dayKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function renderOverview(extra) {
  if (!$('sec-overview')) return;
  const { catCounts = {}, techCount = 0 } = extra || {};
  const unread = inquiries.filter(x => (x.status || 'unread') === 'unread').length;
  const read = inquiries.filter(x => x.status === 'read').length;
  const handled = inquiries.filter(x => x.status === 'handled').length;
  const total = inquiries.length;

  if ($('ov-greet')) $('ov-greet').textContent = greetWord();
  if ($('ov-date')) $('ov-date').textContent = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  if ($('ov-sum')) {
    $('ov-sum').textContent = unread > 0
      ? `Bạn có ${unread} liên hệ mới chưa đọc và ${items.length} dự án đang hiển thị trên website.`
      : `Mọi liên hệ đã được xem. Website đang hiển thị ${items.length} dự án${items.some(p => p.featured) ? `, trong đó ${items.filter(p => p.featured).length} dự án nổi bật` : ''}.`;
  }

  /* Biểu đồ 14 ngày */
  const days = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) { const d = new Date(today); d.setDate(today.getDate() - i); days.push({ d, k: dayKey(d), n: 0 }); }
  const idx = Object.fromEntries(days.map((x, i) => [x.k, i]));
  let inRange = 0;
  inquiries.forEach(q => {
    const dt = q.createdAtIso ? new Date(q.createdAtIso) : null;
    if (!dt || Number.isNaN(dt.getTime())) return;
    const i = idx[dayKey(dt)];
    if (i !== undefined) { days[i].n++; inRange++; }
  });
  const mx = Math.max(1, ...days.map(x => x.n));
  if ($('ov-chart-inq')) {
    $('ov-chart-inq').innerHTML = days.map((x, i) => `
      <div class="bar-col" title="${x.d.toLocaleDateString('vi-VN')}: ${x.n} tin">
        <span class="bar-val">${x.n || ''}</span>
        <div class="bar-wrap"><div class="bar ${x.n ? '' : 'zero'}" style="height:${x.n ? Math.max(8, Math.round(x.n / mx * 100)) : 3}${x.n ? '%' : 'px'};animation-delay:${i * 28}ms"></div></div>
        <span class="bar-lbl ${i % 2 && innerWidth < 640 ? 'opacity-0' : ''}">${x.d.getDate()}/${x.d.getMonth() + 1}</span>
      </div>`).join('');
  }
  if ($('ov-inq-total')) $('ov-inq-total').textContent = `${inRange} tin`;

  /* Donut trạng thái */
  const dn = $('ov-donut');
  if (dn) {
    if (total === 0) dn.classList.add('empty');
    else {
      dn.classList.remove('empty');
      const a = unread / total * 100, b = a + read / total * 100;
      dn.style.setProperty('--a', a + '%');
      dn.style.setProperty('--b', b + '%');
    }
  }
  if ($('ov-donut-num')) $('ov-donut-num').textContent = String(total);
  if ($('ov-donut-legend')) {
    const row = (c, l, v) => `<div class="legend-row"><span class="legend-dot" style="background:${c}"></span><span class="flex-1 truncate">${l}</span><b class="mono">${v}</b></div>`;
    $('ov-donut-legend').innerHTML = row('#f43f5e', 'Mới chưa đọc', unread) + row('#38bdf8', 'Đã đọc', read) + row('#10b981', 'Đã xử lý', handled);
  }

  /* Dự án theo nhóm + công nghệ */
  if ($('ov-cat-bars')) {
    const ents = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
    const m = Math.max(1, ...ents.map(e => e[1]));
    $('ov-cat-bars').innerHTML = ents.length
      ? ents.map(([l, n]) => `<div class="hbar-row"><span class="truncate">${esc(l)}</span><b class="mono">${n}</b><div class="hbar-track"><i style="width:${Math.round(n / m * 100)}%"></i></div></div>`).join('')
      : '<p class="text-xs text-[var(--muted)]">Chưa có dự án.</p>';
  }
  if ($('ov-tech')) {
    const t = {};
    items.forEach(p => (p.tech || []).forEach(x => { const k = String(x).trim(); if (k) { const l = k.toLowerCase(); t[l] = t[l] || { n: k, c: 0 }; t[l].c++; } }));
    const top = Object.values(t).sort((a, b) => b.c - a.c).slice(0, 8);
    $('ov-tech').innerHTML = top.length ? top.map(x => `<span class="chip-tech">${esc(x.n)}<b>×${x.c}</b></span>`).join('') : '<span class="text-xs text-[var(--muted)]">—</span>';
  }

  /* Liên hệ gần đây */
  if ($('ov-recent')) {
    const rec = inquiries.slice(0, 5);
    $('ov-recent').innerHTML = rec.length ? rec.map(it => {
      const st = it.status || 'unread';
      const meta = STATUS_META[st] || STATUS_META.unread;
      const ini = (String(it.name || 'K').trim()[0] || 'K').toUpperCase();
      return `<button type="button" data-recent="${esc(it.id)}" class="recent-item">
        <span class="recent-ava">${esc(ini)}</span>
        <span class="min-w-0 flex-1">
          <span class="flex items-center gap-2 flex-wrap"><b class="text-[13px] truncate">${esc(it.name || 'Khách liên hệ')}</b><span class="mono text-[10px] px-2 py-0.5 rounded-full border ${meta.cls}">${esc(meta.label)}</span></span>
          <span class="block text-[11.5px] text-[var(--muted)] truncate mt-0.5">${esc(it.message || it.service || '')}</span>
        </span>
        <span class="mono text-[10px] text-[var(--muted)] shrink-0 hidden sm:block">${esc(fmtTime(it.createdAtIso))}</span>
      </button>`;
    }).join('') : `<div class="text-center py-9 text-[var(--muted)]"><div class="mb-1.5 flex justify-center opacity-70">${ic('inbox', 'w-8 h-8')}</div><div class="text-sm font-semibold">Chưa có liên hệ nào</div><div class="text-xs mt-1">Tin khách gửi từ website sẽ hiện ở đây.</div></div>`;
  }
}

if ($('ov-recent')) $('ov-recent').addEventListener('click', e => {
  const b = e.target.closest('[data-recent]');
  if (b) openInquiryModal(b.dataset.recent, true);
});
if ($('b-refresh')) $('b-refresh').onclick = () => run(reload, 'Đã làm mới dữ liệu.');

/* ---- Danh mục dự án: thêm / sửa / xóa + gán dự án ---- */
function slugify(t) {
  return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'muc';
}
function fillCatSelects(selected) {
  const opts = cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  const orphan = [...new Set(items.map(p => p.category).filter(id => id && !cats.some(c => c.id === id)))];
  const orph = orphan.map(id => `<option value="${esc(id)}">${esc((items.find(p => p.category === id) || {}).cl || id)} (chưa lưu)</option>`).join('');
  if ($('e-cat')) { const cur = selected || $('e-cat').value; $('e-cat').innerHTML = opts + orph; if (cur) $('e-cat').value = cur; }
  if ($('cat-filter')) { const cur = $('cat-filter').value || 'all'; $('cat-filter').innerHTML = '<option value="all">Tất cả nhóm</option>' + opts + orph; $('cat-filter').value = cur; if (!$('cat-filter').value) $('cat-filter').value = 'all'; }
}
async function persistCats(only) {
  const list = only || cats;
  await Promise.all(list.map((c, i) => C.saveCategory({ id: c.id, name: c.name, order: c.order ?? i })));
  cats.forEach(c => { delete c.virtual; });
}
function renderCatModal() {
  const cnt = id => items.filter(p => p.category === id).length;
  $('cat-list').innerHTML = cats.map(c => `
    <div class="cat-row" data-cid="${esc(c.id)}">
      <input class="inp cat-inp" value="${esc(c.name)}" maxlength="40" data-cname="${esc(c.id)}" />
      <span class="mono text-[10px] px-2 py-1 rounded-md bg-white/10 shrink-0">${cnt(c.id)} dự án</span>
      <button type="button" class="btn2 icon" data-csave="${esc(c.id)}" title="Lưu tên">${ic('check', 'w-4 h-4')}</button>
      <button type="button" class="btn2 icon danger" data-cdel="${esc(c.id)}" title="Xóa danh mục">${ic('trash', 'w-4 h-4')}</button>
    </div>`).join('') || '<p class="text-xs text-[var(--muted)] text-center py-4">Chưa có danh mục.</p>';
}
async function addCategory(name) {
  name = name.trim();
  if (!name) return null;
  if (cats.some(c => c.name.toLowerCase() === name.toLowerCase())) { toast('Danh mục này đã tồn tại.', 'err'); return null; }
  let id = slugify(name), k = 2;
  while (cats.some(c => c.id === id)) id = slugify(name) + '-' + k++;
  const c = { id, name, order: cats.length };
  cats.push(c);
  CATS[id] = name;
  fillCatSelects();
  await run(() => persistCats(), 'Đã tạo danh mục “' + name + '”.');
  return c;
}
if ($('b-cats')) $('b-cats').onclick = () => { renderCatModal(); $('cat-modal').classList.remove('hidden'); };
if ($('cat-x')) $('cat-x').onclick = () => $('cat-modal').classList.add('hidden');
if ($('cat-modal')) $('cat-modal').addEventListener('click', e => { if (e.target === $('cat-modal')) $('cat-modal').classList.add('hidden'); });
if ($('cat-form')) $('cat-form').addEventListener('submit', async e => {
  e.preventDefault();
  const c = await addCategory($('cat-name').value);
  if (c) { $('cat-name').value = ''; renderCatModal(); }
});
if ($('cat-list')) $('cat-list').addEventListener('click', async e => {
  const sv = e.target.closest('[data-csave]'), dl = e.target.closest('[data-cdel]');
  if (sv) {
    const id = sv.dataset.csave, c = cats.find(x => x.id === id), nm = $('cat-list').querySelector(`[data-cname="${CSS.escape(id)}"]`).value.trim();
    if (!c || !nm) return;
    if (cats.some(x => x.id !== id && x.name.toLowerCase() === nm.toLowerCase())) return toast('Tên danh mục bị trùng.', 'err');
    c.name = nm; CATS[id] = nm;
    const affected = items.filter(p => p.category === id);
    affected.forEach(p => { p.cl = nm; });
    fillCatSelects(); render(); renderCatModal();
    await run(async () => { await persistCats(); if (affected.length) await C.saveMany(affected); }, 'Đã đổi tên danh mục.');
  }
  if (dl) {
    const id = dl.dataset.cdel, c = cats.find(x => x.id === id);
    const used = items.filter(p => p.category === id);
    if (!c) return;
    if (!confirm(used.length ? `Danh mục “${c.name}” đang có ${used.length} dự án. Xóa danh mục sẽ chuyển các dự án đó sang “Chưa phân loại”. Tiếp tục?` : `Xóa danh mục “${c.name}”?`)) return;
    cats = cats.filter(x => x.id !== id);
    delete CATS[id];
    used.forEach(p => { p.category = 'other'; p.cl = 'Chưa phân loại'; });
    fillCatSelects(); render(); renderCatModal();
    await run(async () => { if (!c.virtual || cats.length) { await C.deleteCategory(id).catch(() => {}); await persistCats(); } if (used.length) await C.saveMany(used); }, 'Đã xóa danh mục.');
  }
});
if ($('e-cat-new')) $('e-cat-new').onclick = async () => {
  const nm = prompt('Tên danh mục mới (sẽ gán ngay cho dự án đang soạn):');
  if (!nm) return;
  const c = await addCategory(nm);
  if (c) { fillCatSelects(c.id); $('e-cat').value = c.id; }
};

/* ---- Editor dự án ---- */
const METDEF = [['Điểm PageSpeed', ''], ['Tốc độ tải', ''], ['Tương thích Mobile', ''], ['Trạng thái', 'Live Production']];

function metRows(ms) {
  $('e-met').innerHTML = [0, 1, 2, 3].map(i => {
    const m = ms[i] || { label: METDEF[i][0], value: METDEF[i][1] };
    return `<div class="flex gap-2"><input class="inp m-l" value="${esc(m.label)}" placeholder="Tên chỉ số"><input class="inp m-v" value="${esc(m.value)}" placeholder="Giá trị"></div>`;
  }).join('');
}

function setImg(v) {
  curImg = v || '';
  $('pv').classList.toggle('hidden', !curImg);
  $('pv-ph').classList.toggle('hidden', !!curImg);
  $('e-rmimg').classList.toggle('hidden', !curImg);
  if (curImg) $('pv').src = curImg;
}

function counters() {
  $('c-sub').textContent = `(${$('e-sub').value.length}/140)`;
  const n = $('e-sum').value.length;
  $('c-sum').textContent = `(${n}/260 ${n > 160 ? '— hơi dài' : ''})`;
}

function openEd(i) {
  editing = i;
  const p = i == null
    ? { category: (cats[0] && cats[0].id) || 'corporate', year: String(new Date().getFullYear()), urls: [], tech: [], metrics: [], featured: false }
    : items[i];
  $('ed-title').textContent = i == null ? 'Thêm dự án mới' : 'Chỉnh sửa dự án';
  $('e-title').value = p.title || '';
  $('e-sub').value = p.subtitle || '';
  fillCatSelects();
  $('e-cat').value = p.category || (cats[0] && cats[0].id) || 'corporate';
  if ($('e-res')) $('e-res').value = (p.results || []).join('\n');
  $('e-year').value = p.year || '';
  $('e-urls').value = (p.urls || []).map(u => u.url).join('\n');
  $('e-sum').value = p.summary || '';
  $('e-ch').value = p.challenge || '';
  $('e-so').value = p.solution || '';
  $('e-tech').value = (p.tech || []).join(', ');
  $('e-feat').checked = !!p.featured;
  metRows(p.metrics || []);
  setImg(p.image);
  counters();
  $('ed').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  $('ed').scrollTop = 0;
}

function closeEd() {
  $('ed').classList.add('hidden');
  if ($('inq-modal').classList.contains('hidden')) document.body.style.overflow = '';
}

$('b-add').onclick = () => openEd(null);
$('ed-x').onclick = $('ed-c').onclick = closeEd;
['e-sub', 'e-sum'].forEach(id => $(id).addEventListener('input', counters));

function compress(file, max = 960, q = 0.72) {
  return new Promise((res, rej) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => {
      const r = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * r);
      c.height = Math.round(im.height * r);
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      res(c.toDataURL('image/jpeg', q));
    };
    im.onerror = () => rej(new Error('Không đọc được ảnh'));
    im.src = u;
  });
}

async function takeFile(f) {
  if (!f || !f.type.startsWith('image/')) return toast('Vui lòng chọn file ảnh.', 'err');
  try {
    const d = await compress(f);
    if (d.length > 700000) return toast('Ảnh còn quá nặng, hãy chọn ảnh nhỏ hơn.', 'err');
    setImg(d);
  } catch (e) {
    toast(e.message, 'err');
  }
}

$('e-file').onchange = e => takeFile(e.target.files[0]);
$('e-rmimg').onclick = () => setImg('');
const dz = $('drop');
['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('on'); }));
['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('on'); }));
dz.addEventListener('drop', e => takeFile(e.dataTransfer.files[0]));

function parseUrls(t) {
  return t.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    let lb = '', u = l;
    if (l.includes('|')) { [lb, u] = l.split('|').map(x => x.trim()); }
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try {
      const h = new URL(u).hostname.replace(/^www\./, '');
      return { label: lb || h, url: u };
    } catch (_) {
      return null;
    }
  }).filter(Boolean);
}

$('f-ed').addEventListener('submit', e => {
  e.preventDefault();
  const ls = document.querySelectorAll('.m-l'), vs = document.querySelectorAll('.m-v');
  const ms = [...ls].map((el, i) => ({ label: el.value.trim(), value: vs[i].value.trim() })).filter(m => m.label && m.value);
  const cat = $('e-cat').value, old = editing == null ? null : items[editing];
  const minOrder = items.length ? Math.min(...items.map(x => x.order ?? 0)) : 0;
  const p = {
    id: old ? old.id : newId(),
    order: old ? (old.order ?? 0) : minOrder - 1,
    title: $('e-title').value.trim(),
    subtitle: $('e-sub').value.trim(),
    category: cat,
    cl: CATS[cat] || (old && old.cl) || 'Chưa phân loại',
    results: $('e-res') ? $('e-res').value.split('\n').map(x => x.trim()).filter(Boolean) : [],
    year: $('e-year').value.trim(),
    urls: parseUrls($('e-urls').value),
    summary: $('e-sum').value.trim(),
    challenge: $('e-ch').value.trim(),
    solution: $('e-so').value.trim(),
    tech: $('e-tech').value.split(',').map(s => s.trim()).filter(Boolean),
    metrics: ms.length ? ms : [{ label: 'Trạng thái', value: 'Live Production' }],
    image: curImg,
    featured: $('e-feat').checked,
    mk: old ? (old.mk || 0) : items.length % 12
  };
  if (editing == null) items.unshift(p);
  else items[editing] = p;
  render();
  closeEd();
  run(() => C.saveProject(p), 'Đã lưu — website đã cập nhật ngay!');
});

$('b-exp').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' }));
  a.download = 'projects-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

$('b-imp').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(d)) throw 0;
    if (!confirm(`Nhập ${d.length} dự án (trùng ID sẽ bị ghi đè)?`)) return;
    await seed(d.map((p, i) => ({ ...p, id: p.id ? String(p.id) : newId() })));
  } catch (_) {
    toast('File JSON không hợp lệ.', 'err');
  }
  e.target.value = '';
};

$('b-out').onclick = async () => { await C.logout(); location.href = 'index.html'; };

/* ---- Phím tắt ESC để đóng Modal ---- */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!$('inq-modal').classList.contains('hidden')) closeInquiryModal();
    if (!$('ed').classList.contains('hidden')) closeEd();
    if ($('cat-modal') && !$('cat-modal').classList.contains('hidden')) $('cat-modal').classList.add('hidden');
  }
});

/* ---- Khởi động ---- */
if (!C || !C.enabled) {
  show('v-nocfg');
} else {
  C.onUser(async u => {
    if (!u) { location.replace('index.html#login'); return; }
    if ((u.email || '').toLowerCase() !== C.adminEmail) {
      await C.logout();
      location.replace('index.html#login');
      return;
    }
    $('mode').textContent = u.email + ' • ' + C.projectId;
    const nm = u.displayName || 'Thành Đô';
    if ($('ov-name')) $('ov-name').textContent = nm;
    if ($('user-name')) $('user-name').textContent = nm;
    if ($('user-ava')) $('user-ava').textContent = (nm[0] || 'A').toUpperCase();
    if ($('user-chip')) $('user-chip').classList.remove('hidden');
    try { await reload(); } catch (e) { toast(errMsg(e), 'err'); }
    show('v-app');
    sync('ok');
    const h = (location.hash || '').replace('#', '');
    switchTab(TAB_META[h] ? h : 'overview');
  });
}