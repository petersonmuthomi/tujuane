/* Simple page transition: a soft black fade between pages, plus the mobile menu.
   Add <script src="tv-transition.js"></script> inside <head> on every page.
   (The file keeps its old name so your HTML links still work.) */
(function () {
  'use strict';

  var OUT = 250;   // ms: page fades to black before the next one loads
  var IN = 350;    // ms: new page fades in from black
  var KEY = 'page-fade';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  var overlay = null;
  var busy = false;

  /* Arriving from another page of the site? Keep it black until we fade in, so nothing flashes. */
  var arriving = null;
  try {
    arriving = sessionStorage.getItem(KEY);
    if (arriving !== null) sessionStorage.removeItem(KEY);
  } catch (e) {}
  if (arriving !== null && !reduce) root.classList.add('fade-arriving');

  function makeOverlay(startOpacity) {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = document.createElement('div');
    overlay.id = 'fade-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.transition = 'none';
    overlay.style.opacity = String(startOpacity);
    document.body.appendChild(overlay);
    void overlay.offsetWidth; // apply the starting opacity before animating
    return overlay;
  }

  function removeOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    root.classList.remove('fade-arriving');
    busy = false;
  }

  function fadeIn() {          // black -> page
    var o = makeOverlay(1);
    root.classList.remove('fade-arriving');
    o.style.transition = 'opacity ' + IN + 'ms ease';
    o.style.opacity = '0';
    setTimeout(removeOverlay, IN + 80);
  }

  function leave(url) {        // page -> black -> next page
    if (busy) return;
    busy = true;
    var o = makeOverlay(0);
    o.style.transition = 'opacity ' + OUT + 'ms ease';
    o.style.opacity = '1';
    setTimeout(function () {
      try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
      window.location.href = url.href;
    }, OUT);
    setTimeout(removeOverlay, 5000); // if the browser stays on this page, recover
  }

  /* In-page demo use: fade out, run the callback, fade back in. */
  function swap(cb) {
    if (busy || reduce) { if (cb) cb(); return; }
    busy = true;
    var o = makeOverlay(0);
    o.style.transition = 'opacity ' + OUT + 'ms ease';
    o.style.opacity = '1';
    setTimeout(function () {
      if (cb) cb();
      fadeIn();
    }, OUT);
  }

  document.addEventListener('click', function (e) {
    if (reduce || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download')) return;
    var url;
    try { url = new URL(a.href, window.location.href); } catch (err) { return; }
    if (url.protocol !== window.location.protocol || url.host !== window.location.host) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page / hash link
    e.preventDefault();
    leave(url);
  });

  // Back/forward cache: never leave a page stuck under black.
  window.addEventListener('pageshow', function (e) { if (e.persisted) removeOverlay(); });

  /* Mobile menu: the red hamburger stays in the top bar; the menu box pops out
     of the bottom-right corner of the screen and goes back into it.
     Styles live in responsive.css. */
  function initNav() {
    var src = document.getElementById('navLinks');
    if (!src) return;
    var anchors = src.querySelectorAll('a');
    if (!anchors.length) return;

    var here = window.location.pathname.split('/').pop() || 'index.html';

    var scrim = document.createElement('div');
    scrim.id = 'mm-scrim';

    var box = document.createElement('div');
    box.id = 'mm-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Menu');

    var label = document.createElement('p');
    label.className = 'mm-label';
    label.textContent = 'Menu';

    var ul = document.createElement('ul');
    Array.prototype.forEach.call(anchors, function (a, i) {
      var href = a.getAttribute('href') || '#';
      var li = document.createElement('li');
      var link = document.createElement('a');
      link.href = href;
      link.textContent = a.textContent.trim();
      link.style.setProperty('--i', i);
      if (href.charAt(0) !== '#' && href.split('#')[0] === here) link.setAttribute('aria-current', 'page');
      li.appendChild(link);
      ul.appendChild(li);
    });
    box.appendChild(label);
    box.appendChild(ul);

    // "Get Started" goes in the box as the last item (copy of the navbar button)
    var navCta = document.querySelector('#navbar > .shiny-cta');
    if (navCta) {
      var wrap = document.createElement('div');
      wrap.className = 'mm-cta';
      wrap.style.setProperty('--i', anchors.length);
      var copy = navCta.cloneNode(true);
      copy.removeAttribute('id');
      wrap.appendChild(copy);
      box.appendChild(wrap);
    }

    // Trigger: the hamburger already in the navbar. If a page has none, add a floating one.
    var btn = document.getElementById('hamburger');
    var floating = false;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'mm-fab';
      floating = true;
      root.classList.add('mm-fab-mode');
    } else {
      btn.setAttribute('role', 'button');
      btn.tabIndex = 0;
    }
    btn.setAttribute('aria-label', 'Open menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'mm-box');

    // top edge of the box lines up with the top of the hero box
    function place() {
      var nav = document.getElementById('navbar');
      var hero = document.getElementById('hero-section');
      var floor = nav ? nav.getBoundingClientRect().bottom + 12 : 12;
      var top = hero ? hero.getBoundingClientRect().top : floor + 4;
      top = Math.max(top, floor, 12);
      top = Math.min(top, window.innerHeight - 64 - 320);
      box.style.setProperty('--mm-top', Math.round(top) + 'px');
    }

    // freeze the page where it is while the menu is open (keeps the scroll position)
    var lockY = 0, locked = false;
    function lockScroll() {
      if (locked) return;
      locked = true;
      lockY = window.pageYOffset || document.documentElement.scrollTop || 0;
      var hasBar = window.innerWidth - root.clientWidth > 0;
      if (hasBar) root.style.overflowY = 'scroll'; // keep the scrollbar track so nothing shifts
      var s = document.body.style;
      s.position = 'fixed';
      s.top = (-lockY) + 'px';
      s.left = '0';
      s.right = '0';
      s.width = '100%';
    }
    function unlockScroll() {
      if (!locked) return;
      locked = false;
      var s = document.body.style;
      s.position = s.top = s.left = s.right = s.width = '';
      root.style.overflowY = '';
      window.scrollTo({ top: lockY, left: 0, behavior: 'instant' });
    }

    function set(open) {
      if (open) place();
      if (open) lockScroll(); else unlockScroll();
      box.classList.toggle('open', open);
      scrim.classList.toggle('open', open);
      btn.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }

    btn.addEventListener('click', function () { set(!box.classList.contains('open')); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(!box.classList.contains('open')); }
    });
    scrim.addEventListener('click', function () { set(false); });
    box.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) set(false);
      else if (box.classList.contains('open')) place();
    });
    window.addEventListener('pageshow', function () { set(false); });

    // belt and braces for touch screens: swallow scroll gestures while the menu is open
    function blockScroll(e) {
      if (!box.classList.contains('open')) return;
      if (box.contains(e.target) && box.scrollHeight > box.clientHeight) return;
      e.preventDefault();
    }
    document.addEventListener('touchmove', blockScroll, { passive: false });
    document.addEventListener('wheel', blockScroll, { passive: false });

    document.body.appendChild(scrim);
    document.body.appendChild(box);
    if (floating) document.body.appendChild(btn);
    root.classList.add('mm-ready');
  }

  function init() {
    initNav();
    if (arriving !== null && !reduce) fadeIn();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.PageFade = { swap: swap, leave: leave };
})();