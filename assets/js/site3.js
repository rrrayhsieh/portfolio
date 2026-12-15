/* Ray Hsieh portfolio, third design (site3, copied from site2.js 2026-12-10): language, player, work filter, contact form,
   plus the language toggle in the bar, the home page's silent preview clips and its section rail (from mockup D).
   Was: second design (site2): language, menu, player, work filter, format frames, contact form.
   Ported from site/assets/js/site.js; the process steps, the opening clip and the looping clips are gone, the format frames are new. */
(function () {
  'use strict';

  var d = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var works = window.WORKS || {};
  var MAIL = 'rrrayhsieh@gmail.com';
  var PAGES = /^(index|about|work|contact|case-[a-z-]+)\.html(?=$|[?#])/; // the four pages and the case studies

  function lang() { return d.getAttribute('data-lang') === 'en' ? 'en' : 'zh'; }
  function pick(pair) { return pair ? pair[lang() === 'en' ? 1 : 0] : ''; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- language: one switch for every page ---------- */
  var zhTitle = document.title;
  var descMeta = document.querySelector('meta[name="description"]');
  var zhDesc = descMeta ? descMeta.getAttribute('content') : '';

  function swap(attr, l) {
    var en = 'data-' + attr + '-en', zh = 'data-' + attr + '-zh';
    var real = attr === 'aria' ? 'aria-label' : attr;
    document.querySelectorAll('[' + en + ']').forEach(function (el) {
      if (!el.hasAttribute(zh)) el.setAttribute(zh, el.getAttribute(real) || '');
      el.setAttribute(real, el.getAttribute(l === 'en' ? en : zh));
    });
  }

  // links between the four pages carry the language, so it holds even where storage is blocked
  function carry(l) {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var base = a.getAttribute('data-page-href');
      if (base === null) {
        base = a.getAttribute('href');
        if (!PAGES.test(base)) return;
        a.setAttribute('data-page-href', base);
      }
      if (l !== 'en') { a.setAttribute('href', base); return; }
      var hash = base.indexOf('#') >= 0 ? base.slice(base.indexOf('#')) : '';
      var path = hash ? base.slice(0, base.indexOf('#')) : base;
      a.setAttribute('href', path + (path.indexOf('?') >= 0 ? '&' : '?') + 'lang=en' + hash);
    });
  }

  function setLang(l, remember) {
    d.setAttribute('data-lang', l);
    d.lang = l === 'en' ? 'en' : 'zh-Hant';
    document.title = l === 'en' ? (d.getAttribute('data-title-en') || zhTitle) : zhTitle;
    if (descMeta) descMeta.setAttribute('content', l === 'en' ? (d.getAttribute('data-desc-en') || zhDesc) : zhDesc);
    swap('alt', l);
    swap('aria', l);
    swap('href', l);
    swap('placeholder', l);
    carry(l);
    document.querySelectorAll('[data-set-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === l));
    });
    if (!remember) return;
    try { localStorage.setItem('lang', l); } catch (e) {}
    try {
      var u = new URL(location.href);
      if (l === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang');
      history.replaceState(null, '', u);
    } catch (e) {}
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-set-lang]');
    if (b) setLang(b.getAttribute('data-set-lang'), true);
  });

  /* ---------- the menu on a phone ---------- */
  var menuBtn = document.querySelector('[data-menu]');
  var header = document.querySelector('.nav');
  // while the menu is open the page behind it can't be reached by Tab or a screen reader (impeccable F1, 2026-12-09)
  function behind(on) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === header || el.tagName === 'SCRIPT' || el.tagName === 'DIALOG') return;
      if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function closeMenu() {
    if (!d.classList.contains('menu-open')) return;
    d.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    behind(false);
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = !d.classList.contains('menu-open');
      d.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      behind(open);
    });
    // widened past the phone layout with the menu open: the menu is gone, so the page comes back
    var wide = window.matchMedia('(min-width: 760px)');
    var onWide = function () { if (wide.matches) closeMenu(); };
    if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && d.classList.contains('menu-open')) { closeMenu(); menuBtn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.nav')) closeMenu();
    });
  }

  /* ---------- the player: a picture or a button opens its work ---------- */
  var dlg = document.getElementById('player');
  var stage = dlg && dlg.querySelector('[data-stage]');
  var titleEl = dlg && dlg.querySelector('[data-title]');
  var subEl = dlg && dlg.querySelector('[data-sub]');
  var outEl = dlg && dlg.querySelector('[data-out]');
  var lastFocus = null;
  var clearTimer = null; // the stage is emptied only after the closing fade (150ms in site.css)

  function outLabel(w) {
    if (w.k === 'yt') return lang() === 'en' ? 'Watch on YouTube' : '在 YouTube 看完整版';
    if (w.p && w.p[1] === 'Course page') return lang() === 'en' ? 'Open the course page' : '看課程頁';
    return lang() === 'en' ? 'Open on ' + w.p[1] : '在 ' + w.p[0] + ' 上看';
  }

  function openWork(a) {
    var slug = a.getAttribute('data-work');
    var n = a.getAttribute('data-n') || '0';
    var w = works[slug];
    if (!w || !dlg || typeof dlg.showModal !== 'function') return false;
    lastFocus = document.activeElement;
    clearTimeout(clearTimer); // reopened during the closing fade: keep what we are about to show
    stage.innerHTML = '';
    dlg.setAttribute('data-f', w.f);
    dlg.setAttribute('data-k', w.k);
    var s = parseInt(a.getAttribute('data-start') || '0', 10) || 0;

    if (w.k === 'yt') {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(w.id) +
        '?autoplay=1&rel=0&playsinline=1&enablejsapi=1' + (s ? '&start=' + s : ''); // enablejsapi: closing can pause it at once
      // YouTube's own embed permissions, plus compute-pressure, which its player asks for
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen; compute-pressure';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.title = pick(w.t);
      stage.appendChild(f);
      outEl.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(w.id) + (s ? '&t=' + s + 's' : '');
    } else if (w.k === 'local') {
      var v = document.createElement('video');
      v.src = 'assets/clips/' + slug + '-' + n + '.mp4';
      v.poster = 'assets/img/' + slug + '-' + n + '.webp';
      v.controls = true;
      v.playsInline = true;
      v.preload = 'auto';
      stage.appendChild(v);
      var p = v.play();
      if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
    } else {
      // the still opens the post itself, so the play button printed on it works
      var link = document.createElement('a');
      link.href = w.url;
      link.target = '_blank';
      link.rel = 'noopener';
      var img = document.createElement('img');
      img.src = 'assets/img/' + slug + '-0.webp';
      img.alt = pick(w.t);
      link.appendChild(img);
      stage.appendChild(link);
      outEl.href = w.url;
    }
    outEl.hidden = w.k === 'local';
    if (!outEl.hidden) outEl.textContent = outLabel(w);

    var en = lang() === 'en';
    var label = a.getAttribute(en ? 'data-label-en' : 'data-label-zh');
    var sub = [label ? pick(w.t) : '', pick(w.c), pick(w.r)];
    if (w.k === 'local') sub.push(w.note ? pick(w.note) : w.full ? (en ? 'Full film' : '完整影片') : (en ? '8-second excerpt' : '8 秒片段')); // note: a clip of another length
    titleEl.textContent = label || pick(w.t);
    // each part keeps to one line; the line breaks between parts
    subEl.innerHTML = sub.filter(Boolean).map(function (x) {
      return '<span class="nowrap">' + esc(x) + '</span>';
    }).join(en ? ' · ' : '｜');
    dlg.showModal();
    return true;
  }

  if (dlg) {
    dlg.addEventListener('close', function () {
      // the sound stops now; the picture stays while the player fades out, then goes
      stage.querySelectorAll('video').forEach(function (v) { v.pause(); });
      stage.querySelectorAll('iframe').forEach(function (f) {
        try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }), 'https://www.youtube-nocookie.com'); } catch (e) {}
      });
      clearTimeout(clearTimer);
      clearTimer = setTimeout(function () { if (!dlg.open) stage.innerHTML = ''; }, 200);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.querySelector('[data-close]').addEventListener('click', function () { dlg.close(); });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-work]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (openWork(a)) e.preventDefault();
  });

  /* ---------- work: three kinds, one list ---------- */
  var filterBtns = document.querySelectorAll('[data-filter]');
  var moreFold = document.querySelector('[data-more]'); // the folded rest of the work
  var NAMES = { all: ['全部', 'all'], brand: ['品牌影片', 'brand films'], course: ['線上課程', 'courses'], shorts: ['短影音', 'shorts'] };
  var filterStatus = document.querySelector('[data-filter-status]');
  var bar = document.querySelector('.list-bar');
  function applyFilter(f, byUser) {
    var shown = 0;
    filterBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === f)); });
    document.querySelectorAll('[data-cat]').forEach(function (el) {
      el.hidden = f !== 'all' && el.getAttribute('data-cat') !== f;
      if (!el.hidden) shown++;
    });
    // one kind alone is a short list, so show all of that kind, folded or not
    if (moreFold && f !== 'all') moreFold.open = true;
    if (!byUser) return;
    // the choice lives in the address, so Back from a film returns to the same list (and the link can be shared)
    try { history.replaceState(null, '', location.pathname + location.search + (f === 'all' ? '' : '#' + f)); } catch (e) {}
    if (filterStatus) filterStatus.textContent = lang() === 'en' ? 'Showing ' + shown + ' ' + NAMES[f][1] : '顯示 ' + shown + ' 件' + (f === 'all' ? '' : '：' + NAMES[f][0]);
    // chosen from the bar while it holds under the nav: bring the top of the new list up under it
    if (bar && bar.classList.contains('stuck') && getComputedStyle(bar).position === 'sticky') {
      var top = bar.parentElement.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(bar).top || 0);
      window.scrollTo({ top: top, behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  }
  if (filterBtns.length) {
    filterBtns.forEach(function (b) { b.addEventListener('click', function () { applyFilter(b.getAttribute('data-filter'), true); }); });
    var fromHash = function () {
      var h = location.hash.slice(1);
      if (h === 'brand' || h === 'course' || h === 'shorts') applyFilter(h, false);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
  }
  // the bar draws a line under itself only while it holds still
  if (bar && 'IntersectionObserver' in window) {
    var mark = document.createElement('div');
    mark.setAttribute('aria-hidden', 'true');
    bar.parentElement.insertBefore(mark, bar);
    new IntersectionObserver(function (es) {
      var navH = parseFloat(getComputedStyle(bar).top) || 0;
      bar.classList.toggle('stuck', !es[0].isIntersecting && es[0].boundingClientRect.top < navH + 1);
    }, { rootMargin: '-' + Math.round(parseFloat(getComputedStyle(bar).top) || 0) + 'px 0px 0px 0px' }).observe(mark);
  }

  /* ---------- home: one film, five formats; a format button sets the frame over the still ---------- */
  document.querySelectorAll('[data-frames]').forEach(function (fig) {
    var win = fig.querySelector('[data-window]');
    var name = fig.querySelector('[data-window-name]');
    var btns = fig.querySelectorAll('[data-ratio]');
    if (!win) return;
    function set(b) {
      btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      win.style.width = b.getAttribute('data-w') + '%';
      win.style.height = b.getAttribute('data-h') + '%';
      if (name) name.innerHTML = b.querySelector('[data-name]').innerHTML;
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b); }); });
  });

  /* ---------- contact: the form fills a Google Form; until one is set it copies the message (no mail app, 2026-12-15) ---------- */
  var form = document.querySelector('[data-contact]');
  if (form) {
    var cfg = window.FORM_CONFIG && window.FORM_CONFIG.action ? window.FORM_CONFIG : null;
    form.setAttribute('data-mode', cfg ? 'google' : 'mail');
    var errEl = form.querySelector('[data-error]');
    var sentEl = form.querySelector('[data-sent]');
    var statusEl = form.querySelector('[data-status]'); // read out by screen readers: sending, or copied
    var say = function (t) {
      if (!statusEl) return;
      statusEl.textContent = '';
      setTimeout(function () { statusEl.textContent = t; }, 50); // emptied first, so the same words are read again on a second try
    };

    // a tag on the home page arrives as ?type=brand and is already ticked
    try {
      var t = new URLSearchParams(location.search).get('type');
      if (t) form.querySelectorAll('input[data-key="' + t.replace(/[^a-z]/g, '') + '"]').forEach(function (c) { c.checked = true; });
    } catch (e) {}

    var values = function () {
      var v = function (n) { var el = form.elements[n]; return el ? el.value.trim() : ''; };
      var checked = function (n) {
        return Array.prototype.filter.call(form.querySelectorAll('input[name="' + n + '"]'), function (c) { return c.checked; })
          .map(function (c) { return c.value; });
      };
      return { name: v('name'), email: v('email'), org: v('org'), type: checked('type'), need: v('need'),
        budget: checked('budget')[0] || '', when: checked('when')[0] || '' };
    };

    // each required field's own message, under it, linked by aria-describedby (impeccable F3, 2026-12-09)
    var FIELD = {
      name: { zh: '請填你的稱呼。', en: 'Please add your name.' },
      email: { zh: '請填 Email。', en: 'Please add your email.' },
      emailBad: { zh: '請填完整的 Email，例如 you@company.com。', en: 'Please enter a full email, like you@company.com.' },
      need: { zh: '請寫一下想做什麼。', en: 'Please say what you have in mind.' }
    };
    var fieldMsg = function (el, show) {
      var box = document.getElementById(el.id + '-err');
      if (!box) return;
      if (!show) {
        box.hidden = true;
        box.textContent = '';
        el.removeAttribute('aria-describedby');
        return;
      }
      var key = el.name === 'email' && el.value.trim() ? 'emailBad' : el.name;
      box.textContent = FIELD[key][lang()];
      box.hidden = false;
      el.setAttribute('aria-describedby', box.id);
    };
    var problem = function () {
      var bad = null;
      ['name', 'email', 'need'].forEach(function (n) {
        var el = form.elements[n];
        var ok = el.checkValidity();
        el.setAttribute('aria-invalid', String(!ok));
        fieldMsg(el, !ok);
        if (!ok && !bad) bad = el;
      });
      return bad;
    };

    var MSG = {
      zh: '請填好稱呼、Email 和想做什麼。', en: 'Please add your name, your email and what you have in mind.',
      failed: { zh: '沒有送出成功，請改用 Email 聯絡我。', en: 'That didn’t go through. Please email me instead.' },
      sending: { zh: '正在送出', en: 'Sending' },
      copied: { zh: '已複製你填的內容。貼到信裡，寄到 ' + MAIL + '。', en: 'Copied your message. Paste it into an email to ' + MAIL },
      nocopy: { zh: '沒辦法自動複製，請直接寫信到 ' + MAIL + '。', en: 'Could not copy. Please write to ' + MAIL }
    };

    // no Google Form yet: copy the whole message, addressed, so it can be pasted into any email. Nothing opens a mail app:
    // the user wants no jump away from the site (2026-12-15; it used to open the visitor's email app with the message filled in).
    var asCopy = function (x) {
      var en = lang() === 'en';
      // the choices as the visitor read them (the values stay Chinese for the Google Form)
      var shown = function (name) {
        return Array.prototype.map.call(form.querySelectorAll('input[name="' + name + '"]:checked'), function (i) {
          var t = i.parentNode.querySelector('[data-l="' + lang() + '"]');
          return t ? t.textContent : i.value;
        }).join(en ? ', ' : '、') || '-';
      };
      var lines = [
        (en ? 'To: ' : '寄給：') + MAIL,
        en ? 'Subject: Project enquiry from ' + x.name : '主旨：專案詢問（' + x.name + '）',
        '',
        (en ? 'Name: ' : '稱呼：') + x.name,
        (en ? 'Email: ' : 'Email：') + x.email,
        (en ? 'Company: ' : '公司或品牌：') + (x.org || '-'),
        (en ? 'Project type: ' : '專案類型：') + shown('type'),
        (en ? 'Budget: ' : '預算範圍：') + shown('budget'),
        (en ? 'Timeline: ' : '希望完成時間：') + shown('when'),
        '',
        x.need
      ];
      copyText(lines.join('\n')).then(function () {
        form.classList.add('is-copied');
        say(MSG.copied[lang()]);
      }, function () {
        errEl.textContent = MSG.nocopy[lang()];
        errEl.hidden = false;
      });
    };

    var toGoogle = function (x) {
      // Google Forms takes a plain form post; the answer cannot be read back, so the frame's load counts as sent
      var frame = document.createElement('iframe');
      frame.name = 'gform-' + Date.now();
      frame.hidden = true;
      document.body.appendChild(frame);
      var post = document.createElement('form');
      post.method = 'POST';
      post.action = cfg.action;
      post.target = frame.name;
      post.hidden = true;
      var add = function (key, val) {
        if (!key) return;
        var i = document.createElement('input');
        i.type = 'hidden';
        i.name = key;
        i.value = val;
        post.appendChild(i);
      };
      var F = cfg.fields || {};
      add(F.name, x.name); add(F.email, x.email); add(F.org, x.org); add(F.need, x.need);
      add(F.budget, x.budget); add(F.when, x.when);
      add(F.lang, lang() === 'en' ? 'English' : '中文'); // which language to answer in (the choices are sent in Chinese either way)
      x.type.forEach(function (t) { add(F.type, t); });
      document.body.appendChild(post);
      var done = false;
      frame.addEventListener('load', function () {
        if (done) return;
        done = true;
        form.querySelectorAll('.field, .send').forEach(function (el) { el.hidden = true; });
        sentEl.hidden = false;
        if (statusEl) statusEl.textContent = '';
        sentEl.focus(); // the thank-you is read from here
      });
      setTimeout(function () {
        if (done) return;
        errEl.textContent = MSG.failed[lang()];
        errEl.hidden = false;
      }, 12000);
      say(MSG.sending[lang()]);
      post.submit();
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = problem();
      if (bad) {
        errEl.textContent = MSG[lang()];
        errEl.hidden = false;
        bad.focus();
        return;
      }
      errEl.hidden = true;
      var x = values();
      if (cfg) toGoogle(x); else asCopy(x);
    });
    // a common project below the form ticks its type and brings the form back into view
    document.querySelectorAll('[data-pick]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var key = a.getAttribute('data-pick');
        form.querySelectorAll('input[data-key="' + key + '"]').forEach(function (c) { c.checked = true; });
        form.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
        var need = form.elements.need;
        if (need) setTimeout(function () { need.focus({ preventScroll: true }); }, reduce.matches ? 0 : 450);
      });
    });

    form.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid') === 'true' && e.target.checkValidity()) {
        e.target.setAttribute('aria-invalid', 'false');
        fieldMsg(e.target, false);
      }
    });
  }

  /* ---------- the close's mail button: copy the address, no mail app (2026-12-09) ---------- */
  function copyText(text) {
    function fallback() {
      return new Promise(function (ok, no) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        var done = false;
        try { done = document.execCommand('copy'); } catch (e) {}
        ta.remove();
        if (done) ok(); else no();
      });
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(fallback);
    return fallback();
  }
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    var timer = 0;
    var box = b.closest('section, footer') || document;
    var status = box.querySelector('[data-copy-status]');
    var shown = box.querySelector('.close-mail');
    function say(zh, en) { if (status) status.textContent = lang() === 'en' ? en : zh; }
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy');
      copyText(text).then(function () {
        if (!b.hasAttribute('data-copied')) b.style.minWidth = b.offsetWidth + 'px'; // hold the width: the buttons beside it stay put
        b.setAttribute('data-copied', '');
        say('已複製 Email：' + text, 'Email copied: ' + text);
        clearTimeout(timer);
        timer = setTimeout(function () {
          b.removeAttribute('data-copied');
          b.style.minWidth = '';
          if (status) status.textContent = '';
        }, 2000);
      }, function () {
        // no clipboard: select the address on the page so it can be copied by hand
        if (shown) {
          var r = document.createRange();
          r.selectNodeContents(shown);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(r);
        }
        say('沒辦法自動複製，請手動複製：' + b.getAttribute('data-copy'), 'Could not copy. The address: ' + b.getAttribute('data-copy'));
      }).then(function () { if (document.activeElement !== b) b.focus({ preventScroll: true }); });
    });
  });

    /* ---------- site3: the bar holds one language button that names the other language ---------- */
  document.querySelectorAll('[data-lang-toggle]').forEach(function (b) {
    b.addEventListener('click', function () { setLang(lang() === 'en' ? 'zh' : 'en', true); });
  });

  setLang(lang(), false);
})();

