document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));

  /* ====== INTRO ĐẦU TRANG ====== */
  const splash = $('intro-splash');
  const skipBtn = $('intro-skip-btn');
  let introDismissed = false;

  function dismissIntro() {
    if (introDismissed) return;
    introDismissed = true;
    document.body.classList.remove('intro-active');
    if (!splash) return;
    splash.classList.add('is-hiding');
    setTimeout(() => {
      if (splash && splash.parentNode) splash.remove();
    }, 600);
  }

  if (reduce || !splash) {
    dismissIntro();
  } else {
    if (skipBtn) skipBtn.addEventListener('click', dismissIntro);
    const introTimer = setTimeout(dismissIntro, 1100);
    window.addEventListener('load', () => {
      clearTimeout(introTimer);
      setTimeout(dismissIntro, 350);
    }, { once: true });
  }

  const CONTACT_EMAIL = (window.ADMIN_EMAIL || 'nguyenthanhdo11b5@gmail.com').trim();

  /**
   * Lưu liên hệ lên Firestore (nếu có Firebase) và gửi thông báo về Gmail.
   */
  async function sendLead({ name, contact, service, message, source }) {
    const cleanData = {
      name: String(name || '').trim(),
      contact: String(contact || '').trim(),
      service: String(service || 'Tư vấn nhanh').trim(),
      message: String(message || '').trim(),
      source: String(source || 'Website').trim()
    };

    const payload = {
      'Họ tên khách': cleanData.name,
      'SĐT / Zalo / Email': cleanData.contact,
      'Dịch vụ quan tâm': cleanData.service,
      'Nội dung yêu cầu': cleanData.message,
      'Nguồn gửi': cleanData.source,
      'Thời gian': new Date().toLocaleString('vi-VN'),
      _subject: `[Cloudy Dont] Liên hệ mới từ ${cleanData.name} (${cleanData.source})`,
      _template: 'table',
      _captcha: 'false',
      _replyto: /@/.test(cleanData.contact) ? cleanData.contact : CONTACT_EMAIL
    };

    let mailSent = false;
    try {
      const r = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(CONTACT_EMAIL), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json().catch(() => ({}));
      mailSent = Boolean(r.ok && (d.success === true || d.success === 'true'));
      if (!mailSent) throw new Error('FormSubmit response not ok');
    } catch (_) {
      mailSent = false;
    }

    if (window.cloudy && window.cloudy.enabled && typeof window.cloudy.createInquiry === 'function') {
      try {
        await window.cloudy.createInquiry({ ...cleanData, mailSent });
      } catch (e) {
        console.warn('Không lưu được liên hệ lên Firestore:', e);
      }
    }

    if (!mailSent) {
      try {
        const body = [
          `Họ tên: ${cleanData.name}`,
          `Liên hệ: ${cleanData.contact}`,
          `Dịch vụ: ${cleanData.service}`,
          `Nguồn: ${cleanData.source}`,
          `Nội dung:\n${cleanData.message}`
        ].join('\n');
        location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(payload._subject)}&body=${encodeURIComponent(body)}`;
      } catch (_) {}
    }

    return true;
  }

  /* ====== TOAST ====== */
  function showToast(msg, type = 'success') {
    const container = $('toast-container');
    if (!container) return;
    const t = document.createElement('div');
    t.className = 'pointer-events-auto glass-card px-4 py-3 border border-white/15 shadow-2xl flex items-center gap-3 -translate-y-3 opacity-0 transition-all duration-300';
    const ico = { success: 'checkCircle', error: 'alert', info: 'info', theme: 'palette' }[type] || 'info';
    t.innerHTML = `<span class="shrink-0 text-theme-gradient" style="color:var(--primary-light)">${window.ic(ico, 'w-5 h-5')}</span><span class="text-xs sm:text-sm font-medium text-white">${esc(msg)}</span>`;
    container.appendChild(t);
    requestAnimationFrame(() => t.classList.remove('-translate-y-3', 'opacity-0'));
    setTimeout(() => {
      t.classList.add('-translate-y-3', 'opacity-0');
      setTimeout(() => t.remove(), 300);
    }, 3800);
  }

  /* ====== PARTICLES (nhẹ, tự dừng khi ẩn tab) ====== */
  const cv = $('particle-canvas');
  const cx = cv ? cv.getContext('2d') : null;
  let parts = [], raf;

  function sizeCv() {
    if (!cv || !cx) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = innerWidth * d;
    cv.height = innerHeight * d;
    cx.setTransform(d, 0, 0, d, 0, 0);
  }

  function initParts() {
    const n = innerWidth < 640 ? 20 : 42;
    parts = Array.from({ length: n }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: Math.random() * 1.8 + 0.5,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      a: Math.random() * 0.5 + 0.15
    }));
  }

  function loop() {
    if (!cv || !cx) return;
    cx.clearRect(0, 0, innerWidth, innerHeight);
    const c = getComputedStyle(document.documentElement).getPropertyValue('--primary-rgb').trim() || '6, 182, 212';
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = innerWidth;
      if (p.x > innerWidth) p.x = 0;
      if (p.y < 0) p.y = innerHeight;
      if (p.y > innerHeight) p.y = 0;
      cx.beginPath();
      cx.arc(p.x, p.y, p.r, 0, 6.283);
      cx.fillStyle = `rgba(${c},${p.a})`;
      cx.fill();
    }
    raf = requestAnimationFrame(loop);
  }

  if (cv && cx) {
    sizeCv();
    initParts();
    if (!reduce) loop();
    addEventListener('resize', () => {
      sizeCv();
      initParts();
    });
    document.addEventListener('visibilitychange', () => {
      if (reduce) return;
      document.hidden ? cancelAnimationFrame(raf) : loop();
    });
  }

  /* ====== THEMES (4 màu) + CHẾ ĐỘ 4 MÙA ====== */
  const mk = (p, pl, s, pr, sr, n) => ({ n, p, pl, s, pr, sr, g: `rgba(${pr}, 0.38)`, b: `rgba(${pr}, 0.28)`, gr: `linear-gradient(135deg, ${pl} 0%, ${s} 100%)` });
  const T = {
    cyan: mk('#06b6d4', '#22d3ee', '#3b82f6', '6, 182, 212', '59, 130, 246', 'Ocean'),
    violet: mk('#a78bfa', '#c4b5fd', '#ec4899', '167, 139, 250', '236, 72, 153', 'Aurora'),
    mint: mk('#14b8a6', '#2dd4bf', '#10b981', '20, 184, 166', '16, 185, 129', 'Emerald'),
    amber: mk('#f59e0b', '#fbbf24', '#f97316', '245, 158, 11', '249, 115, 22', 'Sunset')
  };
  const OLD = { indigo: 'violet', rose: 'violet' };
  const SEASONS = {
    spring: Object.assign(mk('#f472b6', '#f9a8d4', '#34d399', '244, 114, 182', '52, 211, 153', 'Mùa Xuân'), { ic: 'flower' }),
    summer: Object.assign(mk('#f59e0b', '#fcd34d', '#0ea5e9', '245, 158, 11', '14, 165, 233', 'Mùa Hạ'), { ic: 'sun' }),
    autumn: Object.assign(mk('#f97316', '#fb923c', '#b45309', '249, 115, 22', '180, 83, 9', 'Mùa Thu'), { ic: 'leaf' }),
    winter: Object.assign(mk('#7dd3fc', '#e0f2fe', '#f43f5e', '125, 211, 252', '244, 63, 94', 'Đông · Giáng Sinh'), { ic: 'snow' })
  };
  let curTheme = 'cyan', curSeason = 'off', fxOn = true;
  const root = document.documentElement;

  function paintVars() {
    const t = SEASONS[curSeason] || T[curTheme] || T.cyan;
    const r = root.style;
    r.setProperty('--primary', t.p); r.setProperty('--primary-light', t.pl); r.setProperty('--secondary', t.s);
    r.setProperty('--primary-rgb', t.pr); r.setProperty('--secondary-rgb', t.sr);
    r.setProperty('--glow', t.g); r.setProperty('--border-glass', t.b); r.setProperty('--gradient', t.gr);
    root.dataset.season = curSeason;
    document.querySelectorAll('.swatch-btn').forEach(b => b.classList.toggle('active', curSeason === 'off' && b.dataset.theme === curTheme));
    document.querySelectorAll('button[data-season]').forEach(b => b.classList.toggle('active', b.dataset.season === curSeason));
    const fx = $('fx-toggle'); if (fx) { fx.checked = fxOn; fx.disabled = curSeason === 'off'; }
    document.querySelectorAll('.season-now').forEach(e => { e.textContent = curSeason === 'off' ? T[curTheme].n : t.n; });
    const mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.content = '#060913';
  }
  function wash() {
    if (reduce) return;
    const d = document.createElement('div');
    d.className = 'season-wash';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1100);
  }
  function save() { try { localStorage.setItem('cloudy_theme', curTheme); localStorage.setItem('cloudy_season', curSeason); localStorage.setItem('cloudy_fx', fxOn ? '1' : '0'); } catch (_) {} }

  function applyTheme(k, notify) {
    curTheme = T[k] ? k : (OLD[k] || 'cyan');
    curSeason = 'off';
    paintVars(); fxStart(); save(); wash();
    if (notify) showToast('Đã đổi tông màu sang ' + T[curTheme].n, 'theme');
  }
  function applySeason(k, notify) {
    curSeason = SEASONS[k] ? k : 'off';
    paintVars(); fxStart(); save(); wash();
    if (notify) showToast(curSeason === 'off' ? 'Đã tắt chế độ mùa' : 'Chế độ ' + SEASONS[curSeason].n + (fxOn ? ' · hiệu ứng đang bật' : ''), 'theme');
  }

  /* --- Hiệu ứng mùa (canvas nhẹ, tự dừng khi ẩn tab / tắt) --- */
  let fxCv = null, fxCtx = null, fxRaf = 0, fxP = [], fxW = 0, fxH = 0;
  const FX_COL = { spring: ['#f9a8d4', '#fbcfe8', '#f472b6', '#bbf7d0'], summer: ['#fde68a', '#fcd34d', '#7dd3fc', '#ffffff'], autumn: ['#f97316', '#fb923c', '#d97706', '#b45309', '#dc2626'], winter: ['#ffffff', '#e0f2fe', '#bae6fd', '#fecaca'] };
  function fxSize() { if (!fxCv) return; const d = Math.min(devicePixelRatio || 1, 2); fxW = innerWidth; fxH = innerHeight; fxCv.width = fxW * d; fxCv.height = fxH * d; fxCtx.setTransform(d, 0, 0, d, 0, 0); }
  function fxMake(init) {
    const c = FX_COL[curSeason], big = curSeason === 'spring' || curSeason === 'autumn';
    return { x: Math.random() * fxW, y: init ? Math.random() * fxH : (curSeason === 'summer' ? fxH + 10 : -12), r: curSeason === 'winter' ? 1.2 + Math.random() * 2.6 : (big ? 4 + Math.random() * 5 : 1 + Math.random() * 2.4), vy: curSeason === 'summer' ? -(0.2 + Math.random() * 0.5) : 0.35 + Math.random() * (curSeason === 'winter' ? 0.9 : 0.8), vx: (Math.random() - 0.5) * 0.4, ph: Math.random() * 6.28, sw: 0.4 + Math.random() * 0.9, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.04, col: c[(Math.random() * c.length) | 0], a: 0.55 + Math.random() * 0.4 };
  }
  function fxFrame() {
    fxRaf = requestAnimationFrame(fxFrame);
    fxCtx.clearRect(0, 0, fxW, fxH);
    for (const p of fxP) {
      p.ph += 0.02; p.y += p.vy; p.x += p.vx + Math.sin(p.ph) * p.sw; p.rot += p.vr;
      if (p.y > fxH + 14 || p.y < -16 || p.x < -20 || p.x > fxW + 20) Object.assign(p, fxMake(false), { x: Math.random() * fxW });
      fxCtx.globalAlpha = curSeason === 'summer' ? p.a * (0.5 + 0.5 * Math.sin(p.ph * 2)) : p.a;
      fxCtx.fillStyle = p.col;
      fxCtx.save(); fxCtx.translate(p.x, p.y); fxCtx.rotate(p.rot);
      fxCtx.beginPath();
      if (curSeason === 'spring') fxCtx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.28);
      else if (curSeason === 'autumn') { fxCtx.moveTo(0, -p.r); fxCtx.quadraticCurveTo(p.r, 0, 0, p.r); fxCtx.quadraticCurveTo(-p.r, 0, 0, -p.r); }
      else { if (curSeason === 'summer') { fxCtx.shadowColor = p.col; fxCtx.shadowBlur = 8; } fxCtx.arc(0, 0, p.r, 0, 6.28); }
      fxCtx.fill(); fxCtx.restore(); fxCtx.shadowBlur = 0;
    }
  }
  function fxStop() { cancelAnimationFrame(fxRaf); fxRaf = 0; if (fxCtx) fxCtx.clearRect(0, 0, fxW, fxH); if (fxCv) fxCv.style.opacity = '0'; }
  function fxStart() {
    fxStop();
    if (curSeason === 'off' || !fxOn || reduce) return;
    if (!fxCv) {
      fxCv = document.createElement('canvas');
      fxCv.id = 'season-canvas';
      fxCv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fxCv);
      fxCtx = fxCv.getContext('2d');
      addEventListener('resize', fxSize, { passive: true });
      document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(fxRaf); fxRaf = 0; } else if (curSeason !== 'off' && fxOn && !reduce && !fxRaf) fxFrame(); });
    }
    fxSize();
    const n = innerWidth < 640 ? 22 : 44;
    fxP = Array.from({ length: n }, () => fxMake(true));
    fxCv.style.opacity = '1';
    fxFrame();
  }

  /* --- Popover chọn màu / mùa --- */
  const pop = $('theme-pop');
  function placePop(btn) {
    if (!pop) return;
    if (innerWidth < 640) { pop.style.top = ''; pop.style.left = ''; pop.style.right = ''; return; }
    const r = btn.getBoundingClientRect(), w = 300;
    pop.style.top = Math.min(r.bottom + 10, innerHeight - 20) + 'px';
    pop.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + 'px';
    pop.style.right = 'auto';
  }
  function popOpen(btn) { if (!pop) return; placePop(btn); pop.hidden = false; requestAnimationFrame(() => pop.classList.add('open')); $('theme-pop-bd') && $('theme-pop-bd').classList.add('open'); }
  function popClose() { if (!pop) return; pop.classList.remove('open'); $('theme-pop-bd') && $('theme-pop-bd').classList.remove('open'); setTimeout(() => { if (!pop.classList.contains('open')) pop.hidden = true; }, 200); }
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-theme-open]');
    if (o) { e.stopPropagation(); pop && pop.classList.contains('open') ? popClose() : popOpen(o); return; }
    const sw = e.target.closest('.swatch-btn');
    if (sw) { applyTheme(sw.dataset.theme, true); return; }
    const se = e.target.closest('button[data-season]');
    if (se) { applySeason(se.dataset.season, true); return; }
    if (e.target.closest('#theme-pop-close') || e.target.id === 'theme-pop-bd') popClose();
    else if (pop && pop.classList.contains('open') && !e.target.closest('#theme-pop')) popClose();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') popClose(); });
  if ($('fx-toggle')) $('fx-toggle').addEventListener('change', e => { fxOn = e.target.checked; save(); fxStart(); showToast(fxOn ? 'Đã bật hiệu ứng mùa' : 'Đã tắt hiệu ứng mùa', 'info'); });

  try {
    const st = localStorage.getItem('cloudy_theme'); if (st) curTheme = T[st] ? st : (OLD[st] || 'cyan');
    const ss = localStorage.getItem('cloudy_season'); if (ss && SEASONS[ss]) curSeason = ss;
    fxOn = localStorage.getItem('cloudy_fx') !== '0';
  } catch (_) {}
  paintVars();
  setTimeout(fxStart, 600);

  /* ====== MOBILE MENU ====== */
  const mm = $('mobile-menu'), mb = $('mobile-menu-btn');
  function setMenu(open) {
    if (!mm || !mb) return;
    mm.classList.toggle('hidden', !open);
    const icoOpen = $('menu-icon-open'), icoClose = $('menu-icon-close');
    if (icoOpen) icoOpen.classList.toggle('hidden', open);
    if (icoClose) icoClose.classList.toggle('hidden', !open);
    mb.setAttribute('aria-expanded', String(open));
  }
  if (mb && mm) {
    mb.addEventListener('click', () => setMenu(mm.classList.contains('hidden')));
    document.querySelectorAll('.mobile-nav-link').forEach(l => l.addEventListener('click', () => setMenu(false)));
  }

  /* ====== AVATAR "CLOUDY" ====== */
  const CLOUD = (uid, bg, extra) => `<svg viewBox="0 0 320 320" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="g${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--primary)"/><stop offset="1" stop-color="var(--secondary)"/></linearGradient>
<linearGradient id="c${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe3ff"/></linearGradient>
<radialGradient id="r${uid}" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="var(--primary)" stop-opacity=".35"/><stop offset="1" stop-color="var(--primary)" stop-opacity="0"/></radialGradient></defs>
<rect width="320" height="320" fill="${bg}"/><circle cx="160" cy="160" r="150" fill="url(#r${uid})"/>
${extra.back || ''}
<g class="cloud-drift"><path d="M82 212c-26 0-44-17-44-39 0-20 15-36 36-38 4-27 28-46 56-46 24 0 44 13 53 33 5-2 11-3 17-3 28 0 51 20 51 47 0 25-19 46-45 46z" fill="url(#c${uid})"/>
<ellipse cx="116" cy="178" rx="14" ry="9" fill="#fda4af" opacity=".55"/><ellipse cx="204" cy="178" rx="14" ry="9" fill="#fda4af" opacity=".55"/>
${extra.face}</g>
${extra.front || ''}</svg>`;
  const EYES = `<g class="blink"><ellipse cx="136" cy="160" rx="8" ry="11" fill="#0f172a"/><ellipse cx="184" cy="160" rx="8" ry="11" fill="#0f172a"/><circle cx="139" cy="156" r="3" fill="#fff"/><circle cx="187" cy="156" r="3" fill="#fff"/></g>`;
  const SMILE = `<path d="M146 183q14 14 28 0" fill="none" stroke="#7c2d12" stroke-width="4" stroke-linecap="round"/>`;
  const AV = [
    CLOUD(1, '#0b1222', { back: `<g fill="var(--primary-light)" opacity=".8"><circle cx="48" cy="60" r="3"/><circle cx="270" cy="84" r="2.5"/><circle cx="244" cy="40" r="2"/></g><g class="float-y"><rect x="212" y="54" width="62" height="28" rx="9" fill="#0f172a" stroke="var(--primary)" stroke-width="1.5"/><text x="243" y="73" text-anchor="middle" fill="#fff" font-family="monospace" font-size="12" font-weight="bold">&lt;/&gt;</text></g>`, face: EYES + SMILE + `<rect x="112" y="146" width="48" height="30" rx="10" fill="none" stroke="var(--primary)" stroke-width="3.5"/><rect x="160" y="146" width="48" height="30" rx="10" fill="none" stroke="var(--primary)" stroke-width="3.5"/><line x1="156" y1="158" x2="164" y2="158" stroke="var(--primary)" stroke-width="3.5"/>`, front: `<path d="M96 262h128l12 30H84z" fill="url(#g1)" opacity=".9"/><rect x="108" y="244" width="104" height="22" rx="6" fill="#111827" stroke="var(--primary-light)" stroke-width="2"/>` }),
    CLOUD(2, '#080c18', { back: `<circle cx="160" cy="160" r="122" fill="none" stroke="var(--primary)" stroke-width="1.5" stroke-dasharray="6 7" opacity=".45"/><g fill="var(--primary-light)"><path d="M70 96l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" opacity=".9"/><path d="M262 118l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></g>`, face: EYES + `<ellipse cx="160" cy="188" rx="10" ry="8" fill="#7c2d12"/><ellipse cx="160" cy="191" rx="6" ry="4" fill="#fb7185"/>`, front: `<path d="M96 150c0-46 128-46 128 0" fill="none" stroke="var(--primary)" stroke-width="10" stroke-linecap="round"/><rect x="82" y="140" width="24" height="46" rx="11" fill="#0f172a" stroke="var(--primary-light)" stroke-width="3"/><rect x="214" y="140" width="24" height="46" rx="11" fill="#0f172a" stroke="var(--primary-light)" stroke-width="3"/>` }),
    CLOUD(3, '#0a0f1c', { back: `<polygon points="160,20 288,92 288,228 160,300 32,228 32,92" fill="none" stroke="var(--primary)" stroke-width="1.5" opacity=".35"/><g stroke="var(--primary-light)" stroke-width="3" stroke-linecap="round" opacity=".85" class="float-y"><path d="M70 236l-6 10M90 246l-6 10M236 240l-6 10M256 232l-6 10"/></g>`, face: `<path d="M124 160q12-12 24 0M172 160q12-12 24 0" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/><path d="M142 180h36c0 14-8 22-18 22s-18-8-18-22z" fill="#7c2d12"/><path d="M148 180h24v6h-24z" fill="#fff"/>`, front: `<g class="float-y"><rect x="206" y="40" width="78" height="30" rx="10" fill="var(--primary)" opacity=".2" stroke="var(--primary)" stroke-width="1.5"/><text x="245" y="60" text-anchor="middle" fill="#fff" font-family="monospace" font-size="12" font-weight="bold">99+ SEO</text></g>` })
  ];
  const avC = $('avatar-svg-container'), avImg = $('avatar-uploaded-img');
  let ai = 0, uploaded = null;

  function paintSmall() {
    const h = uploaded
      ? `<img src="${esc(uploaded)}" alt="Cloudy Dont" class="w-full h-full object-cover"/>`
      : AV[ai].replace(/id="(g|c|r)(\d)"/g, 'id="s$1$2"').replace(/url\(#(g|c|r)(\d)\)/g, 'url(#s$1$2)').replace(/class="(float-y|cloud-drift|blink)"/g, '');
    if ($('nav-avatar')) $('nav-avatar').innerHTML = h;
    if ($('chat-avatar')) $('chat-avatar').innerHTML = h;
    if ($('sb-avatar')) $('sb-avatar').innerHTML = h;
  }

  function renderAv(i) {
    if (!avC || !avImg) return;
    avImg.classList.add('hidden');
    avC.classList.remove('hidden');
    avC.innerHTML = AV[i];
    if ($('avatar-style-idx')) $('avatar-style-idx').textContent = i + 1;
    paintSmall();
  }

  renderAv(0);
  if ($('btn-switch-avatar')) {
    $('btn-switch-avatar').addEventListener('click', () => {
      uploaded = null;
      ai = (ai + 1) % AV.length;
      renderAv(ai);
      showToast('Đã chuyển sang mẫu Avatar #' + (ai + 1), 'info');
    });
  }
  if ($('avatar-upload-input')) {
    $('avatar-upload-input').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (!f.type.startsWith('image/')) return showToast('Vui lòng chọn tệp hình ảnh.', 'error');
      const rd = new FileReader();
      rd.onload = ev => {
        uploaded = ev.target.result;
        if (avImg && avC) {
          avImg.src = uploaded;
          avC.classList.add('hidden');
          avImg.classList.remove('hidden');
        }
        paintSmall();
        showToast('Đã cập nhật ảnh đại diện!', 'success');
      };
      rd.readAsDataURL(f);
    });
  }

  const tilt = $('avatar-tilt-area'), card3 = $('avatar-3d-card');
  if (tilt && card3) {
    if (matchMedia('(hover:hover)').matches && !reduce) {
      tilt.addEventListener('mousemove', e => {
        const r = tilt.getBoundingClientRect();
        const rx = (((e.clientY - r.top) - r.height / 2) / (r.height / 2) * -6).toFixed(2);
        const ry = (((e.clientX - r.left) - r.width / 2) / (r.width / 2) * 6).toFixed(2);
        card3.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      });
      tilt.addEventListener('mouseleave', () => { card3.style.transform = ''; });
    } else {
      tilt.addEventListener('touchmove', e => {
        const t = e.touches[0], r = tilt.getBoundingClientRect();
        card3.style.transform = `rotateX(${(((t.clientY - r.top) - r.height / 2) / (r.height / 2) * -5).toFixed(2)}deg) rotateY(${(((t.clientX - r.left) - r.width / 2) / (r.width / 2) * 5).toFixed(2)}deg)`;
      }, { passive: true });
      tilt.addEventListener('touchend', () => { card3.style.transform = ''; });
    }
  }

  /* ====== TYPING EFFECT ====== */
  const words = ['Website Hiệu Năng Cao', 'Hệ Sinh Thái Số', 'Trải Nghiệm Booking', 'Giao Diện WordPress Đẹp'];
  const tt = $('typed-text');
  if (tt) {
    if (reduce) {
      tt.textContent = words[0];
    } else {
      let w = 0, c = 0, del = false;
      (function tick() {
        const full = words[w];
        tt.textContent = full.slice(0, c);
        if (!del && c < full.length) { c++; setTimeout(tick, 70); }
        else if (!del) { del = true; setTimeout(tick, 1600); }
        else if (c > 0) { c--; setTimeout(tick, 35); }
        else { del = false; w = (w + 1) % words.length; setTimeout(tick, 300); }
      })();
    }
  }

  /* ====== TIMELINE & SKILLS ====== */
  const EXP = [
    ['Lead Frontend & WordPress Systems Architect', 'Hệ sinh thái Webo.vn & Các dự án đối tác chiến lược', '2023 — Hiện tại', 'Trực tiếp thiết kế kiến trúc giao diện và lập trình hệ thống cho nền tảng <strong>Webo.vn</strong>, cổng tài liệu kỹ thuật <strong>Doc.webo.vn</strong>, nền tảng đặt lịch <strong>Bookedin.vn</strong> và chuỗi mạng lưới site tĩnh SEO đa vùng miền (TP.HCM, Hà Nội, Huế).', ['WordPress Custom Core', 'PHP 8 & REST API', 'CSS Grid / UI Motion', 'Core Web Vitals 98+']],
    ['Fullstack Web & Booking Solution Developer', 'Du lịch, Ô tô & Giáo dục (Vũng Tàu Trip, Mitsubishi 7 Stars, Panna Edu)', '2021 — 2023', 'Phát triển bộ lọc phân cấp đa tầng tùy chỉnh cho cổng du lịch <strong>Vũng Tàu Trip</strong>, hệ thống đặt vé <strong>Thuyền Nhiêu Lộc</strong>, tính năng dự toán lăn bánh cho <strong>Mitsubishi Ô tô 7 Stars</strong> và hệ thống đào tạo <strong>Panna Edu Đà Nẵng</strong>.', ['Flatsome / Elementor Pro', 'WooCommerce Booking', 'JavaScript ES6+', 'Technical SEO']],
    ['Frontend UI/UX & Creative Web Designer', 'Freelance & Digital Agency Projects', '2019 — 2021', 'Thiết kế và chuyển đổi giao diện từ Figma sang HTML/CSS/JS thuần và WordPress chuẩn Responsive Mobile-First cho doanh nghiệp, trung tâm thể thao như <strong>Taekwondo Thành Minh</strong> và các thương hiệu bán lẻ.', ['HTML5 / SCSS', 'Tailwind CSS', 'SVG & Micro-interactions']]
  ];
  if ($('timeline')) {
    $('timeline').innerHTML = '<div class="timeline-line absolute left-3 sm:left-5 top-2 bottom-2 w-0.5 rounded-full"></div>' + EXP.map((e, i) => `
<div class="relative reveal reveal-up" style="--reveal-delay:${i * 80}ms"><div class="timeline-dot absolute -left-[27px] sm:-left-[35px] top-6 w-4 h-4 rounded-full"></div>
<div class="glass-card p-5 sm:p-7"><div class="flex flex-wrap items-start justify-between gap-2 mb-3"><div><h3 class="text-base sm:text-xl font-bold text-white">${esc(e[0])}</h3><p class="text-sm font-medium text-theme-gradient">${esc(e[1])}</p></div><span class="px-3 py-1 rounded-full text-xs font-mono-code theme-badge">${esc(e[2])}</span></div>
<p class="text-slate-300 text-sm sm:text-base leading-relaxed mb-4">${e[3]}</p><div class="flex flex-wrap gap-2">${e[4].map(t => `<span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300">${esc(t)}</span>`).join('')}</div></div></div>`).join('');
  }

  const SK = [
    ['layers', 'WordPress Architecture', 'Xây dựng Custom Theme, Custom Post Type, bộ lọc đa tầng và hệ thống Multisite quy mô lớn.', ['Custom Theme', 'Multisite', 'ACF Pro / CPT', 'Custom Plugin']],
    ['cart', 'Flatsome, Elementor & Woo', 'Tùy biến chuyên sâu giao diện bán hàng, hệ thống booking lịch hẹn và luồng thanh toán tự động.', ['Flatsome UX', 'Elementor Pro', 'WooCommerce', 'Booking Engine']],
    ['terminal', 'Custom PHP / JS / CSS Grid', 'Lập trình logic xử lý dữ liệu sạch, không phụ thuộc plugin nặng nề, hiệu ứng mượt 60fps.', ['PHP 8.x / MySQL', 'JavaScript ES6+', 'CSS Grid / Tailwind', 'AJAX / REST API']],
    ['zap', 'UI/UX & Speed Performance', 'Tối ưu tốc độ tải trang dưới 1 giây, chuẩn hóa cấu trúc SEO Local & bảo mật hệ thống.', ['Core Web Vitals', 'Local SEO Schema', 'Static Site Gen', 'Cloudflare CDN']]
  ];
  if ($('skills-grid')) {
    $('skills-grid').innerHTML = SK.map((s, i) => `<div class="glass-card p-6 reveal reveal-up group" style="--reveal-delay:${i * 70}ms"><div class="w-12 h-12 rounded-xl bg-theme-gradient flex items-center justify-center mb-5 shadow-lg text-white group-hover:scale-105 transition-transform">${window.ic(s[0], 'w-6 h-6')}</div><h3 class="text-lg font-bold text-white mb-2">${esc(s[1])}</h3><p class="text-xs text-slate-400 mb-4 leading-relaxed">${esc(s[2])}</p><div class="flex flex-wrap gap-1.5">${s[3].map(t => `<span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200">${esc(t)}</span>`).join('')}</div></div>`).join('');
  }

  /* ====== DỰ ÁN (12) ====== */
  const L = (l, u) => ({ label: l, url: u });
  const M = (a, b, c, d) => [{ label: a[0], value: a[1] }, { label: b[0], value: b[1] }, { label: c[0], value: c[1] }, { label: d[0], value: d[1] }];
  const LIVE = ['Trạng thái', 'Live Production'];
  let PROJECTS = [
    { id: 1, title: 'Hệ sinh thái Webo.vn', subtitle: 'Nền tảng giải pháp thiết kế web đa ngành & hệ thống multisite chuyên nghiệp', category: 'ecosystem', cl: 'Hệ sinh thái & SaaS', year: '2025', urls: [L('webo.vn', 'https://webo.vn/')], summary: 'Nền tảng cung cấp giải pháp thiết kế website trọn gói, kho giao diện đa lĩnh vực tối ưu chuẩn SEO, tốc độ tải siêu nhanh và kiến trúc dễ mở rộng cho doanh nghiệp.', challenge: 'Cần xây dựng một nền tảng trung tâm vừa trình diễn trực quan hàng trăm mẫu giao diện đa ngành, vừa đảm bảo tốc độ tải trang nhanh và quy trình tư vấn tự động.', solution: 'Phát triển kiến trúc WordPress Custom kết hợp hệ thống phân loại kho giao diện thông minh, tối ưu mã nguồn CSS/JS tinh gọn và chuẩn hóa Schema SEO toàn trang.', tech: ['WordPress Custom', 'PHP 8', 'CSS Grid', 'JavaScript ES6+', 'Technical SEO'], metrics: M(['Điểm PageSpeed', '98/100'], ['Kho giao diện', '200+ Mẫu'], ['Tốc độ tải', '< 0.9s'], LIVE), mk: 0 },
    { id: 2, title: 'Vũng Tàu Trip — Cổng Du Lịch & Đặt Phòng', subtitle: 'Cổng thông tin du lịch, đặt phòng & bộ lọc phân cấp đa tầng tùy chỉnh cho Vũng Tàu', category: 'booking', cl: 'Du lịch & Booking', year: '2025', urls: [L('vungtautrip.vn', 'https://vungtautrip.vn/')], summary: 'Nền tảng khám phá du lịch, đặt villa/homestay, tour và ẩm thực tại Vũng Tàu với hệ thống bộ lọc phân cấp đa tầng tùy chỉnh theo khu vực, tiện ích và ngân sách.', challenge: 'Dữ liệu lưu trú, điểm tham quan và dịch vụ du lịch rất đa dạng; du khách cần bộ lọc kết hợp nhiều tiêu chí (gần biển, hồ bơi, sức chứa, mức giá) phản hồi tức thì.', solution: 'Lập trình bộ lọc phân cấp đa tầng (Hierarchical Multi-level Filter) bằng Custom PHP/AJAX kết hợp giao diện thẻ trực quan, tối ưu trải nghiệm đặt phòng trên di động.', tech: ['WordPress Custom', 'Hierarchical Filter', 'AJAX / PHP', 'Booking UI', 'Local SEO'], metrics: M(['Bộ lọc đa tầng', 'Real-time'], ['Tối ưu Mobile', '99/100'], ['Danh mục', 'Đa phân cấp'], LIVE), mk: 1 },
    { id: 3, title: 'Bookedin Vietnam — Nền Tảng Đặt Lịch Thông Minh', subtitle: 'Giải pháp đặt lịch hẹn & quản lý booking trực tuyến tối ưu chuyển đổi', category: 'booking', cl: 'Du lịch & Booking', year: '2025', urls: [L('bookedin.vn', 'https://bookedin.vn/')], summary: 'Nền tảng hỗ trợ doanh nghiệp dịch vụ, spa, phòng khám và lưu trú quản lý lịch hẹn khách hàng trực tuyến 24/7, giảm sai sót và tự động hóa quy trình xác nhận.', challenge: 'Khách đặt lịch qua tin nhắn rời rạc dễ chồng chéo khung giờ, thiếu nhắc lịch tự động và khó thống kê tỷ lệ lấp đầy.', solution: 'Thiết kế luồng đặt lịch 3 bước siêu mượt, giao diện trực quan theo khung giờ trống thực tế và tích hợp thông báo tự động qua email/webhook.', tech: ['Booking Architecture', 'Custom JS/CSS', 'WordPress / API', 'UX Flow Optimization'], metrics: M(['Thao tác đặt lịch', '3 Bước'], ['Hoạt động', '24/7 Auto'], ['Giao diện UI', 'Modern Clean'], LIVE), mk: 2 },
    { id: 4, title: 'Thuyền Nhiêu Lộc — Du Ngoạn Đường Thủy & Đặt Vé', subtitle: 'Website dịch vụ du lịch thuyền trên kênh Nhiêu Lộc - Thị Nghè & đặt vé trực tuyến', category: 'booking', cl: 'Du lịch & Booking', year: '2024', urls: [L('nhieulocboat.com', 'https://nhieulocboat.com/')], summary: 'Website giới thiệu hành trình khám phá Sài Gòn trên dòng kênh Nhiêu Lộc – Thị Nghè, tích hợp bảng giá tuyến thuyền, lịch khởi hành và đặt vé tour nhanh chóng.', challenge: 'Cần truyền tải vẻ đẹp du lịch đường thủy đặc trưng của TP.HCM tới du khách trong nước và quốc tế với quy trình đặt vé đơn giản.', solution: 'Xây dựng giao diện giàu hình ảnh, tích hợp form đặt vé chọn tuyến & khung giờ xuất bến tức thì, tối ưu hiển thị đa thiết bị.', tech: ['WordPress', 'Flatsome Custom', 'Tour Booking Form', 'SEO Du Lịch', 'Responsive UI'], metrics: M(['Tuyến du ngoạn', 'Đa khung giờ'], ['Đặt vé online', 'Tức thì'], ['Tương thích Mobile', '100%'], LIVE), mk: 3 },
    { id: 5, title: 'Giáo Dục Panna Edu Đà Nẵng', subtitle: 'Website trung tâm giáo dục & đào tạo tại Đà Nẵng chuẩn SEO & thân thiện phụ huynh', category: 'corporate', cl: 'Doanh nghiệp & Giáo dục', year: '2024', urls: [L('panna.edu.vn', 'https://panna.edu.vn/')], summary: 'Cổng thông tin đào tạo của Panna Edu tại Đà Nẵng: lộ trình học tập, đội ngũ giảng viên, tin tức giáo dục và đăng ký tư vấn khóa học.', challenge: 'Phụ huynh và học viên cần tra cứu rõ chương trình đào tạo theo độ tuổi, lịch khai giảng và đăng ký kiểm tra đầu vào thuận tiện.', solution: 'Thiết kế giao diện sáng sủa, phân cấp thông tin khoa học, tối ưu tốc độ tải và tích hợp biểu mẫu đăng ký tư vấn tự động.', tech: ['WordPress', 'Elementor / Custom CSS', 'Education Schema', 'Lead Capture', 'Speed Opt'], metrics: M(['Khu vực', 'Đà Nẵng'], ['Chuẩn SEO Edu', '96/100'], ['Đăng ký tư vấn', '1-Click Form'], LIVE), mk: 4 },
    { id: 6, title: 'Taekwondo Thành Minh — Võ Đường & Đào Tạo', subtitle: 'Trang thông tin võ đường, khóa học Taekwondo & quản lý lịch tập luyện', category: 'corporate', cl: 'Doanh nghiệp & Giáo dục', year: '2024', urls: [L('taekwondothanhminh.vn', 'https://taekwondothanhminh.vn/')], summary: 'Website CLB Võ thuật Taekwondo Thành Minh: lịch tập các cơ sở, chương trình huấn luyện từ cơ bản đến nâng cao và tin tức giải đấu.', challenge: 'Võ sinh và phụ huynh cần theo dõi lịch tập theo cấp đai, địa điểm cơ sở và đăng ký nhập học nhanh trên điện thoại.', solution: 'Thiết kế giao diện mạnh mẽ, năng động đúng tinh thần võ đạo, tích hợp bảng lịch tập trực quan theo thứ/ca và biểu mẫu đăng ký tập thử.', tech: ['WordPress', 'Custom Schedule Grid', 'Responsive Mobile UI', 'SEO Local'], metrics: M(['Lịch tập', 'Trực quan'], ['Đăng ký tập thử', 'Online 24/7'], ['Hiển thị Mobile', '100%'], LIVE), mk: 5 },
    { id: 7, title: 'Webo Documentation — Hệ Thống Tài Liệu Kỹ Thuật', subtitle: 'Cơ sở tri thức trực tuyến, hướng dẫn quản trị & quy trình vận hành web', category: 'ecosystem', cl: 'Hệ sinh thái & SaaS', year: '2025', urls: [L('doc.webo.vn', 'https://doc.webo.vn/')], summary: 'Cổng tài liệu hướng dẫn sử dụng, quản trị website, tối ưu SEO và xử lý kỹ thuật dành cho khách hàng và đội ngũ vận hành Webo.', challenge: 'Khách hàng sau bàn giao cần hệ thống hướng dẫn trực quan, dễ tra cứu từng bước thay vì các file PDF rời rạc khó cập nhật.', solution: 'Xây dựng cấu trúc Documentation 3 cột (cây danh mục trái, nội dung giữa, mục lục tự động phải) kèm thanh tìm kiếm tức thì.', tech: ['Documentation UX', 'Instant Search', 'Table of Contents JS', 'Clean Typography'], metrics: M(['Bố cục đọc', '3-Column Docs'], ['Tìm kiếm', 'Instant AJAX'], ['Giảm ticket hỗ trợ', '-65%'], LIVE), mk: 6 },
    { id: 8, title: 'Mạng Lưới Site Tĩnh Đa Vùng Miền (HCM • Hà Nội • Huế)', subtitle: '3 landing page dịch vụ thiết kế web tối ưu tốc độ & Local SEO 3 miền', category: 'static', cl: 'Hệ thống Site Tĩnh', year: '2025', urls: [L('websitehcm.vn', 'https://websitehcm.vn/'), L('websitehanoi.vn', 'https://websitehanoi.vn/'), L('websitehue.vn', 'https://websitehue.vn/')], summary: 'Mạng lưới website tĩnh phục vụ TP.HCM, Hà Nội và Huế. Tối ưu tuyệt đối tốc độ tải trang, điểm SEO địa phương và tỷ lệ chuyển đổi.', challenge: 'Cạnh tranh từ khóa thiết kế web tại các thành phố lớn đòi hỏi trang đích đạt Core Web Vitals gần như tuyệt đối và nội dung bản địa hóa sâu.', solution: 'Kiến trúc mã nguồn tĩnh tinh gọn (Zero-bloat HTML/CSS/JS), triển khai đồng bộ trên CDN cho cả 3 tên miền với dữ liệu LocalBusiness chuẩn hóa.', tech: ['Static Architecture', 'HTML5 / Tailwind / JS', 'Local SEO Schema', 'CDN Edge Cache'], metrics: M(['Số lượng site', '3 Vùng miền'], ['Tốc độ tải', '0.4s - 0.6s'], ['Core Web Vitals', '99/100'], ['Trạng thái', '3/3 Sites Live']), mk: 7 },
    { id: 9, title: 'Mitsubishi Ô tô 7 Stars — Showroom Chính Hãng', subtitle: 'Website đại lý Mitsubishi tích hợp bảng giá xe, dự toán lăn bánh & đăng ký lái thử', category: 'corporate', cl: 'Doanh nghiệp & Giáo dục', year: '2025', urls: [L('mitsubishioto7stars.com', 'https://mitsubishioto7stars.com/')], summary: 'Cổng showroom Mitsubishi 7 Stars với danh mục các dòng xe (Xpander, Xforce, Triton, Attrage...), công cụ tính giá lăn bánh theo tỉnh/thành và đặt lịch lái thử.', challenge: 'Khách mua xe quan tâm chi tiết giá lăn bánh theo phiên bản, khu vực đăng ký biển số và ước tính khoản trả góp hàng tháng.', solution: 'Phát triển công cụ tính giá lăn bánh & trả góp tương tác thời gian thực bằng JavaScript, kết hợp giao diện trưng bày thông số sang trọng chuẩn hãng.', tech: ['WordPress Custom', 'Loan & OTR Calculator JS', 'Automotive UI', 'Lead CRM Integration'], metrics: M(['Giá lăn bánh', 'Tự động 63 tỉnh'], ['Đăng ký lái thử', 'Tối ưu chuyển đổi'], ['Danh mục xe', 'Đầy đủ phiên bản'], LIVE), mk: 8 },
    { id: 10, title: 'Webo Multisite Cloud — Quản Trị Tập Trung', subtitle: 'Hệ thống khởi tạo & nhân bản website doanh nghiệp tự động trong vài phút', category: 'ecosystem', cl: 'Hệ sinh thái & SaaS', year: '2025', urls: [L('webo.vn', 'https://webo.vn/')], summary: 'Giải pháp tự động hóa triển khai website mẫu cho khách hàng doanh nghiệp vừa và nhỏ trên hạ tầng đồng bộ của Webo.', challenge: 'Triển khai thủ công từng website tốn nhiều thời gian cấu hình plugin, bảo mật và tối ưu tốc độ ban đầu.', solution: 'Xây dựng bộ preset cấu hình chuẩn hóa sẵn sàng nhân bản nhanh, tự động tối ưu cache và cấu trúc SEO ngay khi khởi tạo.', tech: ['WordPress Multisite', 'Automated Provisioning', 'Nginx FastCGI Cache', 'PHP CLI'], metrics: M(['Thời gian khởi tạo', '< 3 Phút'], ['Bảo mật & SSL', 'Tự động'], ['Uptime', '99.9%'], ['Nền tảng', 'Webo Core']), mk: 9 },
    { id: 11, title: 'WooCommerce VietQR Auto-Pay Plugin', subtitle: 'Tạo mã QR chuyển khoản động & tự động xác nhận đơn hàng WooCommerce', category: 'ecosystem', cl: 'Hệ sinh thái & SaaS', year: '2024', urls: [L('webo.vn', 'https://webo.vn/')], summary: 'Plugin tùy chỉnh sinh mã QR ngân hàng kèm đúng số tiền và mã đơn, tự động cập nhật trạng thái thanh toán ngay khi khách chuyển khoản.', challenge: 'Khách nhập sai nội dung chuyển khoản hoặc chủ shop phải kiểm tra biến động số dư thủ công trước khi xác nhận đơn.', solution: 'Tích hợp chuẩn VietQR kết hợp Webhook đối soát tức thì, tự động đổi trạng thái đơn sang "Đã thanh toán" sau 3-5 giây.', tech: ['Custom WP Plugin', 'WooCommerce Hooks', 'VietQR API', 'REST Webhook'], metrics: M(['Đối soát', '3 - 5 giây'], ['Sai sót nhập liệu', '0%'], ['Ngân hàng', '40+ Banks'], ['Tương thích', 'WooCommerce 8+']), mk: 10 },
    { id: 12, title: 'Local SEO Landing Kit — Bộ Giao Diện Tốc Độ Cao', subtitle: 'Component UI chuẩn hóa cho chiến dịch quảng cáo & SEO địa phương', category: 'static', cl: 'Hệ thống Site Tĩnh', year: '2025', urls: [L('websitehcm.vn', 'https://websitehcm.vn/'), L('websitehanoi.vn', 'https://websitehanoi.vn/')], summary: 'Thư viện giao diện tĩnh dạng module giúp triển khai nhanh landing page dịch vụ theo từng tỉnh thành với điểm chất lượng Google Ads 10/10.', challenge: 'Chiến dịch quảng cáo theo khu vực cần trang đích tải tức thì trên 4G và có cấu trúc CTA chuyển đổi cao.', solution: 'Đóng gói block HTML/Tailwind/JS tối giản không phụ thuộc thư viện nặng, tích hợp nút gọi nhanh, Zalo và báo giá trực quan.', tech: ['Tailwind CSS', 'Vanilla JS', 'Schema Markup', 'Zero-Bloat HTML5'], metrics: M(['Dung lượng trang', '< 85 KB'], ['Speed Mobile', '99/100'], ['Tỷ lệ chuyển đổi', '+38%'], ['Triển khai', 'Đa tỉnh thành']), mk: 11 }
  ];

  /* Mockup UI sinh tự động (nhẹ, 4 bố cục) */
  function mock(p) {
    if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" decoding="async" class="w-full h-full object-cover"/>`;
    const firstUrl = (p.urls && p.urls[0] && p.urls[0].url) ? p.urls[0].url.replace(/\/$/, '') : 'cloudy-dont.site';
    const u = esc(firstUrl);
    const k = (Number(p.mk) || 0) % 4;
    const bar = `<rect width="400" height="220" fill="#080d1a"/><rect x="16" y="12" width="368" height="24" rx="8" fill="#131c31"/><circle cx="29" cy="24" r="3.5" fill="#f43f5e"/><circle cx="41" cy="24" r="3.5" fill="#fbbf24"/><circle cx="53" cy="24" r="3.5" fill="#10b981"/><text x="200" y="28" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${u}</text>`;
    const cards = (y) => [16, 142, 268].map((x, i) => `<rect x="${x}" y="${y}" width="116" height="${206 - y}" rx="10" fill="#111827" stroke="${i == 0 ? 'var(--primary)' : '#1e293b'}"/><rect x="${x + 10}" y="${y + 10}" width="96" height="${(206 - y) * 0.45}" rx="6" fill="#1e293b"/><rect x="${x + 10}" y="${y + (206 - y) * 0.45 + 20}" width="64" height="7" rx="3" fill="${i == 1 ? 'var(--primary-light)' : '#e2e8f0'}"/>`).join('');
    const L_LAYOUTS = [
      `<rect x="16" y="46" width="368" height="72" rx="12" fill="var(--primary)" opacity=".85"/><rect x="34" y="66" width="150" height="10" rx="5" fill="#fff"/><rect x="34" y="86" width="100" height="7" rx="3" fill="#fff" opacity=".7"/><rect x="290" y="70" width="74" height="26" rx="9" fill="#060913"/>${cards(128)}`,
      `<rect x="16" y="44" width="368" height="34" rx="11" fill="#111827" stroke="var(--primary)"/><rect x="26" y="52" width="72" height="18" rx="6" fill="var(--primary)" opacity=".3"/><rect x="290" y="51" width="84" height="20" rx="7" fill="var(--primary)"/><rect x="16" y="88" width="178" height="118" rx="12" fill="#111827" stroke="#1e293b"/><rect x="26" y="98" width="158" height="56" rx="8" fill="#1e293b"/><rect x="26" y="164" width="100" height="8" rx="4" fill="#fff"/><rect x="206" y="88" width="178" height="118" rx="12" fill="#111827" stroke="#1e293b"/><rect x="216" y="98" width="158" height="56" rx="8" fill="#1e293b"/><rect x="216" y="164" width="100" height="8" rx="4" fill="#fff"/>`,
      `<rect x="16" y="46" width="236" height="160" rx="12" fill="#111827" stroke="var(--primary)"/><rect x="30" y="62" width="120" height="11" rx="5" fill="#fff"/><rect x="30" y="82" width="170" height="7" rx="3" fill="#94a3b8"/><rect x="30" y="96" width="140" height="7" rx="3" fill="#94a3b8"/><rect x="30" y="170" width="84" height="22" rx="8" fill="var(--primary)"/><rect x="262" y="46" width="122" height="160" rx="12" fill="#131c31" stroke="var(--secondary)"/><rect x="274" y="62" width="98" height="22" rx="6" fill="#1e293b"/><rect x="274" y="92" width="98" height="22" rx="6" fill="#1e293b"/><rect x="274" y="122" width="98" height="22" rx="6" fill="#1e293b"/><rect x="274" y="170" width="98" height="24" rx="8" fill="var(--primary)"/>`,
      `<rect x="16" y="46" width="92" height="160" rx="10" fill="#111827"/><rect x="26" y="58" width="70" height="8" rx="4" fill="var(--primary-light)"/><rect x="26" y="76" width="58" height="6" rx="3" fill="#64748b"/><rect x="26" y="90" width="64" height="6" rx="3" fill="#64748b"/><rect x="116" y="46" width="186" height="160" rx="10" fill="#111827" stroke="var(--primary)"/><rect x="130" y="60" width="110" height="12" rx="5" fill="#fff"/><rect x="130" y="84" width="156" height="7" rx="3" fill="#94a3b8"/><rect x="130" y="116" width="156" height="44" rx="8" fill="#090d16"/><rect x="310" y="46" width="74" height="160" rx="10" fill="#111827"/><rect x="320" y="60" width="46" height="7" rx="3" fill="var(--primary)"/>`
    ];
    return `<svg viewBox="0 0 400 220" class="w-full h-full" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${bar}${L_LAYOUTS[k]}</svg>`;
  }

  const grid = $('projects-grid'), filters = $('category-filters');
  const CATS = {
    ecosystem: 'Hệ sinh thái & SaaS',
    booking: 'Du lịch & Booking',
    corporate: 'Doanh nghiệp & Giáo dục',
    static: 'Hệ thống Site Tĩnh'
  };
  window.__CATS = CATS; /* dùng chung với dashboard.js, cập nhật khi tải danh mục từ admin */
  const getFilters = () => [['all', 'Tất cả (' + PROJECTS.length + ')'], ...Object.entries(CATS).filter(([k]) => PROJECTS.some(p => p.category === k)).map(([k, n]) => [k, n + ' (' + PROJECTS.filter(p => p.category === k).length + ')'])];
  let pQuery = '';
  const projMatch = p => {
    const q = pQuery.trim().toLowerCase();
    if (!q) return true;
    return [p.title, p.subtitle, p.summary, p.cl, ...(p.tech || [])].join(' ').toLowerCase().includes(q);
  };
  let filter = 'all', expanded = false;
  const fCls = (a) => a ? 'btn-primary-theme font-semibold' : 'bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 font-medium';

  const isMobileView = () => matchMedia('(max-width: 1023px)').matches;
  const getPreviewLimit = () => (isMobileView() ? 4 : 6);

  function drawFilters() {
    if (!filters) return;
    filters.innerHTML = getFilters().map(f => `<button type="button" data-filter="${esc(f[0])}" class="filter-btn shrink-0 px-4 py-2 rounded-xl text-xs sm:text-sm transition-all ${fCls(f[0] === filter)}">${esc(f[1])}</button>`).join('');
  }
  drawFilters();
  if (filters) {
    filters.addEventListener('click', e => {
      const b = e.target.closest('.filter-btn');
      if (!b) return;
      filter = b.dataset.filter;
      expanded = false;
      drawFilters();
      swapProjects();
    });
  }

  function swapProjects() {
    if (!grid || reduce) { renderProjects(); return; }
    grid.classList.add('is-swap');
    setTimeout(() => { renderProjects(); requestAnimationFrame(() => grid.classList.remove('is-swap')); }, 170);
  }
  const pSearch = $('project-search');
  if (pSearch) {
    let tmr;
    pSearch.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { pQuery = pSearch.value; swapProjects(); }, 160); });
  }

  function renderProjects() {
    if (!grid) return;
    const list = (filter === 'all' ? PROJECTS : PROJECTS.filter(p => p.category === filter)).filter(projMatch);
    const mobile = isMobileView();
    const limit = getPreviewLimit();
    const hasMore = list.length > limit;
    const vis = (!expanded && hasMore && !pQuery.trim()) ? list.slice(0, limit) : list;
    const showMore = hasMore && !pQuery.trim();

    if ($('toggle-projects-wrapper')) $('toggle-projects-wrapper').classList.toggle('hidden', !showMore);
    if ($('toggle-projects-text')) {
      $('toggle-projects-text').textContent = (!mobile && expanded)
        ? `Thu gọn về ${limit} dự án`
        : `Xem tất cả dự án (${list.length})`;
    }
    if ($('toggle-projects-icon')) $('toggle-projects-icon').style.transform = (!mobile && expanded) ? 'rotate(180deg)' : '';

    if (!vis.length) { grid.innerHTML = `<div class="col-span-full py-14 text-center text-slate-400 text-sm">${window.ic('search','w-8 h-8 mx-auto mb-3 opacity-60')}Không tìm thấy dự án phù hợp với “${esc(pQuery)}”.</div>`; return; }
    grid.innerHTML = vis.map((p, i) => {
      const firstMetric = (p.metrics && p.metrics[0]) ? p.metrics[0] : { label: 'Trạng thái', value: 'Live Production' };
      const urlsHtml = (p.urls && p.urls.length)
        ? `<div class="flex flex-wrap gap-1.5 mt-3.5" data-stop>${p.urls.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-[11px] font-mono-code text-slate-100 transition-colors">${esc(l.label)} ${window.ic('out','w-3 h-3')}</a>`).join('')}</div>`
        : '';
      return `<article data-id="${esc(String(p.id))}" tabindex="0" class="project-card glass-card overflow-hidden flex flex-col justify-between cursor-pointer group reveal reveal-up" style="--reveal-delay:${(i % 3) * 80}ms">
<div><div class="relative h-44 sm:h-52 w-full bg-[#060913] overflow-hidden border-b border-white/10"><div class="w-full h-full transition-transform duration-700 group-hover:scale-110">${mock(p)}</div>
<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-mono-code backdrop-blur-md bg-[#060913]/85 border border-white/15 text-slate-200">${esc(p.cl)}</span>
${p.featured ? `<span class="absolute bottom-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold btn-primary-theme"><span class="inline-flex items-center gap-1">${window.ic('star','w-3 h-3')}Nổi bật</span></span>` : ''}<span class="absolute bottom-3 right-3 px-2 py-0.5 rounded-md text-[11px] font-mono-code bg-black/70 text-slate-200 border border-white/15">${esc(p.year)}</span><span class="absolute top-3 right-3 px-2 py-0.5 rounded-md text-[11px] font-mono-code bg-black/70 text-emerald-300 border border-emerald-500/30 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>Live</span></div>
<div class="p-5 sm:p-6"><h3 class="text-lg sm:text-xl font-bold text-white group-hover:text-sky-300 transition-colors line-clamp-1">${esc(p.title)}</h3><p class="text-slate-300 text-xs sm:text-sm mt-2 line-clamp-2 leading-relaxed">${esc(p.summary)}</p>
${urlsHtml}
<div class="flex flex-wrap gap-1.5 mt-3">${(p.tech || []).slice(0, 3).map(t => `<span class="px-2 py-0.5 rounded-md bg-white/[0.03] border border-white/10 text-[11px] font-mono-code text-slate-400">${esc(t)}</span>`).join('')}</div></div></div>
<div class="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-white/[0.015] flex items-center justify-between gap-2"><div class="text-xs min-w-0 truncate"><span class="text-slate-400">${esc(firstMetric.label)}: </span><span class="font-bold text-white">${esc(firstMetric.value)}</span></div><span class="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-theme-gradient group-hover:translate-x-1 transition-transform">Xem chi tiết →</span></div></article>`;
    }).join('');
    observeReveals();
  }

  let lastViewportMobile = isMobileView();
  addEventListener('resize', () => {
    const nowMobile = isMobileView();
    if (nowMobile !== lastViewportMobile) {
      lastViewportMobile = nowMobile;
      if (nowMobile) expanded = false;
      renderProjects();
    }
  }, { passive: true });

  /**
   * Tìm dự án theo ID (hỗ trợ cả ID dạng số và ID dạng chuỗi từ Firestore).
   */
  function findProjectById(rawId) {
    if (rawId === undefined || rawId === null || rawId === '') return null;
    const strId = String(rawId);
    return PROJECTS.find(x => String(x.id) === strId) || null;
  }

  if (grid) {
    grid.addEventListener('click', e => {
      if (e.target.closest('[data-stop]')) return;
      const c = e.target.closest('.project-card');
      if (c && c.dataset.id) openModal(c.dataset.id);
    });
    grid.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const c = e.target.closest('.project-card');
        if (c && e.target === c && c.dataset.id) openModal(c.dataset.id);
      }
    });
  }

  /* ====== POPUP TOÀN BỘ DỰ ÁN (RESPONSIVE) ====== */
  const apm = $('all-projects-modal'), apc = $('all-projects-card');
  const apGrid = $('all-projects-grid'), apFilters = $('all-projects-filters'), apSearch = $('all-projects-search');
  let apFilter = 'all', apQuery = '';

  function drawAllProjectFilters() {
    if (!apFilters) return;
    apFilters.innerHTML = getFilters()
      .map(f => `<button type="button" data-ap-filter="${esc(f[0])}" class="ap-filter-btn shrink-0 px-3.5 py-1.5 rounded-xl text-xs transition-all ${fCls(f[0] === apFilter)}">${esc(f[1])}</button>`)
      .join('');
  }

  function renderAllProjectsModal() {
    if (!apGrid) return;
    const q = apQuery.trim().toLowerCase();
    const list = PROJECTS.filter(p => {
      if (apFilter !== 'all' && p.category !== apFilter) return false;
      if (!q) return true;
      const hay = [p.title, p.subtitle, p.summary, p.cl, ...(p.tech || [])].join(' ').toLowerCase();
      return hay.includes(q);
    });

    if ($('all-projects-count')) $('all-projects-count').textContent = `(${list.length}/${PROJECTS.length})`;

    if (!list.length) {
      apGrid.innerHTML = `<div class="col-span-full py-12 text-center text-slate-400 text-sm">Không tìm thấy dự án phù hợp.</div>`;
      return;
    }

    apGrid.innerHTML = list.map(p => {
      const firstMetric = (p.metrics && p.metrics[0]) ? p.metrics[0] : { label: 'Trạng thái', value: 'Live Production' };
      const urlsHtml = (p.urls && p.urls.length)
        ? `<div class="flex flex-wrap gap-1.5 mt-3" data-stop>${p.urls.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-[10px] font-mono-code text-slate-100 transition-colors">${esc(l.label)} ${window.ic('out','w-3 h-3')}</a>`).join('')}</div>`
        : '';
      return `<article data-id="${esc(String(p.id))}" tabindex="0" class="ap-item-card glass-card overflow-hidden flex flex-col justify-between cursor-pointer group active:scale-[0.985] transition-transform">
        <div>
          <div class="relative h-36 w-full bg-[#060913] overflow-hidden border-b border-white/10">
            <div class="w-full h-full transition-transform duration-500 group-hover:scale-105">${mock(p)}</div>
            <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-mono-code bg-[#060913]/85 border border-white/15 text-slate-200">${esc(p.cl)}</span>
            <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-mono-code bg-black/70 text-emerald-300 border border-emerald-500/30">Live</span>
          </div>
          <div class="p-4">
            <h4 class="text-base font-bold text-white group-hover:text-sky-300 transition-colors line-clamp-1">${esc(p.title)}</h4>
            <p class="text-slate-300 text-xs mt-1.5 line-clamp-2 leading-relaxed">${esc(p.summary)}</p>
            ${urlsHtml}
          </div>
        </div>
        <div class="px-4 py-2.5 border-t border-white/10 bg-white/[0.015] flex items-center justify-between gap-2 text-[11px]">
          <span class="text-slate-400 truncate">${esc(firstMetric.label)}: <strong class="text-white">${esc(firstMetric.value)}</strong></span>
          <span class="font-semibold text-theme-gradient shrink-0">Chi tiết →</span>
        </div>
      </article>`;
    }).join('');
  }

  function openAllProjectsModal() {
    if (!apm || !apc) return;
    apFilter = filter;
    apQuery = '';
    if (apSearch) apSearch.value = '';
    drawAllProjectFilters();
    renderAllProjectsModal();
    apm.classList.remove('hidden');
    apm.classList.add('flex');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      apc.classList.remove('scale-95', 'opacity-0');
    });
  }

  function closeAllProjectsModal(restoreScroll = true) {
    if (!apm || !apc) return;
    apc.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
      apm.classList.add('hidden');
      apm.classList.remove('flex');
      if (restoreScroll && pm && pm.classList.contains('hidden') && !document.body.classList.contains('intro-active')) {
        document.body.style.overflow = '';
      }
    }, 200);
  }

  if ($('btn-close-all-projects')) $('btn-close-all-projects').addEventListener('click', () => closeAllProjectsModal(true));
  if (apm) apm.addEventListener('click', e => { if (e.target === apm) closeAllProjectsModal(true); });
  if (apSearch) apSearch.addEventListener('input', () => { apQuery = apSearch.value; renderAllProjectsModal(); });
  if (apFilters) {
    apFilters.addEventListener('click', e => {
      const b = e.target.closest('.ap-filter-btn');
      if (!b) return;
      apFilter = b.dataset.apFilter;
      drawAllProjectFilters();
      renderAllProjectsModal();
    });
  }
  if (apGrid) {
    apGrid.addEventListener('click', e => {
      if (e.target.closest('[data-stop]')) return;
      const card = e.target.closest('.ap-item-card');
      if (!card || !card.dataset.id) return;
      const targetId = card.dataset.id;
      closeAllProjectsModal(false);
      setTimeout(() => openModal(targetId), 140);
    });
  }

  if ($('btn-toggle-projects')) {
    $('btn-toggle-projects').addEventListener('click', () => {
      if (isMobileView()) {
        openAllProjectsModal();
        return;
      }
      expanded = !expanded;
      renderProjects();
      if (!expanded && $('projects')) $('projects').scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* ====== MODAL CHI TIẾT DỰ ÁN ====== */
  const pm = $('project-modal'), pc = $('project-modal-card');
  let lastFocus = null;

  function openModal(id) {
    const p = findProjectById(id);
    if (!p || !pm || !pc) return;
    lastFocus = document.activeElement;

    if ($('modal-category-badge')) $('modal-category-badge').textContent = p.cl || '';
    if ($('modal-year')) $('modal-year').textContent = p.year ? ('Năm triển khai: ' + p.year) : '';
    if ($('modal-mockup-container')) $('modal-mockup-container').innerHTML = mock(p);
    if ($('modal-title')) $('modal-title').textContent = p.title || '';
    if ($('modal-subtitle')) $('modal-subtitle').textContent = p.subtitle || p.summary || '';

    const metricHighlights = '';
    const summaryText = p.summary
      ? `${p.summary}${metricHighlights}`
      : `Dự án ${p.title} thuộc nhóm ${p.cl || 'web'}${metricHighlights}.`;
    if ($('modal-summary')) $('modal-summary').textContent = summaryText;

    const fallbackCh = p.summary
      ? `${p.summary} (Chưa cập nhật riêng mục bài toán chi tiết).`
      : 'Chưa cập nhật thông tin bài toán thực tế cho dự án này.';
    const fallbackSo = p.summary
      ? `Triển khai giao diện và hệ thống cho ${p.title}, tối ưu hiệu năng và trải nghiệm người dùng trên đa thiết bị.`
      : 'Chưa cập nhật thông tin giải pháp kỹ thuật cho dự án này.';

    if ($('modal-challenge')) $('modal-challenge').textContent = p.challenge || fallbackCh;
    if ($('modal-solution')) $('modal-solution').textContent = p.solution || fallbackSo;

    if ($('modal-live-links')) {
      $('modal-live-links').innerHTML = (p.urls && p.urls.length)
        ? p.urls.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold btn-primary-theme inline-flex items-center gap-2">Mở ${esc(l.label)} ${window.ic('out','w-3 h-3')}</a>`).join('')
        : '<span class="px-3.5 py-2 rounded-xl text-xs font-mono-code bg-white/5 border border-white/10 text-slate-400">Chưa gắn link trực tiếp</span>';
    }

    if ($('modal-results')) {
      let rs = Array.isArray(p.results) ? p.results.filter(Boolean) : [];
      if (!rs.length) rs = (p.metrics || []).filter(m => m.label).map(m => `${m.label}: ${m.value}`);
      if (!rs.length) rs = ['Hệ thống đang vận hành ổn định trên môi trường thực tế'];
      $('modal-results').innerHTML = rs.map(r => `<li class="flex items-start gap-2.5 rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed"><span class="mt-0.5 shrink-0" style="color:var(--primary-light)">${window.ic('checkCircle', 'w-4 h-4')}</span><span>${esc(r)}</span></li>`).join('');
    }
    if ($('modal-metrics')) {
      const ms = (p.metrics && p.metrics.length) ? p.metrics : [{ label: 'Trạng thái', value: 'Live Production' }];
      $('modal-metrics').innerHTML = ms.map(m => `<div class="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-center"><div class="text-sm sm:text-lg font-extrabold text-theme-gradient" data-metric="${esc(m.value)}">${esc(m.value)}</div><div class="text-[11px] sm:text-xs text-slate-400 mt-0.5">${esc(m.label)}</div></div>`).join('');
    }

    document.querySelectorAll('#modal-metrics [data-metric]').forEach(el => {
      const m = /^(\D*)(\d+(?:[.,]\d+)?)(.*)$/.exec(el.dataset.metric);
      if (!m || reduce) return;
      const to = parseFloat(m[2].replace(',', '.')), dec = (m[2].split(/[.,]/)[1] || '').length, t0 = performance.now();
      (function st(t) {
        const k = Math.min((t - t0) / 900, 1), v = to * (1 - Math.pow(1 - k, 3));
        el.textContent = m[1] + v.toFixed(dec) + m[3];
        if (k < 1) requestAnimationFrame(st);
      })(t0);
    });
    if ($('modal-tech-stack')) {
      const techs = (p.tech && p.tech.length) ? p.tech : ['Web Architecture'];
      $('modal-tech-stack').innerHTML = techs.map(t => `<span class="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono-code text-slate-200">${esc(t)}</span>`).join('');
    }

    pm.classList.remove('hidden');
    pm.classList.add('flex');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      pc.classList.remove('scale-95', 'opacity-0');
      if ($('btn-close-modal')) $('btn-close-modal').focus();
    });
  }

  function closeModal() {
    if (!pm || !pc) return;
    pc.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
      pm.classList.add('hidden');
      pm.classList.remove('flex');
      if (!document.body.classList.contains('intro-active')) document.body.style.overflow = '';
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }, 220);
  }

  if ($('btn-close-modal')) $('btn-close-modal').addEventListener('click', closeModal);
  if (pm) pm.addEventListener('click', e => { if (e.target === pm) closeModal(); });

  /* ====== REVEAL + COUNTERS ====== */
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) {
      en.target.classList.add('visible');
      io.unobserve(en.target);
    }
  }), { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });

  function observeReveals() {
    document.querySelectorAll('.reveal:not(.visible)').forEach(el => io.observe(el));
  }

  const co = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    co.unobserve(en.target);
    const to = +(en.target.dataset.count || 0);
    if (reduce) { en.target.textContent = to; return; }
    const t0 = performance.now();
    (function s(t) {
      const k = Math.min((t - t0) / 1400, 1);
      en.target.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(s);
    })(t0);
  }), { threshold: 0.5 });

  document.querySelectorAll('[data-count]').forEach(el => co.observe(el));
  renderProjects();
  observeReveals();

  /* ====== TẢI DỰ ÁN TỪ FIREBASE HOẶC data/projects.json ====== */
  const okImg = v => /^(data:image\/(jpeg|png|webp);base64,|https:\/\/|assets\/|\.?\/?[\w\-\/.]+\.(jpe?g|png|webp|gif|avif)$)/i.test(v || '');
  const isSafeUrl = u => /^https?:\/\//i.test(String(u || '').trim());

  function clean(p, i) {
    const safeItem = p && typeof p === 'object' ? p : {};
    const cat = String(safeItem.category || '').trim() || 'corporate';
    if (!CATS[cat]) CATS[cat] = String(safeItem.cl || cat);
    const rawUrls = Array.isArray(safeItem.urls) ? safeItem.urls : [];
    const cleanedUrls = rawUrls
      .filter(u => u && isSafeUrl(u.url))
      .map(u => {
        const cleanUrl = String(u.url).trim();
        let defaultLabel = cleanUrl;
        try { defaultLabel = new URL(cleanUrl).hostname.replace(/^www\./, ''); } catch (_) {}
        return { label: String(u.label || defaultLabel), url: cleanUrl };
      });

    const rawMetrics = Array.isArray(safeItem.metrics) && safeItem.metrics.length
      ? safeItem.metrics
      : [{ label: 'Trạng thái', value: 'Live Production' }];

    const rawTech = Array.isArray(safeItem.tech) ? safeItem.tech.map(t => String(t ?? '').trim()).filter(Boolean) : [];

    return {
      id: safeItem.id !== undefined && safeItem.id !== null && String(safeItem.id).trim() !== '' ? safeItem.id : (i + 1),
      title: String(safeItem.title || 'Dự án'),
      subtitle: String(safeItem.subtitle || ''),
      category: cat,
      cl: CATS[cat],
      year: String(safeItem.year || ''),
      urls: cleanedUrls,
      summary: String(safeItem.summary || ''),
      challenge: String(safeItem.challenge || ''),
      solution: String(safeItem.solution || ''),
      results: Array.isArray(safeItem.results) ? safeItem.results.map(x => String(x || '').trim()).filter(Boolean) : [],
      tech: rawTech,
      metrics: rawMetrics.map(m => ({ label: String(m.label || ''), value: String(m.value || '') })),
      image: okImg(safeItem.image) ? safeItem.image : '',
      featured: Boolean(safeItem.featured),
      order: typeof safeItem.order === 'number' ? safeItem.order : i,
      mk: typeof safeItem.mk === 'number' ? safeItem.mk : (i % 12)
    };
  }

  async function loadProjects() {
    if (window.cloudy && window.cloudy.enabled && typeof window.cloudy.listProjects === 'function') {
      try {
        const d = await window.cloudy.listProjects();
        if (Array.isArray(d) && d.length) return d;
      } catch (e) {
        console.warn('Không tải được dự án từ Firebase, fallback sang data/projects.json:', e);
      }
    }
    const r = await fetch('data/projects.json?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  async function loadCats() {
    let d = null;
    if (window.cloudy && window.cloudy.enabled && typeof window.cloudy.listCategories === 'function') {
      try { d = await window.cloudy.listCategories(); } catch (_) {}
    }
    if (!Array.isArray(d) || !d.length) return;
    Object.keys(CATS).forEach(k => delete CATS[k]);
    d.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).forEach(c => { if (c && c.id && c.name) CATS[c.id] = String(c.name); });
  }

  loadCats().catch(() => {}).then(loadProjects).then(d => {
    if (!Array.isArray(d) || !d.length) return;
    PROJECTS = d.map(clean).sort((a, b) => {
      if (a.featured !== b.featured) return b.featured ? 1 : -1;
      return (a.order ?? 0) - (b.order ?? 0);
    });
    const c = document.querySelector('[data-count="12"]');
    if (c) {
      c.dataset.count = String(PROJECTS.length);
      setTimeout(() => { c.textContent = String(PROJECTS.length); }, 1600);
    }
    drawFilters();
    renderProjects();
  }).catch(() => {});

  /* ====== SPOTLIGHT THEO CON TRỎ ====== */
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.glass-card');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    const t = e.touches && e.touches[0];
    if (!t || !t.target || !t.target.closest) return;
    const c = t.target.closest('.glass-card');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (t.clientX - r.left) + 'px');
    c.style.setProperty('--my', (t.clientY - r.top) + 'px');
  }, { passive: true });

  /* ====== SCROLL: progress, active nav, back-to-top ====== */
  const bar = $('scroll-progress'), bt = $('back-top');
  const links = [...document.querySelectorAll('.nav-link')];
  const secs = links.map(l => document.querySelector(l.getAttribute('href')));
  let tick = false;

  function onScroll() {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${h > 0 ? Math.min(1, Math.max(0, y / h)) : 0})`;
    if ($('site-header')) $('site-header').style.background = y > 20 ? 'rgba(7,11,21,.92)' : '';
    if (bt) {
      const show = y > 600;
      bt.classList.toggle('opacity-0', !show);
      bt.classList.toggle('pointer-events-none', !show);
      bt.classList.toggle('translate-y-3', !show);
    }
    let cur = 0;
    secs.forEach((s, i) => {
      if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = i;
    });
    links.forEach((l, i) => l.classList.toggle('active', i === cur));
    tick = false;
  }

  addEventListener('scroll', () => {
    if (!tick) { tick = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();
  if (bt) bt.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  /* ====== AI TRỢ LÝ (CHAT TƯ VẤN & LIÊN HỆ) ====== */
  const panel = $('ai-box-panel'), msgs = $('ai-chat-messages'), qc = $('ai-quick-contact-box');

  function openAi() {
    if (!panel) return;
    panel.classList.remove('hidden');
    panel.classList.add('flex');
    requestAnimationFrame(() => {
      panel.classList.remove('scale-95', 'opacity-0');
      if (innerWidth > 640 && $('ai-chat-input')) $('ai-chat-input').focus();
    });
  }

  function closeAi() {
    if (!panel) return;
    panel.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
      panel.classList.add('hidden');
      panel.classList.remove('flex');
    }, 220);
  }

  if ($('ai-box-fab') && panel) {
    $('ai-box-fab').addEventListener('click', () => panel.classList.contains('hidden') ? openAi() : closeAi());
  }
  if ($('ai-box-close')) $('ai-box-close').addEventListener('click', closeAi);
  ['nav-open-ai-btn', 'hero-ai-btn', 'contact-open-ai-chat'].forEach(id => {
    if ($(id)) $(id).addEventListener('click', openAi);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (pm && !pm.classList.contains('hidden')) closeModal();
      else if (apm && !apm.classList.contains('hidden')) closeAllProjectsModal(true);
      else if (panel && !panel.classList.contains('hidden')) closeAi();
    }
  });

  function bubble(html, who) {
    if (!msgs) return null;
    const d = document.createElement('div');
    if (who === 'user') {
      d.className = 'msg-in ml-auto max-w-[85%] rounded-2xl px-3.5 py-2.5 btn-primary-theme text-white font-medium';
      d.textContent = html;
    } else {
      d.className = 'msg-in rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 text-slate-200 leading-relaxed';
      d.innerHTML = html;
    }
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  bubble('Chào bạn! Tôi là trợ lý AI của <strong>Cloudy Dont</strong> (Nguyễn Thành Đô). Bạn muốn tìm hiểu dự án (<em>Webo, Vũng Tàu Trip, Bookedin, Mitsubishi 7 Stars, Panna Edu...</em>), hỏi báo giá hay để lại lời nhắn? Tin nhắn liên hệ sẽ được gửi thẳng về email của anh Đô.', 'ai');

  const A = l => `<a href="${esc(l)}" target="_blank" rel="noopener noreferrer" class="underline text-sky-400">${esc(l.replace(/https?:\/\/|\/$/g, ''))}</a>`;

  function reply(q) {
    const l = q.toLowerCase(), has = (...k) => k.some(x => l.includes(x));
    if (has('liên hệ', 'gửi thông tin', 'sđt', 'zalo', 'nhắn')) {
      if (qc) qc.classList.remove('hidden');
      return 'Tôi đã mở biểu mẫu <strong>Gửi lời nhắn nhanh</strong> bên dưới. Điền Tên, SĐT/Zalo và nhu cầu — thông tin sẽ được gửi về email của <strong>Cloudy Dont</strong>.';
    }
    if (has('vũng tàu', 'bookedin', 'du lịch', 'booking', 'nhiêu lộc')) {
      if (qc) qc.classList.remove('hidden');
      return `Về mảng <strong>Du lịch &amp; Booking</strong>:<br>• <strong>Vũng Tàu Trip</strong> (${A('https://vungtautrip.vn/')}): bộ lọc phân cấp đa tầng.<br>• <strong>Bookedin</strong> (${A('https://bookedin.vn/')}): đặt lịch tự động.<br>• <strong>Thuyền Nhiêu Lộc</strong> (${A('https://nhieulocboat.com/')}): đặt vé tour đường thủy.<br>Bạn muốn làm mô hình tương tự? Để lại thông tin bên dưới nhé!`;
    }
    if (has('báo giá', 'chi phí', 'giá', 'bao nhiêu')) {
      if (qc) qc.classList.remove('hidden');
      return 'Chi phí phụ thuộc quy mô tính năng:<br>• <strong>Landing / Site tĩnh tốc độ cao</strong> (như <em>websitehcm.vn</em>).<br>• <strong>Website Doanh nghiệp / Giáo dục / Showroom</strong> (như <em>Panna Edu, Mitsubishi 7 Stars</em>).<br>• <strong>Booking / Web App</strong> (như <em>Bookedin, Vũng Tàu Trip</em>).<br>Để lại SĐT/Zalo bên dưới để nhận báo giá chi tiết nhé!';
    }
    if (has('webo', 'mitsubishi', 'panna', 'taekwondo', 'dự án')) {
      return 'Tất cả dự án đều đang hoạt động thực tế! Bấm vào thẻ ở mục <strong>Danh Sách Dự Án Thực Tế</strong> để xem bài toán, giải pháp kỹ thuật và truy cập website thật.';
    }
    if (has('wordpress', 'kỹ năng', 'công nghệ', 'php')) {
      return 'Cloudy Dont chuyên <strong>WordPress Custom (Theme/Plugin/Multisite)</strong>, Flatsome/Elementor/WooCommerce, PHP 8, JavaScript ES6+, CSS Grid/Tailwind và tối ưu Core Web Vitals 98+.';
    }
    return 'Cảm ơn bạn đã quan tâm! Bạn có thể hỏi về <strong>dự án, kỹ thuật, báo giá</strong> hoặc bấm <strong>"Gửi liên hệ"</strong> để kết nối trực tiếp.';
  }

  function ask(q) {
    q = q.trim();
    if (!q) return;
    bubble(q, 'user');
    const ty = bubble('<span class="typing-dot"></span> <span class="typing-dot"></span> <span class="typing-dot"></span>', 'ai');
    setTimeout(() => {
      if (ty) ty.remove();
      bubble(reply(q), 'ai');
    }, reduce ? 0 : 650);
  }

  if ($('ai-chat-form') && $('ai-chat-input')) {
    $('ai-chat-form').addEventListener('submit', e => {
      e.preventDefault();
      const i = $('ai-chat-input');
      const v = i.value;
      i.value = '';
      ask(v);
    });
  }
  document.querySelectorAll('.ai-chat-chip').forEach(b => b.addEventListener('click', () => ask(b.dataset.chatQ || '')));
  if ($('ai-close-quick-contact') && qc) $('ai-close-quick-contact').addEventListener('click', () => qc.classList.add('hidden'));

  function busy(btn, on, txt) {
    if (!btn) return;
    btn.disabled = on;
    btn.style.opacity = on ? '0.7' : '1';
    if (txt) btn.dataset.t = btn.dataset.t || btn.textContent;
    btn.textContent = on ? 'Đang gửi...' : (btn.dataset.t || btn.textContent);
  }

  if (qc) {
    qc.addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('ai-qc-name').value.trim();
      const phone = $('ai-qc-phone').value.trim();
      const note = $('ai-qc-note').value.trim();
      const btn = $('ai-qc-submit');
      busy(btn, true, 1);
      const ok = await sendLead({ name, contact: phone, service: 'Tư vấn nhanh qua AI Chat', message: note, source: 'AI Chat' });
      busy(btn, false);
      if (ok) {
        qc.classList.add('hidden');
        qc.reset();
        bubble(`${window.ic('checkCircle','w-4 h-4 inline -mt-0.5')} Đã ghi nhận yêu cầu từ <strong>${esc(name)}</strong> (${esc(phone)}): <em>"${esc(note)}"</em>. Thông báo đã được gửi về email của anh Đô, anh sẽ liên hệ lại sớm nhất!`, 'ai');
        showToast('Đã gửi liên hệ tới email của Cloudy Dont!', 'success');
      } else {
        showToast('Đang mở ứng dụng email để bạn gửi thủ công...', 'info');
      }
    });
  }

  /* ====== FORM LIÊN HỆ CHÍNH ====== */
  if ($('contact-form')) {
    $('contact-form').addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('contact-name').value.trim();
      const contact = $('contact-email').value.trim();
      const service = $('contact-service').value;
      const message = $('contact-message').value.trim();
      const b = $('contact-submit');
      const labelEl = b ? b.firstElementChild : null;
      if (b) { b.disabled = true; b.style.opacity = '0.7'; }
      if (labelEl) labelEl.textContent = 'Đang gửi...';
      const ok = await sendLead({ name, contact, service, message, source: 'Form liên hệ' });
      if (b) { b.disabled = false; b.style.opacity = '1'; }
      if (labelEl) labelEl.textContent = 'Gửi thông tin liên hệ';
      if (ok) {
        showToast(`Cảm ơn ${name}! Yêu cầu "${service}" đã được gửi tới Cloudy Dont.`, 'success');
        e.target.reset();
      } else {
        showToast('Đang mở ứng dụng email để bạn gửi thủ công...', 'info');
      }
    });
  }

  /* ====== LOGIN ADMIN (Firebase Auth) ====== */
  const lm = $('login-modal'), lc = $('login-form'), le = $('login-err'), nbL = $('nav-login-btn');
  let isAdmin = false;
  const fbOn = () => Boolean(window.cloudy && window.cloudy.enabled);

  function openLogin() {
    if (isAdmin) { location.href = 'admin.html'; return; }
    if (!lm || !lc) return;
    setMenu(false);
    lm.classList.remove('hidden');
    lm.classList.add('flex');
    if (le) le.textContent = fbOn() ? '' : 'Chưa cấu hình Firebase — xem HUONG-DAN.md (js/firebase-config.js).';
    requestAnimationFrame(() => {
      lc.classList.remove('scale-95', 'opacity-0');
      if ($('login-email')) $('login-email').focus();
    });
  }

  function closeLogin() {
    if (!lm || !lc) return;
    lc.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
      lm.classList.add('hidden');
      lm.classList.remove('flex');
    }, 220);
    if (location.hash === '#login') history.replaceState(null, '', location.pathname + location.search);
  }

  if (nbL) nbL.addEventListener('click', openLogin);
  if ($('mobile-login-btn')) {
    $('mobile-login-btn').addEventListener('click', e => { e.preventDefault(); openLogin(); });
  }
  if ($('login-close')) $('login-close').addEventListener('click', closeLogin);
  if (lm) lm.addEventListener('click', e => { if (e.target === lm) closeLogin(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && lm && !lm.classList.contains('hidden')) closeLogin();
  });

  const AUTH_ERR = {
    'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
    'auth/wrong-password': 'Sai email hoặc mật khẩu.',
    'auth/user-not-found': 'Sai email hoặc mật khẩu.',
    'auth/invalid-email': 'Email không hợp lệ.',
    'auth/too-many-requests': 'Thử sai quá nhiều lần, hãy đợi vài phút.',
    'auth/network-request-failed': 'Mất kết nối mạng.'
  };

  if (lc) {
    lc.addEventListener('submit', async e => {
      e.preventDefault();
      if (!fbOn()) { if (le) le.textContent = 'Chưa cấu hình Firebase.'; return; }
      const b = $('login-btn');
      if (b) { b.disabled = true; b.style.opacity = '0.7'; b.textContent = 'Đang đăng nhập...'; }
      if (le) le.textContent = '';
      try {
        const cr = await window.cloudy.login($('login-email').value.trim(), $('login-pw').value);
        if ((cr.user.email || '').toLowerCase() !== window.cloudy.adminEmail) {
          await window.cloudy.logout();
          throw { code: 'x', message: 'Tài khoản này không có quyền admin.' };
        }
        location.href = 'admin.html';
      } catch (err) {
        if (le) le.textContent = AUTH_ERR[err.code] || err.message || 'Đăng nhập thất bại.';
        if (b) { b.disabled = false; b.style.opacity = '1'; b.textContent = 'Đăng nhập'; }
      }
    });
  }

  if ($('login-forgot')) {
    $('login-forgot').addEventListener('click', async () => {
      const em = $('login-email') ? $('login-email').value.trim() : '';
      if (!fbOn()) return;
      if (!em) {
        if (le) { le.className = 'text-xs text-rose-400 min-h-[1rem]'; le.textContent = 'Nhập email admin rồi bấm lại “Quên mật khẩu?”.'; }
        return;
      }
      try {
        await window.cloudy.resetPassword(em);
        if (le) { le.className = 'text-xs text-emerald-400 min-h-[1rem]'; le.textContent = 'Đã gửi email đặt lại mật khẩu (kiểm tra cả mục Spam).'; }
      } catch (err) {
        if (le) { le.className = 'text-xs text-rose-400 min-h-[1rem]'; le.textContent = AUTH_ERR[err.code] || 'Không gửi được email.'; }
      }
    });
  }

  if (fbOn() && typeof window.cloudy.onUser === 'function') {
    window.cloudy.onUser(u => {
      isAdmin = Boolean(u && (u.email || '').toLowerCase() === window.cloudy.adminEmail);
      if ($('nav-login-label')) $('nav-login-label').textContent = isAdmin ? 'Admin' : 'Login';
    });
  }
  if (location.hash === '#login') setTimeout(openLogin, 300);
});