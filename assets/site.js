(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var Q = new URLSearchParams(location.search);
  var CAPTURE = Q.has('capture');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = matchMedia('(pointer: coarse)').matches;
  var lite = root.classList.contains('lite') || Q.has('lite');
  if (lite) root.classList.add('lite');
  var desktop = !touch && innerWidth > 820;
  var G = window.gsap, ST = window.ScrollTrigger;
  var motion = !!(G && ST) && !reduce;
  if (motion) G.registerPlugin(ST);

  /* ---------- header ---------- */
  var hdr = $('.hdr'), stage = $('.hero__stage'), lastY = 0;
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var past = y > stage.offsetHeight - 80;
    hdr.classList.toggle('is-solid', past);
    hdr.classList.toggle('is-hidden', past && y > lastY + 2 && !root.classList.contains('menu-open'));
    if (y < lastY - 2) hdr.classList.remove('is-hidden');
    lastY = y;
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- menu (Lacourte) ---------- */
  var menu = $('#menu'), mbtn = $('.menu-btn'), mk = $('.menu__k'), lenis = null;
  function setMenu(open) {
    mbtn.setAttribute('aria-expanded', open);
    $('.menu-btn__l').textContent = open ? 'Schließen' : 'Menü';
    root.classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; menu.getBoundingClientRect(); menu.classList.add('is-open'); lenis && lenis.stop(); }
    else { menu.classList.remove('is-open'); lenis && lenis.start(); setTimeout(function () { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 900); }
  }
  mbtn.addEventListener('click', function () { setMenu(mbtn.getAttribute('aria-expanded') !== 'true'); });
  $$('.menu__nav a').forEach(function (a) {
    a.addEventListener('mouseenter', function () { mk.textContent = a.getAttribute('data-k'); });
    a.addEventListener('focus', function () { mk.textContent = a.getAttribute('data-k'); });
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('menu-open')) setMenu(false); });

  /* ---------- smooth scroll: desktop only, native momentum on touch ---------- */
  if (desktop && !lite && !reduce && !CAPTURE && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
    if (motion) { lenis.on('scroll', ST.update); G.ticker.add(function (t) { lenis.raf(t * 1000); }); G.ticker.lagSmoothing(0); }
    else { (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0); }
  }
  function goTo(el) {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href'); if (id.length < 2) return;
    var el = $(id); if (!el) return;
    e.preventDefault();
    if (root.classList.contains('menu-open')) { setMenu(false); setTimeout(function () { goTo(el); }, 450); }
    else if (sheet.open) { closeSheet(function () { goTo(el); }); }
    else goTo(el);
  });

  /* ---------- sheet: areas, articles, legal ---------- */
  var sheet = $('#sheet'), lastFocus = null;
  function fill(key) {
    var tpl = $('#tpl-' + key); if (!tpl) return false;
    $('[data-k]', sheet).textContent = tpl.getAttribute('data-k');
    $('[data-t]', sheet).textContent = tpl.getAttribute('data-t');
    var c = $('[data-c]', sheet); c.innerHTML = ''; c.appendChild(tpl.content.cloneNode(true));
    $('.sheet__scroll', sheet).scrollTop = 0;
    return true;
  }
  function openSheet(key) {
    if (!fill(key)) return;
    if (!sheet.open) {
      lastFocus = document.activeElement;
      if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', '');
      root.classList.add('has-modal'); lenis && lenis.stop();
    }
    $('.sheet__x', sheet).focus({ preventScroll: true });
  }
  function closeSheet(after) {
    if (!sheet.open) { after && after(); return; }
    sheet.classList.add('is-closing');
    setTimeout(function () {
      sheet.classList.remove('is-closing');
      if (sheet.close) sheet.close(); else sheet.removeAttribute('open');
      root.classList.remove('has-modal'); lenis && lenis.start();
      if (after) after(); else if (lastFocus) lastFocus.focus({ preventScroll: true });
    }, reduce ? 0 : 420);
  }
  sheet.addEventListener('cancel', function (e) { e.preventDefault(); closeSheet(); });
  $('[data-close]', sheet).addEventListener('click', function () { closeSheet(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-area],[data-article],[data-modal]'); if (!t) return;
    e.preventDefault();
    openSheet(t.getAttribute('data-area') || t.getAttribute('data-article') || t.getAttribute('data-modal'));
  });

  /* ---------- FAQ: one open at a time, smooth height ---------- */
  $$('.qa').forEach(function (d) {
    var s = $('summary', d), a = $('.qa__a', d);
    s.addEventListener('click', function (e) {
      if (reduce) return;
      e.preventDefault();
      if (d.open) {
        a.style.height = a.scrollHeight + 'px'; a.getBoundingClientRect();
        a.style.transition = 'height .5s cubic-bezier(.22,1,.36,1)'; a.style.height = '0px';
        setTimeout(function () { d.open = false; a.style.height = ''; a.style.transition = ''; }, 500);
      } else {
        $$('.qa[open]').forEach(function (o) { if (o !== d) $('summary', o).click(); });
        d.open = true; var h = a.scrollHeight; a.style.height = '0px'; a.getBoundingClientRect();
        a.style.transition = 'height .6s cubic-bezier(.22,1,.36,1)'; a.style.height = h + 'px';
        setTimeout(function () { a.style.height = ''; a.style.transition = ''; ST && ST.refresh(); }, 620);
      }
    });
  });

  /* ---------- map: 2-click consent ---------- */
  var mapBtn = $('[data-map-load]');
  mapBtn && mapBtn.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.google.com/maps?q=Weinsbergstra%C3%9Fe+190,+50825+K%C3%B6ln&z=16&output=embed';
    f.title = 'Karte: Weinsbergstraße 190, Köln'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    $('[data-map]').appendChild(f); $('.map__ui').hidden = true; $('.map__pin').hidden = true;
  });

  /* ---------- form ---------- */
  var form = $('#caseForm'), steps = $$('.fs', form), cur = 1;
  function errEl(n) { return $('[data-err="' + n + '"]', form); }
  function setErr(n, msg, field) { errEl(n).textContent = msg || ''; if (field) field.setAttribute('aria-invalid', msg ? 'true' : 'false'); return !msg; }
  var ta = form.schilderung, chars = $('[data-chars]', form), dateF = $('.field--date', form);
  ta.addEventListener('input', function () { chars.textContent = ta.value.length; if (ta.value.trim().length >= 20) setErr('schilderung', '', ta); });
  $$('input[name="frist"]', form).forEach(function (r) { r.addEventListener('change', function () { dateF.hidden = form.frist.value !== 'Ja'; if (dateF.hidden) setErr('fristdatum', '', form.fristdatum); }); });
  $$('input[name="thema"]', form).forEach(function (r) { r.addEventListener('change', function () { setErr('thema', ''); setTimeout(function () { go(2); }, 260); }); });
  form.consent.addEventListener('change', function () { if (form.consent.checked) setErr('consent', ''); });
  ['name', 'email'].forEach(function (n) { form[n].addEventListener('blur', function () { if (form[n].value) validate(3, n); }); });
  function validate(step, only) {
    var ok = true;
    if (step === 1) ok = setErr('thema', $('input[name="thema"]:checked', form) ? '' : 'Bitte wählen Sie ein Thema.');
    if (step === 2) {
      ok = setErr('schilderung', ta.value.trim().length < 20 ? 'Ein, zwei Sätze reichen – mindestens 20 Zeichen.' : '', ta) && ok;
      if (form.frist.value === 'Ja') {
        var v = form.fristdatum.value, today = new Date(); today.setHours(0, 0, 0, 0);
        ok = setErr('fristdatum', !v ? 'Bis wann läuft die Frist?' : (new Date(v) < today ? 'Das Datum liegt in der Vergangenheit.' : ''), form.fristdatum) && ok;
      }
    }
    if (step === 3) {
      if (!only || only === 'name') ok = setErr('name', form.name.value.trim().length < 2 ? 'Wie dürfen wir Sie ansprechen?' : '', form.name) && ok;
      if (!only || only === 'email') ok = setErr('email', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.value.trim()) ? '' : 'Bitte prüfen Sie die E-Mail-Adresse.', form.email) && ok;
      if (!only) ok = setErr('consent', form.consent.checked ? '' : 'Bitte stimmen Sie der Verarbeitung zu, damit wir antworten können.') && ok;
    }
    return ok;
  }
  function go(n) {
    if (n > cur && !validate(cur)) { var f = $('[aria-invalid="true"]', form); f && f.focus(); return; }
    cur = n;
    steps.forEach(function (s) { s.classList.toggle('is-active', +s.getAttribute('data-step') === n); });
    $$('[data-dot]', form).forEach(function (d) { var i = +d.getAttribute('data-dot'); d.classList.toggle('is-on', i === n); d.classList.toggle('is-done', i < n); });
    $('.form__bar span', form).style.transform = 'scaleX(' + n / 3 + ')';
    $('[data-prev]', form).hidden = n === 1; $('[data-next]', form).hidden = n === 3; $('[data-submit]', form).hidden = n !== 3;
  }
  $('[data-next]', form).addEventListener('click', function () { go(cur + 1); });
  $('[data-prev]', form).addEventListener('click', function () { go(cur - 1); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(3)) { var f = $('[aria-invalid="true"]', form) || form.consent; f.focus(); return; }
    var done = $('#caseDone'), first = form.name.value.trim().split(/\s+/)[0];
    $('[data-done-name]', done).textContent = first ? ', ' + first : '';
    $('[data-done-id]', done).textContent = 'CLW-' + new Date().getFullYear() + '-' + (1000 + Math.floor(Math.random() * 9000));
    $('[data-done-topic]', done).textContent = form.thema.value;
    form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
  });
  $('[data-reset]').addEventListener('click', function () { form.reset(); chars.textContent = '0'; dateF.hidden = true; $('#caseDone').hidden = true; form.hidden = false; go(1); });

  /* ---------- bite engine (footer easter egg) ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function bite(group, x, y, r, cx, cy) {
    var g = document.createElementNS(NS, 'g'), ang = Math.atan2(cy - y, cx - x);
    function c(px, py, pr) { var e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', px); e.setAttribute('cy', py); e.setAttribute('r', pr); e.setAttribute('fill', '#000'); g.appendChild(e); }
    c(x, y, r);
    for (var i = 0; i < 9; i++) { var a = ang + (-1 + 2 * i / 8) * 1.05; c(x + Math.cos(a) * r * .97, y + Math.sin(a) * r * .97, r * (i === 0 || i === 8 ? .1 : .15)); }
    group.appendChild(g); return g;
  }
  var egg = $('.ftr__egg'), eggG = $('#eggBites'), eggN = 0;
  egg && egg.addEventListener('click', function (e) {
    var svg = $('svg', egg), r = svg.getBoundingClientRect();
    var x = e.clientX ? (e.clientX - r.left) / r.width * 1000 : 820, y = e.clientY ? (e.clientY - r.top) / r.height * 1000 : 260;
    var d = Math.hypot(x - 500, y - 520) || 1; x = 500 + (x - 500) / d * 400; y = 520 + (y - 520) / d * 400;
    var g = bite(eggG, x, y, 150 + Math.random() * 40, 500, 520);
    if (motion) G.fromTo(g, { scale: 0, svgOrigin: x + ' ' + y }, { scale: 1, duration: .35, ease: 'back.out(2.2)' });
    if (++eggN > 7) { eggG.innerHTML = ''; eggN = 0; }
    if (navigator.vibrate) navigator.vibrate(10);
  });

  /* ---------- WebGL signet (lazy, with fallback) ---------- */
  var glCanvas = $('.firm__gl'), firmStage = $('.firm__stage');
  function glOK() { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
  if (!lite && !reduce && !CAPTURE && glOK() && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io.disconnect();
      import('./js/signet.js').then(function (m) { m.init(glCanvas, firmStage); }).catch(function () { /* fallback image stays */ });
    }, { rootMargin: '800px 0px' });
    io.observe(firmStage);
  }

  /* ---------- loader + choreography ---------- */
  function loader(done) {
    var L = $('.loader');
    if (root.classList.contains('seen') || reduce || !motion || lite) { L && L.remove(); done(); return; }
    var n = $('.loader__n'), o = { v: 0 }, lb = $$('.lb'), t = $('.loader__t');
    var lines = ['Wir beißen uns gerade rein.', 'Noch ein Biss.', 'Ab hier übernehmen wir.'];
    var tl = G.timeline({ onComplete: function () { try { sessionStorage.setItem('clawo-l', '1'); } catch (e) {} L.remove(); } });
    tl.to(o, { v: 100, duration: 1.7, ease: 'power2.inOut', onUpdate: function () { n.textContent = Math.round(o.v); } }, 0);
    [0.5, 1.05, 1.6].forEach(function (at, i) {
      tl.to(lb[i], { scale: 1, duration: .28, ease: 'back.out(2.6)' }, at)
        .to('.loader__ring', { scale: .94, duration: .08, yoyo: true, repeat: 1, ease: 'power2.out' }, at)
        .call(function () { t.textContent = lines[i]; }, null, at);
    });
    tl.to('.loader__inner', { y: -30, opacity: 0, duration: .5, ease: 'power3.in' }, 2.05)
      .to(L, { yPercent: -100, duration: .9, ease: 'expo.inOut' }, 2.25)
      .call(done, null, 2.35);
  }

  function choreo() {
    if (!motion) return;
    var intro = G.timeline({ defaults: { ease: 'expo.out' } });
    intro.fromTo('.hero__pic img', { scale: 1.18 }, { scale: 1.06, duration: 2.2 }, 0)
      .from('.hm', { yPercent: 35, opacity: 0, duration: 1.6 }, .1)
      .from('.hm-o', { rotate: -140, scale: .5, opacity: 0, duration: 1.6, transformOrigin: '50% 50%' }, .25)
      .from('.hero__kick', { opacity: 0, y: 10, duration: 1 }, .6)
      .from('.h1 .ln > span', { yPercent: 105, duration: 1.3, stagger: .1 }, .5)
      .from('.hero__copy .label, .lede, .ctas, .trust', { opacity: 0, y: 18, duration: 1, stagger: .06 }, .8);

    var mm = G.matchMedia();
    mm.add('(min-width: 821px) and (pointer: fine)', function () {
      if (lite) return;
      // hero: Wordstone parallax – the wordmark lingers, the material drifts
      G.to('.hero__mark', { yPercent: -70, scale: .86, ease: 'none', scrollTrigger: { trigger: '.hero__stage', start: 'top top', end: 'bottom top', scrub: true } });
      G.to('.hero__pic img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero__stage', start: 'top top', end: 'bottom top', scrub: true } });
      // stance (Ario): pinned word swap
      var words = $$('.sw'); $('.stance').classList.add('is-pinned');
      G.set(words, { yPercent: 110 }); G.set(words[0], { yPercent: 0 });
      var stl = G.timeline({ scrollTrigger: { trigger: '.stance', start: 'top top', end: '+=' + (words.length * 55) + '%', scrub: .6, pin: '.stance__pin', anticipatePin: 1 } });
      words.forEach(function (w, i) { if (!i) return; stl.to(words[i - 1], { yPercent: -110, duration: 1, ease: 'power3.inOut' }, i).to(w, { yPercent: 0, duration: 1, ease: 'power3.inOut' }, i); });
      stl.to({}, { duration: .6 });
      // device tilt
      G.fromTo('.device', { rotateX: 14, y: 60, transformPerspective: 1400 }, { rotateX: 0, y: 0, ease: 'none', scrollTrigger: { trigger: '.portal', start: 'top bottom', end: 'center center', scrub: true } });
    });
    mm.add('(max-width: 820px), (pointer: coarse)', function () {
      $$('.sw').forEach(function (w) { G.from(w, { xPercent: -12, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: w, start: 'top 88%', once: true } }); });
    });
    // claim band, both devices (transform only)
    G.fromTo('.claim__track', { xPercent: 0 }, { xPercent: -50, ease: 'none', scrollTrigger: { trigger: '.claim', start: 'top bottom', end: 'bottom top', scrub: lite ? true : .4 } });
    // steps: line + dots
    var stepEls = $$('.step');
    ST.create({ trigger: '.steps__list', start: 'top 75%', end: 'bottom 55%', scrub: true,
      onUpdate: function (s) { var l = $('.steps__line span'); if (l) l.style.transform = 'scaleX(' + s.progress + ')'; stepEls.forEach(function (el, i) { el.classList.toggle('is-on', s.progress >= i / 3 - .02); }); } });
    // dark sections → header
    $$('.stance, .firm, .case, .ftr').forEach(function (sec) { ST.create({ trigger: sec, start: 'top 60px', end: 'bottom 60px', onToggle: function (s) { hdr.classList.toggle('is-dark', s.isActive); } }); });
    addEventListener('load', function () { ST.refresh(); });
  }

  if (CAPTURE) { window.__ready = false; }
  loader(function () { choreo(); window.__ready = true; });
})();
