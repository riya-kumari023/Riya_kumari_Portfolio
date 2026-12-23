/* =====================================================================
   Riya Kumari — Portfolio scripts (no dependencies)
   ===================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------- Toast ---------- */
  var toastEl = $('#toast');
  var toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-shown'); }, 2200);
  }

  /* ---------- Theme ---------- */
  var themeBtn = $('#themeToggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    if (themeMeta) themeMeta.setAttribute('content', t === 'light' ? '#f8fafc' : '#0a0e1a');
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    document.dispatchEvent(new CustomEvent('themechange'));
  }
  applyTheme(root.getAttribute('data-theme') || 'dark');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try { localStorage.setItem('rk-theme', next); } catch (e) {}
    });
  }

  /* ---------- Mobile menu ---------- */
  var burger = $('#navBurger');
  var links = $('#navLinks');
  function closeMenu() {
    if (!links) return;
    links.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open menu');
  }
  if (burger && links) {
    burger.addEventListener('click', function () {
      var open = links.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    $$('a', links).forEach(function (a) { a.addEventListener('click', closeMenu); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    document.addEventListener('click', function (e) {
      if (links.classList.contains('is-open') && !links.contains(e.target) && !burger.contains(e.target)) closeMenu();
    });
  }

  /* ---------- Nav state + scroll progress ---------- */
  var nav = $('#nav');
  var bar = $('#scrollBar');
  var toTopBtn = document.getElementById('toTop');
  var ticking = false;
  function onScroll() {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (nav) nav.classList.toggle('is-scrolled', y > 10);
    if (toTopBtn) toTopBtn.classList.toggle('is-shown', y > 700);
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  /* ---------- Active nav link ---------- */
  var navMap = {};
  $$('.nav__links a').forEach(function (a) { navMap[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          Object.keys(navMap).forEach(function (k) { navMap[k].classList.toggle('is-active', k === en.target.id); });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { secObs.observe(s); });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$('.reveal');
  // stagger siblings that reveal together
  revealEls.forEach(function (el) {
    var sibs = $$(':scope > .reveal', el.parentElement);
    var i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--delay', Math.min(i, 6) * 90 + 'ms');
  });
  if ('IntersectionObserver' in window && !reduceMotion) {
    var revObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          revObs.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { revObs.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Count-up stats ---------- */
  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    if (reduceMotion || isNaN(target)) return;
    var start = null;
    var dur = 1400;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target.toFixed(dec);
    }
    el.textContent = (0).toFixed(dec);
    requestAnimationFrame(step);
  }
  var stats = $$('[data-count]');
  setTimeout(function () { stats.forEach(countUp); }, 500);

  /* ---------- Telemetry console (typed JSON profile) ---------- */
  var consoleBody = $('#consoleBody');
  var script = [
    [['c-prompt', '$ '], ['c-cmd', 'mosquitto_sub -t riya/profile -v']],
    [['c-com', '# connected · qos 1 · waiting for message…']],
    [['c-pun', '{']],
    [['', '  '], ['c-key', '"name"'], ['c-pun', ': '], ['c-str', '"Riya Kumari"'], ['c-pun', ',']],
    [['', '  '], ['c-key', '"role"'], ['c-pun', ': '], ['c-str', '"AI/ML System Engineer"'], ['c-pun', ',']],
    [['', '  '], ['c-key', '"org"'], ['c-pun', ': '], ['c-str', '"Dhruva Technologies"'], ['c-pun', ',']],
    [['', '  '], ['c-key', '"base"'], ['c-pun', ': '], ['c-str', '"New Delhi, IN"'], ['c-pun', ',']],
    [['', '  '], ['c-key', '"focus"'], ['c-pun', ': [']],
    [['', '    '], ['c-str', '"lightning nowcasting"'], ['c-pun', ', '], ['c-str', '"IoT telemetry"'], ['c-pun', ',']],
    [['', '    '], ['c-str', '"signal processing"'], ['c-pun', ', '], ['c-str', '"offline AI"']],
    [['', '  '], ['c-pun', '],']],
    [['', '  '], ['c-key', '"stack"'], ['c-pun', ': ['], ['c-str', '"Python"'], ['c-pun', ', '], ['c-str', '"PyTorch"'], ['c-pun', ', '], ['c-str', '"FastAPI"'], ['c-pun', ', '], ['c-str', '"MQTT"'], ['c-pun', ', '], ['c-str', '"Docker"'], ['c-pun', ']']],
    [['c-pun', '}']]
  ];

  function renderConsoleInstant() {
    consoleBody.innerHTML = '';
    script.forEach(function (line, li) {
      line.forEach(function (seg) {
        var s = document.createElement('span');
        if (seg[0]) s.className = seg[0];
        s.textContent = seg[1];
        consoleBody.appendChild(s);
      });
      if (li < script.length - 1) consoleBody.appendChild(document.createTextNode('\n'));
    });
    var c = document.createElement('span');
    c.className = 'caret';
    consoleBody.appendChild(c);
  }

  function typeConsole() {
    consoleBody.innerHTML = '';
    var caret = document.createElement('span');
    caret.className = 'caret';
    consoleBody.appendChild(caret);
    var li = 0, si = 0, ci = 0, span = null;

    function tick() {
      if (li >= script.length) return;
      var line = script[li];
      var seg = line[si];
      if (!span) {
        span = document.createElement('span');
        if (seg[0]) span.className = seg[0];
        consoleBody.insertBefore(span, caret);
      }
      span.textContent += seg[1].charAt(ci);
      ci++;
      var delay = li === 0 ? 38 : 14;
      if (ci >= seg[1].length) {
        span = null; ci = 0; si++;
        if (si >= line.length) {
          si = 0; li++;
          if (li < script.length) consoleBody.insertBefore(document.createTextNode('\n'), caret);
          delay = li === 1 ? 380 : li === 2 ? 650 : 70;
        }
      }
      setTimeout(tick, delay);
    }
    setTimeout(tick, 700);
  }

  if (consoleBody) {
    if (reduceMotion) renderConsoleInstant();
    else typeConsole();
  }

  /* ---------- Rotating role typer ---------- */
  var typedEl = $('#typedRole');
  if (typedEl) {
    var roles = ['AI / ML Engineer', 'Intelligent Systems', 'IoT & Edge AI', 'Sensor Fusion', 'Signal Processing'];
    if (reduceMotion) {
      typedEl.textContent = roles.join(' · ');
    } else {
      var ri = 0, chars = roles[0].length, deleting = true;
      var typeStep = function () {
        var word = roles[ri];
        if (deleting) {
          chars--;
          typedEl.textContent = word.slice(0, chars);
          if (chars <= 0) { deleting = false; ri = (ri + 1) % roles.length; return setTimeout(typeStep, 350); }
          return setTimeout(typeStep, 35);
        }
        word = roles[ri];
        chars++;
        typedEl.textContent = word.slice(0, chars);
        if (chars >= word.length) { deleting = true; return setTimeout(typeStep, 1800); }
        setTimeout(typeStep, 75);
      };
      setTimeout(typeStep, 2200);
    }
  }

  /* ---------- Hero canvas: particle network ---------- */
  var canvas = $('#meshCanvas');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var hero = canvas.parentElement;
    var W = 0, H = 0, DPR = 1;
    var nodes = [];
    var colors = {};
    var pointer = { x: -9999, y: -9999 };
    var running = false, rafId = null;
    var LINK = 140, HOVER = 170;

    function readColors() {
      var cs = getComputedStyle(root);
      colors.node = cs.getPropertyValue('--mesh-node').trim() || '129,140,248';
      colors.link = cs.getPropertyValue('--mesh-link').trim() || '148,163,184';
      colors.hover = cs.getPropertyValue('--mesh-hover').trim() || '192,132,252';
      colors.light = root.getAttribute('data-theme') === 'light';
    }

    function resize() {
      var rect = hero.getBoundingClientRect();
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      var count = Math.max(20, Math.min(80, Math.round((W * H) / 17000)));
      nodes = [];
      for (var i = 0; i < count; i++) {
        nodes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          r: Math.random() * 1.5 + 1
        });
      }
      if (!running) draw();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var i, j, n, m, dx, dy, d;

      if (running) {
        for (i = 0; i < nodes.length; i++) {
          n = nodes[i];
          // gentle pull toward the pointer (classic "grab" effect)
          dx = pointer.x - n.x; dy = pointer.y - n.y;
          d = Math.sqrt(dx * dx + dy * dy);
          if (d < HOVER && d > 1) { n.x += dx / d * 0.15; n.y += dy / d * 0.15; }
          n.x += n.vx; n.y += n.vy;
          if (n.x < 0 || n.x > W) n.vx *= -1;
          if (n.y < 0 || n.y > H) n.vy *= -1;
        }
      }

      ctx.lineWidth = 1;
      var linkAlpha = colors.light ? 0.18 : 0.16;
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        for (j = i + 1; j < nodes.length; j++) {
          m = nodes[j];
          dx = n.x - m.x; dy = n.y - m.y;
          d = dx * dx + dy * dy;
          if (d < LINK * LINK) {
            ctx.strokeStyle = 'rgba(' + colors.link + ',' + (linkAlpha * (1 - Math.sqrt(d) / LINK)).toFixed(3) + ')';
            ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y); ctx.stroke();
          }
        }
        dx = n.x - pointer.x; dy = n.y - pointer.y;
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < HOVER) {
          ctx.strokeStyle = 'rgba(' + colors.hover + ',' + (0.5 * (1 - d / HOVER)).toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
      }

      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        ctx.fillStyle = 'rgba(' + colors.node + ',' + (colors.light ? 0.55 : 0.7) + ')';
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
      }

      if (running) rafId = requestAnimationFrame(draw);
    }

    function start() {
      if (running || reduceMotion) return;
      running = true;
      rafId = requestAnimationFrame(draw);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    }

    readColors();
    resize();

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    });
    document.addEventListener('themechange', function () {
      readColors();
      if (!running) draw();
    });
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    });
    hero.addEventListener('pointerleave', function () { pointer.x = pointer.y = -9999; });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) start(); else stop(); });
      }).observe(hero);
    } else {
      start();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (hero.getBoundingClientRect().bottom > 0) start();
    });
  }

  /* ---------- Project filter ---------- */
  var filterBtns = $$('.filter');
  var projects = $$('.project');
  var emptyMsg = $('#projectsEmpty');
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      var shown = 0;
      projects.forEach(function (p) {
        var cats = (p.getAttribute('data-cats') || '').split(/\s+/);
        var show = f === 'all' || cats.indexOf(f) !== -1;
        p.classList.toggle('is-hidden', !show);
        if (show) { shown++; p.classList.add('is-visible'); }
      });
      if (emptyMsg) emptyMsg.hidden = shown !== 0;
    });
  });

  // spotlight that follows the pointer on project cards
  projects.forEach(function (p) {
    p.addEventListener('pointermove', function (e) {
      var r = p.getBoundingClientRect();
      p.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      p.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------- Copy email ---------- */
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      var done = function () { toast('Email copied to clipboard'); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, function () { toast(text); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast(text); }
        document.body.removeChild(ta);
      }
    });
  });

  /* ---------- Contact form: Web3Forms if a key is set, otherwise mailto ---------- */
  var form = $('#contactForm');
  if (form) {
    var errEl = $('#formError');
    var noteEl = $('#formNote');
    var submitBtn = form.querySelector('button[type="submit"]');
    var accessKey = (form.getAttribute('data-access-key') || '').trim();
    if (accessKey && noteEl) noteEl.textContent = 'Your message comes straight to my inbox.';

    var openMail = function (subj, body) {
      window.location.href = 'mailto:riyakumari.cse33@gmail.com?subject=' +
        encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fName = $('#cf-name'), fEmail = $('#cf-email'), fSubject = $('#cf-subject'), fMsg = $('#cf-message');
      var name = fName.value.trim();
      var email = fEmail.value.trim();
      var subject = fSubject.value.trim();
      var message = fMsg.value.trim();
      var bad = [];
      [fName, fEmail, fMsg].forEach(function (f) { f.classList.remove('is-invalid'); });
      if (!name) bad.push(fName);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad.push(fEmail);
      if (!message) bad.push(fMsg);
      if (bad.length) {
        bad.forEach(function (f) { f.classList.add('is-invalid'); });
        errEl.textContent = 'Please fill in your name, a valid email and a message.';
        errEl.hidden = false;
        bad[0].focus();
        return;
      }
      errEl.hidden = true;
      var subj = subject || ('Portfolio enquiry from ' + name);
      var body = message + '\n\n— ' + name + ' (' + email + ')';

      if (form.botcheck && form.botcheck.checked) { form.reset(); return; } // bot filled the hidden field

      if (!accessKey || !window.fetch) {
        openMail(subj, body);
        toast('Opening your email app…');
        return;
      }

      var label = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';
      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: accessKey,
          subject: subj,
          from_name: 'Portfolio contact form',
          name: name,
          email: email,
          message: message
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.success) throw new Error('not sent');
          form.reset();
          toast('Thanks! Your message has been sent.');
        })
        .catch(function () {
          toast('Could not send, opening your email app instead…');
          openMail(subj, body);
        })
        .then(function () {
          submitBtn.disabled = false;
          submitBtn.innerHTML = label;
        });
    });
  }

  /* ---------- Experience: fold company projects on phones ---------- */
  $$('.xp-toggle').forEach(function (btn) {
    var target = document.getElementById(btn.getAttribute('aria-controls'));
    if (!target) return;
    var count = target.children.length;
    btn.addEventListener('click', function () {
      var open = target.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Hide projects' : 'Show ' + count + ' projects';
      if (!open) btn.closest('.tl-item__card').scrollIntoView({ block: 'nearest' });
    });
  });

  /* ---------- Back to top ---------- */
  var toTop = $('#toTop');
  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Cursor glow (mouse/trackpad only) ---------- */
  var glow = $('#cursorGlow');
  if (glow && !reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var gx = 0, gy = 0, tx = 0, ty = 0, glowRaf = null;
    var glowStep = function () {
      gx += (tx - gx) * 0.14;
      gy += (ty - gy) * 0.14;
      glow.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
      glowRaf = (Math.abs(tx - gx) > 0.5 || Math.abs(ty - gy) > 0.5) ? requestAnimationFrame(glowStep) : null;
    };
    window.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!glow.classList.contains('is-on')) { gx = tx; gy = ty; glow.classList.add('is-on'); }
      if (!glowRaf) glowRaf = requestAnimationFrame(glowStep);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { glow.classList.remove('is-on'); });
  }

  /* ---------- Intro loader ---------- */
  if (root.classList.contains('is-loading')) {
    var loader = $('#loader');
    var t0 = Date.now();
    var loaderGone = false;
    var hideLoader = function () {
      if (loaderGone) return;
      loaderGone = true;
      var wait = Math.max(0, 850 - (Date.now() - t0));
      setTimeout(function () {
        if (loader) loader.classList.add('is-done');
        setTimeout(function () { root.classList.remove('is-loading'); }, 450);
      }, wait);
    };
    if (document.readyState === 'complete') hideLoader();
    else window.addEventListener('load', hideLoader);
    setTimeout(hideLoader, 2000); // cap, in case a resource is slow
  }

  /* ---------- Footer year ---------- */
  var y = $('#year');
  if (y) y.textContent = String(new Date().getFullYear());
})();
