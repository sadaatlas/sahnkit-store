/* motion.js — طبقة الحركة لمتجر صحن كيت
   بلا اعتماديات. إن حُذف هذا الملف، يعمل المتجر كما هو تماما. */
(function () {
  'use strict';

  var doc = document;
  var reduce = false;
  try {
    reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {}
  var conn = navigator.connection || navigator.mozConnection || {};
  var lean = !!conn.saveData;

  function on(el, ev, fn, opts) {
    if (el) { el.addEventListener(ev, fn, opts || false); }
  }

  /* ---------- 1) الترويسة الزجاجية ---------- */
  var header = doc.querySelector('.top');
  if (header) {
    var stuck = false;
    var ticking = false;
    var check = function () {
      var now = (window.pageYOffset || doc.documentElement.scrollTop) > 6;
      if (now !== stuck) {
        stuck = now;
        header.classList.toggle('is-stuck', now);
      }
      ticking = false;
    };
    on(window, 'scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(check); }
    }, { passive: true });
    check();
  }

  /* ---------- 2) الظهور عند التمرير ---------- */
  var revealQueue = [];

  function prepare(el, delay) {
    if (!el || el.hasAttribute('data-reveal')) { return; }
    el.setAttribute('data-reveal', '');
    if (delay) { el.style.transitionDelay = delay + 'ms'; }
    revealQueue.push(el);
  }

  function show(el) {
    el.classList.remove('m-out');
    el.classList.add('m-in');
  }

  /* كلمات العنوان: تقسيم بالكلمات لا بالحروف */
  function splitWords(el) {
    if (!el || el.children.length) { return null; }
    var words = (el.textContent || '').trim().split(/\s+/);
    if (words.length < 2) { return null; }
    el.textContent = '';
    var frag = doc.createDocumentFragment();
    var spans = [];
    for (var i = 0; i < words.length; i++) {
      var s = doc.createElement('span');
      s.className = 'm-word';
      s.textContent = words[i];
      s.style.transitionDelay = (i * 70) + 'ms';
      spans.push(s);
      frag.appendChild(s);
      if (i < words.length - 1) { frag.appendChild(doc.createTextNode(' ')); }
    }
    el.appendChild(frag);
    return spans;
  }

  if (!reduce) {
    var early = (window.performance && performance.now) ? performance.now() < 500 : false;

    var h1 = doc.querySelector('main h1');
    var wordSpans = early ? splitWords(h1) : null;
    if (wordSpans) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          for (var i = 0; i < wordSpans.length; i++) { wordSpans[i].classList.add('m-in'); }
        });
      });
    }

    var headParas = doc.querySelectorAll('.head .fact, .head .intro, .head .crumbs');
    for (var p = 0; p < headParas.length; p++) { prepare(headParas[p], 60 + p * 60); }

    var blocks = doc.querySelectorAll('.mark, .preview, .callout, .rows');
    for (var b = 0; b < blocks.length; b++) { prepare(blocks[b], 0); }

    var heads = doc.querySelectorAll('main section > h2, main section > .label');
    for (var h = 0; h < heads.length; h++) { prepare(heads[h], 0); }

    var cards = doc.querySelectorAll('.grid > .card');
    for (var c = 0; c < cards.length; c++) {
      prepare(cards[c], (c % 3) * 60);
    }

    if (revealQueue.length && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var e = 0; e < entries.length; e++) {
          var entry = entries[e];
          if (!entry.isIntersecting) { continue; }
          io.unobserve(entry.target);
          show(entry.target);
        }
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

      for (var q = 0; q < revealQueue.length; q++) {
        var el = revealQueue[q];
        var box = el.getBoundingClientRect();
        var inView = box.top < (window.innerHeight || 800) && box.bottom > 0;
        if (inView) {
          show(el);
        } else {
          el.classList.add('m-out');
          io.observe(el);
        }
      }
    }

    /* لمعة واحدة على زر الحزمة الكاملة حين يظهر */
    var heroBtn = doc.querySelector('.btn[data-sheen]');
    if (heroBtn && 'IntersectionObserver' in window) {
      var bo = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (!entries[i].isIntersecting) { continue; }
          bo.disconnect();
          heroBtn.classList.add('m-sheen');
          setTimeout(function () { heroBtn.classList.remove('m-sheen'); }, 1200);
        }
      }, { threshold: 0.6 });
      bo.observe(heroBtn);
    }
  }

  /* ---------- 3) بقعة الضوء على البطاقات ---------- */
  if (!reduce && !lean) {
    var fine = false;
    try {
      fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    } catch (e) {}
    if (fine) {
      var pending = 0;
      var lastEvent = null;
      on(doc, 'pointermove', function (e) {
        var t = e.target;
        var card = t && t.closest ? t.closest('.card') : null;
        if (!card) { return; }
        lastEvent = e;
        if (pending) { return; }
        pending = requestAnimationFrame(function () {
          pending = 0;
          var ev = lastEvent;
          if (!ev) { return; }
          var r = card.getBoundingClientRect();
          card.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
          card.style.setProperty('--my', (ev.clientY - r.top) + 'px');
        });
      }, { passive: true });
    }
  }

  /* ---------- 4) عدّاد الأرقام (NumberFlow) ---------- */
  var pendingOdos = [];
  function odometer(el) {
    var raw = (el.getAttribute('data-odo') || el.textContent || '').trim();
    if (!/\d/.test(raw)) { return; }
    /* قياس عرض الرقم في الخط نفسه كي لا يُقصّ ولا يتباعد */
    var probe = doc.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;' +
                          'white-space:pre;font:inherit;letter-spacing:inherit;';
    probe.textContent = '0000000000';
    el.appendChild(probe);
    var dw = probe.getBoundingClientRect().width / 10;
    el.removeChild(probe);

    var wrap = doc.createElement('span');
    wrap.className = 'odo';
    if (dw > 2 && dw < 80) { wrap.style.setProperty('--dw', dw.toFixed(2) + 'px'); }
    wrap.setAttribute('aria-hidden', 'true');
    var strips = [];
    for (var i = 0; i < raw.length; i++) {
      var ch = raw.charAt(i);
      if (ch >= '0' && ch <= '9') {
        var cell = doc.createElement('span');
        cell.className = 'odo-d';
        var strip = doc.createElement('span');
        strip.className = 'odo-strip';
        for (var k = 0; k <= 9; k++) {
          var row = doc.createElement('span');
          row.textContent = String(k);
          strip.appendChild(row);
        }
        cell.appendChild(strip);
        wrap.appendChild(cell);
        strips.push({ strip: strip, n: parseInt(ch, 10), pos: strips.length });
      } else {
        var sep = doc.createElement('span');
        sep.className = 'odo-s';
        sep.textContent = ch;
        wrap.appendChild(sep);
      }
    }
    var sr = doc.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = raw;

    el.textContent = '';
    el.appendChild(sr);
    el.appendChild(wrap);

    var roll = function () {
      for (var s = 0; s < strips.length; s++) {
        var item = strips[s];
        item.strip.style.transitionDelay = ((strips.length - 1 - item.pos) * 70) + 'ms';
        item.strip.style.transform = 'translate3d(0, -' + item.n + 'em, 0)';
      }
    };

    if (reduce || !('IntersectionObserver' in window)) { roll(); return; }

    var done = false;
    var run = function () {
      if (done) { return; }
      done = true;
      roll();
    };
    pendingOdos.push(run);

    var o = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) { continue; }
        o.disconnect();
        run();
      }
    }, { threshold: 0.5 });
    o.observe(el);
  }

  var odos = doc.querySelectorAll('[data-odo]');
  for (var z = 0; z < odos.length; z++) { odometer(odos[z]); }

  /* شبكة أمان: لا يبقى رقم على صفر إن لم يصل المراقب */
  if (pendingOdos.length) {
    setTimeout(function () {
      for (var i = 0; i < pendingOdos.length; i++) { pendingOdos[i](); }
    }, 2200);
  }

  /* ---------- 5) الأكورديون ---------- */
  var faqs = doc.querySelectorAll('details.faq');
  for (var f = 0; f < faqs.length; f++) {
    (function (d) {
      var body = d.querySelector('.faq-a');
      var sum = d.querySelector('summary');
      if (!body || !sum) { return; }

      /* بلا حركة: نترك الفتح والإغلاق لعنصر details نفسه */
      if (reduce) {
        body.style.height = 'auto';
        return;
      }

      body.style.height = d.open ? 'auto' : '0px';

      var settle = function (h) {
        body.style.height = h;
      };

      sum.addEventListener('click', function (ev) {
        ev.preventDefault();
        var start = body.getBoundingClientRect().height;
        if (d.open) {
          body.style.height = start + 'px';
          requestAnimationFrame(function () {
            requestAnimationFrame(function () { settle('0px'); });
          });
          body.addEventListener('transitionend', function done(e) {
            if (e.propertyName !== 'height') { return; }
            body.removeEventListener('transitionend', done);
            d.open = false;
            body.style.height = '0px';
          });
        } else {
          d.open = true;
          body.style.height = '0px';
          requestAnimationFrame(function () {
            requestAnimationFrame(function () { settle(body.scrollHeight + 'px'); });
          });
          body.addEventListener('transitionend', function done2(e) {
            if (e.propertyName !== 'height') { return; }
            body.removeEventListener('transitionend', done2);
            body.style.height = 'auto';
          });
        }
      });
    })(faqs[f]);
  }
})();
