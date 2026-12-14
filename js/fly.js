(function () {
  'use strict';

  var doc = document;
  var html = doc.documentElement;
  var panels = [].slice.call(doc.querySelectorAll('.panel'));
  var N = panels.length;
  var D = 1300;                      // distance between panels, in css px
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var fly = false;
  var fit = panels.map(function () { return 1; });
  var sTarget = 0, sCur = 0;
  var mx = 0, my = 0, tmx = 0, tmy = 0;
  var lastSent = { s: -1, mx: 9, my: 9 };

  html.style.setProperty('--steps', String(N - 1));
  var year = doc.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- header menu (small screens) ---------- */
  var menuBtn = doc.querySelector('.menu-btn');
  var nav = doc.getElementById('site-nav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
  }
  menuBtn.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  /* ---------- side dots ---------- */
  var dotsNav = doc.querySelector('.dots');
  var dots = panels.map(function (p, i) {
    var b = doc.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'Go to ' + p.dataset.label);
    b.addEventListener('click', function () { goTo(i); });
    dotsNav.appendChild(b);
    return b;
  });

  // set up the contact form first, so nothing else can get in its way
  try { setupForm(); } catch (err) { console.error(err); }

  /* ---------- mode switching ---------- */
  function wantFly() {
    return !reduce && window.innerWidth >= 900 && window.innerHeight >= 640;
  }
  function setMode(on) {
    fly = on;
    html.classList.toggle('fly', on);
    html.classList.toggle('flat', !on);
    if (!on) {
      panels.forEach(function (p) {
        p.style.transform = ''; p.style.opacity = ''; p.style.visibility = '';
        p.inert = false;
      });
    }
    measure();
    update(true);
  }
  function measure() {
    if (!fly) return;
    var availH = window.innerHeight - 120;
    var availW = window.innerWidth * 0.94;
    panels.forEach(function (p, i) {
      var h = p.offsetHeight || 1;
      var w = p.offsetWidth || 1;
      fit[i] = Math.min(1, availH / h, availW / w);
    });
  }

  /* ---------- scroll to section ---------- */
  function maxScroll() {
    return Math.max(1, html.scrollHeight - window.innerHeight);
  }
  function goTo(i) {
    if (fly) {
      window.scrollTo({ top: (i / (N - 1)) * maxScroll(), behavior: reduce ? 'auto' : 'smooth' });
    } else {
      panels[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    var idx = panels.findIndex(function (p) { return p.id === id; });
    if (idx < 0) return;
    e.preventDefault();
    setMenu(false);
    goTo(idx);
  });

  /* ---------- per-frame update ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function targetFromScroll() {
    var lin = clamp(window.scrollY / maxScroll(), 0, 1) * (N - 1);
    if (!fly) return lin;
    // hold each section for a moment before flying to the next one
    var i = Math.min(Math.floor(lin), N - 2);
    var f = lin - i;
    var t = clamp((f - 0.18) / 0.64, 0, 1);
    return i + t * t * (3 - 2 * t);
  }

  var activeIdx = -1;
  function setActive(i) {
    if (i === activeIdx) return;
    activeIdx = i;
    dots.forEach(function (d, k) { d.setAttribute('aria-current', String(k === i)); });
    nav.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + panels[i].id);
    });
  }

  function update(force) {
    sTarget = targetFromScroll();
    if (force) sCur = sTarget;
    var s = sCur;

    if (fly) {
      var ry = mx * 2.2;
      var rx = -my * 1.4;
      for (var i = 0; i < N; i++) {
        var z = (s - i) * D;
        var o = z <= 0 ? clamp(1 + z / (D * 0.85), 0, 1) : clamp(1 - z / (D * 0.3), 0, 1);
        o = o * o * (3 - 2 * o);
        var p = panels[i];
        if (o < 0.01) {
          if (p.style.visibility !== 'hidden') { p.style.visibility = 'hidden'; p.inert = true; }
          continue;
        }
        p.style.visibility = 'visible';
        p.style.opacity = o.toFixed(3);
        p.inert = o < 0.7;
        p.style.transform = 'translate(-50%,-50%) translate3d(0,0,' + z.toFixed(1) + 'px) rotateY(' + ry.toFixed(2) + 'deg) rotateX(' + rx.toFixed(2) + 'deg) scale(' + fit[i].toFixed(4) + ')';
      }
      setActive(clamp(Math.round(s), 0, N - 1));
    } else {
      // stacked layout: the section nearest the upper part of the screen is current
      var best = 0;
      for (var k = 0; k < N; k++) {
        if (panels[k].getBoundingClientRect().top <= window.innerHeight * 0.4) best = k;
      }
      setActive(best);
    }

    doc.documentElement.style.setProperty('--mx', mx.toFixed(3));
    doc.documentElement.style.setProperty('--my', my.toFixed(3));

    if (Math.abs(s - lastSent.s) > 0.0004 || Math.abs(mx - lastSent.mx) > 0.002 || Math.abs(my - lastSent.my) > 0.002 || force) {
      lastSent = { s: s, mx: mx, my: my };
      doc.dispatchEvent(new CustomEvent('fly:update', { detail: { s: s, mx: mx, my: my, n: N } }));
    }
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    sCur += (sTarget - sCur) * (1 - Math.exp(-dt * 6));
    if (Math.abs(sTarget - sCur) < 0.0003) sCur = sTarget;
    mx += (tmx - mx) * (1 - Math.exp(-dt * 5));
    my += (tmy - my) * (1 - Math.exp(-dt * 5));
    update(false);
    requestAnimationFrame(loop);
  }

  if (finePointer && !reduce) {
    window.addEventListener('pointermove', function (e) {
      tmx = (e.clientX / window.innerWidth - 0.5) * 2;
      tmy = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  var rt;
  function onResize() {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var want = wantFly();
      if (want !== fly) setMode(want); else { measure(); update(true); }
    }, 100);
  }
  window.addEventListener('resize', onResize);

  if (reduce || !('requestAnimationFrame' in window)) {
    window.addEventListener('scroll', function () { update(true); }, { passive: true });
  } else {
    requestAnimationFrame(loop);
  }

  /* ---------- contact form ---------- */
  // The form also has a plain action="..." in the HTML, so it still posts to
  // Formspree even if this script fails. This code just keeps the visitor on the page.
  function setupForm() {
    var MAIL = 'ssmithunkumar@gmail.com';
    var FORM_URL = 'https://formspree.io/f/xzegrzgo';
    var form = doc.getElementById('contact-form');
    if (!form) return;
    var note = doc.getElementById('form-note');
    var fallback = doc.getElementById('form-fallback');
    var submitBtn = form.querySelector('button[type="submit"]');
    var busy = false;

    function say(text, kind) {
      note.textContent = text;
      note.className = 'form-note' + (kind ? ' ' + kind : '');
    }
    function showFallback(subject, body) {
      doc.getElementById('gmail-link').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + MAIL + '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      doc.getElementById('mailto-link').href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      fallback.hidden = false;
      measure();
    }
    function field(n) { return form.querySelector('[name="' + n + '"]'); }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      try {
        var nameEl = field('name'), emailEl = field('email'), msgEl = field('message');
        var ok = true;
        [nameEl, emailEl, msgEl].forEach(function (f) {
          var v = f.value.trim();
          var bad = !v || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v));
          f.classList.toggle('bad', bad);
          f.setAttribute('aria-invalid', String(bad));
          if (bad) ok = false;
        });
        if (!ok) { say('Please fill in your name, a valid email and a message.', 'err'); return; }

        var visitor = nameEl.value.trim();
        var subject = 'Portfolio enquiry from ' + visitor;
        var body = msgEl.value.trim() + '\n\n' + visitor + '\n' + emailEl.value.trim();

        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
        fallback.hidden = true;
        say('Sending your message...', '');

        var finish = function () { busy = false; submitBtn.disabled = false; submitBtn.textContent = 'Send message'; };
        var failed = function () {
          finish();
          say('I could not send that automatically. Use one of the options below and your message will be filled in for you.', 'err');
          showFallback(subject, body);
        };

        fetch(FORM_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ name: visitor, email: emailEl.value.trim(), message: msgEl.value.trim(), _subject: subject })
        }).then(function (res) {
          if (!res.ok) throw new Error('Formspree returned ' + res.status);
          finish();
          form.reset();
          say('Thank you, ' + visitor.split(' ')[0] + '. Your message has been sent and I will reply soon.', 'ok');
          measure();
        }).catch(function (err) {
          console.error('[contact form]', err);
          failed();
        });
      } catch (err) {
        console.error('[contact form]', err);
        busy = false;
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Send message'; }
        say('Something went wrong. Please email me at ' + MAIL + '.', 'err');
        try { showFallback('Portfolio enquiry', ''); } catch (e2) {}
      }
    });
  }

  /* ---------- tilt on project tiles ---------- */
  try {
  if (finePointer && !reduce) {
    doc.querySelectorAll('.tile').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 9).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - (e.clientY - r.top) / r.height) * 9).toFixed(2) + 'deg');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--rx', '0deg');
      });
    });
  }

  } catch (err) { console.error(err); }

  /* ---------- accordion: re-fit when it opens or closes ---------- */
  doc.querySelectorAll('.accordion details').forEach(function (d) {
    d.addEventListener('toggle', function () { measure(); });
  });

  /* ---------- start ---------- */
  function start() {
    setMode(wantFly());
    // jump to a section when the page is opened with a hash
    var id = location.hash.slice(1);
    var idx = panels.findIndex(function (p) { return p.id === id; });
    if (idx > 0) {
      window.scrollTo(0, fly ? (idx / (N - 1)) * maxScroll() : panels[idx].offsetTop);
      update(true);
    }
  }
  start();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); update(true); });
  window.addEventListener('load', function () { measure(); update(true); });
})();