/* ---------- home: silent preview clips (mockup D, from the suggestions the user passed on, 2026-12-10) ----------
   Mouse: a clip plays while the pointer is on it, and loops. Touch: a clip plays once its row reaches the middle of the
   screen and stops after five seconds (WCAG 2.2.2: anything that starts by itself and moves for longer needs a pause
   button), then waits on that frame. Nothing plays with reduced motion or Save-Data; the poster frame stays. */
(function () {
  'use strict';
  var vids = Array.prototype.slice.call(document.querySelectorAll('video.pv'));
  if (!vids.length || !('IntersectionObserver' in window)) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData);
  if (still) return;
  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    vids.forEach(function (v) {
      var box = v.closest('a') || v;
      box.addEventListener('pointerenter', function () { play(v); });
      box.addEventListener('pointerleave', function () { v.pause(); });
    });
    return;
  }
  var LIMIT = 4.9;
  vids.forEach(function (v) {
    v.loop = false;
    v.addEventListener('timeupdate', function () { if (v.currentTime >= LIMIT) { v.pause(); v.dataset.done = '1'; } });
  });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { if (!v.dataset.done) play(v); } else { v.pause(); }
    });
  }, { rootMargin: '-35% 0px -35% 0px' });
  vids.forEach(function (v) { io.observe(v); });
})();

