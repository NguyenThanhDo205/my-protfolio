/* ==========================================================================
   DASHBOARD MODE cho index.html — chạy độc lập, KHÔNG sửa logic của main.js.
   - Chuyển Landing <-> Dashboard (nhớ lựa chọn của khách)
   - Sidebar drawer trên mobile/tablet, scroll-spy, số liệu phiên & hiệu suất THẬT
   - KPI + biểu đồ tính từ danh sách dự án thật (Firebase hoặc data/projects.json)
   ========================================================================== */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const KEY = 'cloudy_view_mode';
  const MQ = matchMedia('(max-width: 1023px)');   /* Mobile + Tablet => tự vào Dashboard */
  const CATS = {
    ecosystem: 'Hệ sinh thái & SaaS',
    booking: 'Du lịch & Booking',
    corporate: 'Doanh nghiệp & Giáo dục',
    static: 'Hệ thống Site Tĩnh'
  };

  /* ---------- Toast nhỏ (dùng lại #toast-container của trang) ---------- */
  function toast(msg) {
    const c = $('toast-container');
    if (!c) return;
    const t = document.createElement('div');
    t.className = 'pointer-events-auto glass-card px-4 py-3 border border-white/15 shadow-2xl flex items-center gap-3 -translate-y-3 opacity-0 transition-all duration-300';
    t.innerHTML = '<span class="shrink-0" style="color:var(--primary-light)">' + window.ic('sparkle', 'w-5 h-5') + '</span><span class="text-xs sm:text-sm font-medium text-white">' + esc(msg) + '</span>';
    c.appendChild(t);
    requestAnimationFrame(() => t.classList.remove('-translate-y-3', 'opacity-0'));
    setTimeout(() => { t.classList.add('-translate-y-3', 'opacity-0'); setTimeout(() => t.remove(), 300); }, 2600);
  }

  /* ---------- Sidebar drawer (mobile / tablet) ---------- */
  function setSidebar(open) {
    body.classList.toggle('sb-open', open);
    const b = $('dash-open-btn');
    if (b) b.setAttribute('aria-expanded', String(open));
  }
  const isDash = () => body.classList.contains('view-dashboard');

  /* ---------- Chuyển giao diện ---------- */
  function applyView(mode, notify) {
    if (MQ.matches) mode = 'dashboard';
    const dash = mode === 'dashboard';
    body.classList.toggle('view-dashboard', dash);
    body.classList.toggle('view-landing', !dash);
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
    const tg = $('view-toggle');
    if (tg) {
      tg.title = dash ? 'Chuyển sang giao diện Landing Page' : 'Chuyển sang giao diện Dashboard';
      tg.setAttribute('aria-pressed', String(dash));
      tg.classList.toggle('!border-[var(--primary)]', dash);
    }
    setSidebar(false);
    if (!MQ.matches) { try { localStorage.setItem(KEY, mode); } catch (_) {} }
    if (dash) animateOverview();
    onScroll();
    if (notify) {
      toast(dash ? 'Đã chuyển sang giao diện Dashboard' : 'Đã chuyển sang giao diện Landing Page');
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  document.addEventListener('click', e => {
    const v = e.target.closest('[data-view]');
    if (v) { applyView(v.dataset.view, true); return; }
    if (e.target.closest('#view-toggle')) { applyView(isDash() ? 'landing' : 'dashboard', true); return; }
    if (e.target.closest('#dash-open-btn') || e.target.closest('#ms-menu-btn')) { setSidebar(true); return; }
    if (e.target.closest('#dash-close-btn') || e.target.id === 'dash-backdrop') { setSidebar(false); return; }
    if (e.target.closest('#dash-nav a') && innerWidth < 1024) setSidebar(false);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('sb-open')) setSidebar(false); });
  addEventListener('resize', () => { if (innerWidth >= 1024) setSidebar(false); }, { passive: true });

  /* ---------- Nút trong sidebar uỷ quyền cho nút gốc (giữ nguyên logic cũ) ---------- */
  const proxy = (from, to) => { const a = $(from); if (a) a.addEventListener('click', () => { setSidebar(false); const t = $(to); if (t) t.click(); }); };
  proxy('dash-ai-btn', 'ai-box-fab');
  proxy('qa-ai', 'ai-box-fab');
  proxy('dash-login-btn', 'nav-login-btn');

  /* ---------- Scroll-spy + tiến độ cuộn ---------- */
  const SECS = ['dash-overview', 'hero', 'experience', 'projects', 'skills', 'contact'];
  const SLUG = { 'dash-overview': 'overview', hero: 'about', experience: 'experience', projects: 'projects', skills: 'skills', contact: 'contact' };
  let ticking = false;
  function onScroll() {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    const pct = h > 0 ? Math.min(100, Math.max(0, Math.round(y / h * 100))) : 0;
    if ($('sb-scroll')) $('sb-scroll').textContent = pct + '%';
    if ($('sb-scroll-bar')) $('sb-scroll-bar').style.width = pct + '%';
    let cur = isDash() ? 'dash-overview' : 'hero';
    SECS.forEach(id => {
      const el = $(id);
      if (!el || el.offsetParent === null) return;
      if (el.getBoundingClientRect().top < innerHeight * 0.38) cur = id;
    });
    if (h > 0 && y >= h - 8) cur = 'contact';
    document.querySelectorAll('#dash-nav a').forEach(a => a.classList.toggle('active', a.dataset.sec === cur));
    const slug = SLUG[cur] || cur;
    if ($('sb-section')) $('sb-section').textContent = slug;
    if ($('dash-crumb-now')) $('dash-crumb-now').textContent = slug;
    ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- Số liệu phiên & hiệu suất đo thật ---------- */
  const t0 = Date.now();
  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  setInterval(() => {
    const t = fmt(Math.floor((Date.now() - t0) / 1000));
    if ($('sb-session')) $('sb-session').textContent = t;
    if ($('ms-session')) $('ms-session').textContent = t;
  }, 1000);

  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav && $('sb-ttfb')) $('sb-ttfb').textContent = Math.max(1, Math.round(nav.responseStart)) + 'ms';
    const setLoad = () => {
      const n = performance.getEntriesByType('navigation')[0];
      if (n && n.loadEventEnd > 0 && $('sb-load')) $('sb-load').textContent = (n.loadEventEnd / 1000).toFixed(2) + 's';
    };
    if (document.readyState === 'complete') setTimeout(setLoad, 50); else addEventListener('load', () => setTimeout(setLoad, 50));
  } catch (_) {}

  let frames = 0, last = performance.now();
  (function fps(now) {
    frames++;
    if (now - last >= 1000) {
      if ($('sb-fps') && isDash()) $('sb-fps').textContent = Math.min(60, frames) + 'fps';
      frames = 0; last = now;
    }
    if (!document.hidden) requestAnimationFrame(fps); else setTimeout(() => requestAnimationFrame(fps), 1000);
  })(performance.now());

  /* ---------- KPI & biểu đồ từ dữ liệu dự án thật ---------- */
  let data = null;
  function countUp(el, to) {
    if (!el) return;
    if (reduce || to === 0) { el.textContent = String(to); return; }
    const start = performance.now(), dur = 900;
    (function step(n) {
      const k = Math.min(1, (n - start) / dur);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    })(start);
  }

  function compute(list) {
    const cats = {}, years = {}, tech = {};
    let feat = 0;
    list.forEach(p => {
      const c = String(p.category || 'corporate');
      if (!CATS[c]) CATS[c] = String(p.cl || (window.__CATS && window.__CATS[c]) || c);
      cats[c] = (cats[c] || 0) + 1;
      const y = String(p.year || '').trim();
      if (y) years[y] = (years[y] || 0) + 1;
      if (p.featured) feat++;
      (Array.isArray(p.tech) ? p.tech : []).forEach(t => {
        const k = String(t || '').trim();
        if (k) { const key = k.toLowerCase(); tech[key] = tech[key] || { n: k, c: 0 }; tech[key].c++; }
      });
    });
    return { total: list.length, feat, cats, years, tech };
  }

  function paint(d) {
    data = d;
    if ($('sb-proj-badge')) $('sb-proj-badge').textContent = String(d.total);
    if ($('ms-proj')) $('ms-proj').textContent = String(d.total);
    if ($('kpi-feat')) $('kpi-feat').textContent = d.feat + ' nổi bật';

    const max = Math.max(1, ...Object.values(d.cats));
    if ($('dash-cat-bars')) {
      $('dash-cat-bars').innerHTML = Object.entries(CATS).filter(([k]) => d.cats[k]).map(([k, label]) => {
        const n = d.cats[k];
        return '<div class="dash-bar-row"><span class="text-slate-300 truncate">' + esc(label) + '</span><div class="dash-bar-track"><i data-w="' + Math.round(n / max * 100) + '"></i></div><b class="font-mono-code text-white">' + n + '</b></div>';
      }).join('') || '<p class="text-xs text-slate-400">Chưa có dữ liệu.</p>';
    }
    const ys = Object.entries(d.years).sort((a, b) => a[0].localeCompare(b[0])).slice(-6);
    const ymax = Math.max(1, ...ys.map(y => y[1]));
    if ($('dash-year-cols')) {
      $('dash-year-cols').innerHTML = ys.map(([y, n]) =>
        '<div class="dash-col h-full"><span class="text-xs font-mono-code text-white">' + n + '</span><div class="flex-1 min-h-0 w-full flex items-end justify-center"><div class="col-bar" data-h="' + Math.max(8, Math.round(n / ymax * 100)) + '"></div></div><span class="text-[11px] font-mono-code text-slate-400">' + esc(y) + '</span></div>'
      ).join('') || '<p class="text-xs text-slate-400">Chưa có dữ liệu.</p>';
    }
    const top = Object.values(d.tech).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n)).slice(0, 10);
    if ($('dash-tech-chips')) {
      $('dash-tech-chips').innerHTML = top.map(t => '<span class="dash-chip">' + esc(t.n) + '<b>×' + t.c + '</b></span>').join('');
    }
    if (isDash()) animateOverview();
  }

  function animateOverview() {
    if (!data) return;
    const k = [['kpi-projects', data.total], ['kpi-cats', Object.keys(data.cats).length], ['kpi-tech', Object.keys(data.tech).length], ['kpi-years', Math.max(1, new Date().getFullYear() - 2019)]];
    k.forEach(([id, v]) => countUp($(id), v));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelectorAll('#dash-cat-bars i[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
      document.querySelectorAll('#dash-year-cols .col-bar[data-h]').forEach(i => { i.style.height = i.dataset.h + '%'; });
    }));
  }

  async function load() {
    try {
      if (window.cloudy && window.cloudy.enabled && typeof window.cloudy.listProjects === 'function') {
        const d = await window.cloudy.listProjects();
        if (Array.isArray(d) && d.length) return d;
      }
    } catch (_) {}
    const r = await fetch('data/projects.json?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  // firebase.js là module nên có thể chạy sau; đợi 1 nhịp để window.cloudy sẵn sàng
  async function loadCatNames() {
    try {
      if (window.cloudy && window.cloudy.enabled && typeof window.cloudy.listCategories === 'function') {
        const d = await window.cloudy.listCategories();
        if (Array.isArray(d) && d.length) { Object.keys(CATS).forEach(k => delete CATS[k]); d.forEach(c => { if (c && c.id && c.name) CATS[c.id] = String(c.name); }); }
      }
    } catch (_) {}
  }
  const boot = () => loadCatNames().then(load).then(l => paint(compute(l))).catch(() => paint(compute([])));
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);

  /* ---------- Đăng nhập: cập nhật nhãn nút trong sidebar theo trạng thái admin ---------- */
  const lbl = $('nav-login-label');
  if (lbl && $('dash-login-label')) {
    new MutationObserver(() => { $('dash-login-label').textContent = lbl.textContent === 'Admin' ? 'Vào trang Quản trị' : 'Đăng nhập Admin'; })
      .observe(lbl, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- Ngày hiện tại ---------- */
  if ($('dash-date')) {
    try {
      $('dash-date').textContent = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) + ' • Số liệu lấy trực tiếp từ danh sách dự án đang hiển thị.';
    } catch (_) {}
  }

  /* ---------- Khởi tạo: khôi phục giao diện khách đã chọn lần trước ---------- */
  let desk = 'landing';
  try { const s = localStorage.getItem(KEY); if (s === 'dashboard' || s === 'landing') desk = s; } catch (_) {}
  if (location.hash === '#dashboard') desk = 'dashboard';
  // Desktop: giữ nguyên Landing (hoặc lựa chọn của khách). Mobile/Tablet: luôn là Dashboard gọn.
  const auto = () => applyView(MQ.matches ? 'dashboard' : desk, false);
  auto();
  const onMQ = () => { if (!MQ.matches) { try { const s = localStorage.getItem(KEY); if (s === 'dashboard' || s === 'landing') desk = s; } catch (_) {} } auto(); };
  if (MQ.addEventListener) MQ.addEventListener('change', onMQ); else MQ.addListener(onMQ);
  onScroll();
})();
