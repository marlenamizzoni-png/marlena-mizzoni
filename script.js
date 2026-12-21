/* =========================================================
   MARLENA MIZZONI — portfolio behavior
   1. Page switching (home <-> project pages)
   2. Mobile menu
   3. Header that turns solid on scroll
   4. "Happy accident" shuffle
   5. Stickers that drift with the mouse
   6. Preview image that follows the mouse over the project list
   7. Lightbox for enlarging images
   8. Copy email button
   9. Fade-in on scroll
   ========================================================= */
/* ---------- YOUR SETTINGS ----------
   Paste your LinkedIn profile address between the quotes, e.g.
   'https://www.linkedin.com/in/your-name'. Until then, LinkedIn links jump to Contact. */
const LINKEDIN_URL = 'https://www.linkedin.com/in/marlena-mizzoni-2b2802352/';

{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const home = $('#home');
  const cases = $$('article.case');
  const caseIds = cases.map(c => c.id);
  const head = $('#head');
  const wipe = $('#wipe');

  /* ---------- 1. Page switching ----------
     The address ends in #grain, #skillit, etc. for project pages,
     or #work / #about / #contact for spots on the home page. */
  let current = null;

  function show(hash, animate) {
    const id = (hash || '').replace('#', '');
    const isCase = caseIds.includes(id);
    const target = isCase ? id : 'home';

    const swap = () => {
      if (target !== current) {
        home.hidden = isCase;
        cases.forEach(c => { c.hidden = c.id !== id; });
        current = target;
        const art = isCase ? $('#' + id) : null;
        head.style.setProperty('--head-fg', art ? getComputedStyle(art).getPropertyValue('--fg') : '');
        head.style.setProperty('--head-bg', art ? getComputedStyle(art).getPropertyValue('--bg') : '');
        document.title = art ? `${$('h1', art).textContent} — Marlena Mizzoni` : 'Marlena Mizzoni — Graphic & UX Designer';
        observeReveals();
        if (!isCase) requestAnimationFrame(() => { measure(); onHeroScroll(); place(); });
      }
      if (isCase) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        $('h1', $('#' + id)).setAttribute('tabindex', '-1');
        $('h1', $('#' + id)).focus({ preventScroll: true });
      } else if (id && id !== 'top' && $('#' + id)) {
        $('#' + id).scrollIntoView({ behavior: animate && !calm ? 'smooth' : 'instant' });
      } else {
        window.scrollTo({ top: 0, behavior: animate && !calm ? 'smooth' : 'instant' });
      }
      updateNav(id);
    };

    // colored "wipe" between pages (skipped for same-page jumps and reduced motion)
    if (!animate || calm || target === current) { swap(); return; }
    const art = isCase ? $('#' + id) : null;
    wipe.style.setProperty('--wipe', art ? getComputedStyle(art).getPropertyValue('--ac') : 'var(--cherry)');
    wipe.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' })
      .finished.then(() => {
        swap();
        wipe.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 520, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' });
      });
  }

  function updateNav(id) {
    $$('.nav a').forEach(a => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + id)));
  }

  addEventListener('hashchange', () => show(location.hash, true));

  /* ---------- LinkedIn links ---------- */
  if (LINKEDIN_URL) {
    $$('[data-linkedin]').forEach(a => { a.href = LINKEDIN_URL; a.target = '_blank'; a.rel = 'noopener'; });
  }

  /* ---------- No widows ----------
     Ties the last two words of every paragraph and caption together with a
     non-breaking space, so a single word never sits alone on the last line.
     It runs on all text automatically, including text you add later. */
  function noWidows(root = document) {
    $$('p, figcaption, dd, li > p, .what, .case-lede, .card p', root).forEach(el => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let last = null;
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) last = walker.currentNode;
      if (!last) return;
      const t = last.nodeValue.replace(/\s+$/, '');
      const i = t.lastIndexOf(' ');
      if (i < 1) return;
      const tail = t.slice(i + 1), prev = t.slice(0, i).split(' ').pop();
      if ((prev + tail).length > 24) return; // keep long pairs free to break on small phones
      // also stop hyphenated words (like "hand-drawn") from splitting at the hyphen
      const head = t.slice(0, i - prev.length);
      last.nodeValue = head + prev.replace(/-/g, '\u2011') + '\u00a0' + tail.replace(/-/g, '\u2011') + last.nodeValue.slice(t.length);
    });
  }
  noWidows();

  /* ---------- 2. Mobile menu ---------- */
  const menuBtn = $('#menuBtn');
  const setMenu = open => {
    head.toggleAttribute('data-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  };
  menuBtn.addEventListener('click', () => setMenu(!head.hasAttribute('data-open')));
  $$('.nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && head.hasAttribute('data-open')) setMenu(false); });

  /* ---------- 3. Solid header after scrolling ---------- */
  const onScroll = () => head.classList.toggle('is-solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- 4. The desktop: folders scattered (chaos) → lined up (kindly) ----------
     Each folder has a "messy" spot (data-mess = left %, top %, tilt).
     As you scroll through the hero, every folder glides into its slot in the dock. */
  const stage = $('#stage'), dock = $('#dock'), hint = $('#hint'), hero = $('.hero');
  const folders = $$('.folder');
  const small = () => innerWidth <= 760;
  let mess = folders.map(f => f.dataset.mess.split(',').map(Number));
  let slots = [], progress = calm ? 1 : 0;

  function measure() {
    if (small()) return;
    const sr = stage.getBoundingClientRect(), dr = dock.getBoundingClientRect();
    const fw = folders[0].offsetWidth, fh = folders[0].offsetHeight;
    const n = folders.length, usable = dr.width, step = Math.min(usable / n, fw * 1.6);
    const start = dr.left - sr.left + (usable - step * n) / 2 + (step - fw) / 2;
    slots = folders.map((_, i) => [start + i * step, dr.top - sr.top + (dr.height - fh) / 2]);
  }

  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function place() {
    if (small()) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    folders.forEach((f, i) => {
      const t = ease(Math.min(1, Math.max(0, progress * 1.25 - i * .035)));  // slight stagger
      const [mx, my, mr] = mess[i];
      const x0 = mx / 100 * (W - f.offsetWidth), y0 = 70 + my / 100 * (H - f.offsetHeight - 140);
      const [x1, y1] = slots[i] || [x0, y0];
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = mr * (1 - t);
      f.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
      f.style.zIndex = String(t > .98 ? 1 : 2 + i);
    });
    hint.style.opacity = String(Math.max(0, 1 - progress * 3));
  }

  function onHeroScroll() {
    if (small() || calm || current !== 'home') return;
    const total = hero.offsetHeight - stage.offsetHeight;
    progress = total > 0 ? Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / total)) : 1;
    place();
  }
  let rafId = 0;
  addEventListener('scroll', () => { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(onHeroScroll); }, { passive: true });
  addEventListener('resize', () => { measure(); onHeroScroll(); place(); });

  /* ---------- 5. "Make a happy accident" ----------
     Scatters the folders somewhere new and stretches the letters of "chaos,". */
  const chaos = $('#chaos');
  chaos.innerHTML = [...chaos.textContent].map(ch => `<span>${ch}</span>`).join('');
  const letters = $$('span', chaos);
  const rand = (min, max) => min + Math.random() * (max - min);

  function fitChaos() {
    const room = chaos.parentElement.parentElement.clientWidth;
    let guard = 0;
    while (chaos.scrollWidth > room * 0.98 && guard++ < 30) {
      letters.forEach(l => { const now = parseFloat(l.style.fontStretch) || 62; l.style.fontStretch = Math.max(50, now - 6) + '%'; });
    }
  }

  function happyAccident() {
    mess = folders.map(() => [rand(2, 92), rand(0, 80), rand(-16, 16)]);
    letters.forEach(l => {
      l.style.fontStretch = rand(52, 110).toFixed(0) + '%';
      l.style.transform = `translateY(${rand(-0.06, 0.06).toFixed(3)}em) rotate(${rand(-5, 5).toFixed(1)}deg)`;
    });
    fitChaos();
    if (small()) {
      folders.forEach(f => { f.style.rotate = rand(-10, 10).toFixed(1) + 'deg'; });
      return;
    }
    if (calm) { progress = 0; place(); setTimeout(() => { progress = 1; place(); }, 1200); return; }
    folders.forEach(f => { f.style.transition = 'transform .8s cubic-bezier(.2,.8,.2,1)'; });
    if (scrollY > 10 && progress > .05) scrollTo({ top: 0, behavior: 'smooth' });
    progress = Math.min(progress, 0); place();
    setTimeout(() => folders.forEach(f => { f.style.transition = ''; }), 850);
  }
  $('#undo').addEventListener('click', happyAccident);
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && current === 'home' && !e.target.closest('input, textarea, [contenteditable]')) {
      e.preventDefault(); happyAccident();
    }
  });

  /* ---------- 6. Preview that follows the mouse over the list ---------- */
  const peek = $('#peek'), peekImg = $('img', peek), peekNote = $('#peekNote');
  peekImg.addEventListener('error', () => peek.classList.add('note'));
  if (finePointer) {
    $$('#index a[data-preview]').forEach(a => {
      a.addEventListener('pointerenter', () => {
        peek.classList.remove('note');
        peek.style.setProperty('--row', getComputedStyle(a).getPropertyValue('--row'));
        peekNote.textContent = a.dataset.fallback || '';
        peekImg.src = a.dataset.preview;
        peek.classList.add('on');
      });
      a.addEventListener('pointerleave', () => peek.classList.remove('on'));
      a.addEventListener('pointermove', e => { peek.style.left = e.clientX + 'px'; peek.style.top = e.clientY + 'px'; });
      a.addEventListener('click', () => peek.classList.remove('on'));
    });
  }

  /* ---------- 7. Lightbox ---------- */
  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbCount = $('#lbCount');
  let group = [], at = 0, opener = null;
  function openAt(i) {
    at = (i + group.length) % group.length;
    const b = group[at];
    lbImg.src = b.dataset.zoom;
    lbImg.alt = $('img', b)?.alt || b.dataset.cap || '';
    lbCap.textContent = b.dataset.cap || '';
    lbCount.textContent = group.length > 1 ? `${at + 1} of ${group.length} · use ← → keys` : '';
  }
  $$('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    const inPlay = b.closest('.play-grid');
    group = inPlay ? $$('.play-grid [data-zoom]') : [b];
    opener = b;
    openAt(group.indexOf(b));
    if (typeof lb.showModal === 'function') lb.showModal(); else lb.setAttribute('open', '');
  }));
  const closeLb = () => { lb.open && lb.close(); };
  $('#lbClose').addEventListener('click', closeLb);
  lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-img')) closeLb(); });
  lb.addEventListener('close', () => opener?.focus());
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') openAt(at + 1);
    if (e.key === 'ArrowLeft') openAt(at - 1);
  });

  /* ---------- 8. Copy email ---------- */
  const copyBtn = $('#copyMail'), copied = $('#copied');
  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    try { await navigator.clipboard.writeText(email); copied.textContent = 'Copied! Talk soon.'; }
    catch { copied.textContent = email; }
    setTimeout(() => { copied.textContent = ''; }, 4000);
  });

  /* ---------- 9. Fade-in on scroll ---------- */
  const revealer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); revealer.unobserve(en.target); }
      }), { rootMargin: '0px 0px -8% 0px', threshold: .08 })
    : null;
  function observeReveals() {
    const fresh = $$('[data-reveal]:not(.in)').filter(el => !el.closest('[hidden]'));
    // anything already on screen (like a page title) appears right away
    requestAnimationFrame(() => fresh.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) el.classList.add('in');
    }));
    fresh.forEach(el => { revealer ? revealer.observe(el) : el.classList.add('in'); });
  }
  // safety net: never leave anything hidden if the observer is slow
  addEventListener('scroll', () => {
    $$('[data-reveal]:not(.in)').forEach(el => {
      if (el.closest('[hidden]')) return;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.95 && r.bottom > 0) el.classList.add('in');
    });
  }, { passive: true });

  /* ---------- Start ---------- */
  show(location.hash, false);
  onScroll();
  const settle = () => { measure(); onHeroScroll(); place(); };
  settle();
  document.fonts?.ready.then(settle);
  addEventListener('load', settle);
}