/* ---------- home, case 02: five course trailers in one frame (使用者 2026-12-11) ----------
   The frame plays the latte trailer to start with. The pointer on a thumbnail (or a tap, or Enter) puts that trailer in
   the frame and plays it; it stays there when the pointer leaves. It loops while the frame is on screen, with a pause
   button (WCAG 2.2.2); once paused it stays paused until a trailer is chosen. With reduced motion or Save-Data nothing
   plays: the pictures still swap. The frame opens the whole trailer in the player (the shared click handler above). */
(function () {
  'use strict';
  var box = document.querySelector('[data-trailers]');
  if (!box) return;
  var big = box.querySelector('.tr-big');
  var pauseBtn = box.querySelector('.tr-pause');
  var btns = Array.prototype.slice.call(box.querySelectorAll('.tr-t'));
  var caps = Array.prototype.slice.call(box.querySelectorAll('.tr-cap'));
  var vids = {};
  Array.prototype.forEach.call(box.querySelectorAll('video[data-tr]'), function (v) { vids[v.getAttribute('data-tr')] = v; });
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData);
  var hover = window.matchMedia('(hover: hover) and (pointer: fine)');
  var cur = (btns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0] || btns[0]).getAttribute('data-tr');
  var onScreen = false, held = false, warmed = false;

  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  // pause() on a clip that has not loaded yet starts loading it (HTML spec): only pause what plays
  function stop(v) { if (!v.paused) v.pause(); }
  function showState() {
    if (pauseBtn) pauseBtn.classList.toggle('is-paused', vids[cur].paused);
  }
  function sync() {
    Object.keys(vids).forEach(function (k) { if (k !== cur) stop(vids[k]); });
    if (still) return;
    if (onScreen && !held) play(vids[cur]); else stop(vids[cur]);
  }
  // the other four start loading once someone reaches for the thumbnails, so the swap is quick
  function warm() {
    if (warmed || still) return;
    warmed = true;
    Object.keys(vids).forEach(function (k) { vids[k].preload = 'auto'; });
  }
  function choose(k) {
    if (!vids[k]) return;
    held = false; // choosing a trailer is asking to see it
    if (k === cur) { sync(); return; }
    cur = k;
    Object.keys(vids).forEach(function (x) { vids[x].classList.toggle('on', x === k); });
    caps.forEach(function (c) { c.hidden = c.getAttribute('data-tr') !== k; });
    var chosen;
    btns.forEach(function (b) {
      var on = b.getAttribute('data-tr') === k;
      b.setAttribute('aria-pressed', String(on));
      if (on) chosen = b;
    });
    var href = chosen.getAttribute('data-href');
    big.setAttribute('href', href);
    big.setAttribute('data-work', chosen.getAttribute('data-work'));
    big.setAttribute('data-n', chosen.getAttribute('data-n'));
    if (/^https?:/.test(href)) { big.target = '_blank'; big.rel = 'noopener'; } else { big.removeAttribute('target'); big.removeAttribute('rel'); }
    big.setAttribute('aria-labelledby', 'tr-play tr-' + k + '-t');
    if (vids[k].readyState) { try { vids[k].currentTime = 0; } catch (e) {} }
    sync();
    showState();
  }

  btns.forEach(function (b) {
    var k = b.getAttribute('data-tr');
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && hover.matches) { warm(); choose(k); } });
    b.addEventListener('click', function () { warm(); choose(k); });
  });
  box.querySelector('.tr-list').addEventListener('focusin', warm);

  Object.keys(vids).forEach(function (k) {
    vids[k].addEventListener('play', function () { if (k === cur) showState(); });
    vids[k].addEventListener('pause', function () { if (k === cur) showState(); });
  });

  if (still || !('IntersectionObserver' in window)) return;
  pauseBtn.hidden = false;
  pauseBtn.addEventListener('click', function () {
    held = !vids[cur].paused;
    sync();
    showState();
  });
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { onScreen = e.isIntersecting && e.intersectionRatio >= 0.5; });
    sync();
    showState();
  }, { threshold: 0.5 }).observe(big);
})();

/* ---------- home: the rail at the right (1280px and wider) marks the part in the middle of the screen ---------- */
(function () {
  'use strict';
  var links = Array.prototype.slice.call(document.querySelectorAll('.rail a'));
  if (!links.length || !('IntersectionObserver' in window)) return;
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) { a.removeAttribute('aria-current'); });
      var a = byId[e.target.id];
      if (a) a.setAttribute('aria-current', 'true');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
})();
