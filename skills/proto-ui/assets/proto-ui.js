/*
 * proto-ui annotation layer runtime.
 * Inline this file inside <script id="proto-ui-script"> in the prototype HTML,
 * after the #proto-app markup and the #proto-ui-data JSON block.
 * Exposes window.ProtoUI = { show(viewId), enterAnnotations(), exitAnnotations(), startTour() }.
 */
(function () {
  'use strict';

  if (window.ProtoUI && window.ProtoUI.__protoUi) return;

  var dataEl = document.getElementById('proto-ui-data');
  var config = {};
  if (dataEl) {
    try {
      config = JSON.parse(dataEl.textContent || '{}') || {};
    } catch (err) {
      console.warn('[proto-ui] invalid #proto-ui-data JSON:', err);
      config = {};
    }
  }

  var annotationsData = Array.isArray(config.annotations) ? config.annotations : [];
  var tourSteps = config.tour && Array.isArray(config.tour.steps) ? config.tour.steps : [];

  var DICT = {
    zh: {
      annotate: '批注',
      openAnnotate: '打开批注模式',
      openAnnotateTitle: '打开批注模式 (Alt+Shift+A)',
      index: '屏幕 / 状态',
      tour: '开始引导',
      exitAnnotate: '退出批注',
      prototype: '原型',
      defaultState: '默认',
      note: '批注 ',
      step: '步骤 ',
      completed: '已完成',
      tourDone: '引导完成',
      tourDoneBody: '已走完原型主流程。',
      restart: '重新开始',
      exitTour: '退出引导',
      prev: '上一步',
      next: '下一步',
      finish: '完成引导',
      missingTarget: '当前视图未找到目标元素，可点击「下一步」',
      manualHint: '阅读后点击「下一步」',
      resultHint: '在原型中完成该操作后继续',
      autoHint: '在原型中完成该操作即可继续，也可点击「下一步」'
    },
    en: {
      annotate: 'Notes',
      openAnnotate: 'Open annotation mode',
      openAnnotateTitle: 'Open annotation mode (Alt+Shift+A)',
      index: 'Screens / States',
      tour: 'Start walkthrough',
      exitAnnotate: 'Exit annotations',
      prototype: 'Prototype',
      defaultState: 'Default',
      note: 'Note ',
      step: 'Step ',
      completed: 'Completed',
      tourDone: 'Walkthrough complete',
      tourDoneBody: 'You have walked through the main prototype flow.',
      restart: 'Restart',
      exitTour: 'Exit walkthrough',
      prev: 'Previous',
      next: 'Next',
      finish: 'Finish',
      missingTarget: 'Target not found in this view; click Next to continue',
      manualHint: 'Read, then click Next',
      resultHint: 'Complete the action in the prototype to continue',
      autoHint: 'Perform the action in the prototype to continue, or click Next'
    }
  };
  var L = (function () {
    var raw = config.lang || (document.documentElement && document.documentElement.getAttribute('lang')) || 'zh';
    var base = DICT[/^en/i.test(String(raw)) ? 'en' : 'zh'];
    var out = {};
    var k;
    for (k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    if (config.labels && typeof config.labels === 'object') {
      for (k in config.labels) {
        if (typeof config.labels[k] === 'string' && out[k] !== config.labels[k]) out[k] = config.labels[k];
      }
    }
    return out;
  })();

  var state = {
    inited: false,
    annotationMode: false,
    app: null,
    appParent: null,
    appNext: null,
    views: [],
    currentView: null,
    entries: [],
    layout: { fallback: false, selected: -1, hover: -1, dirty: false },
    tour: { active: false, index: 0, targetEl: null, complete: false, waitForView: null },
    rafId: 0,
    lastTick: 0,
    resizePending: false
  };

  var el = {};
  var warned = {};

  /* ---------- helpers ---------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function safeQuery(root, selector) {
    if (!root || !selector) return null;
    try { return root.querySelector(selector); } catch (err) { return null; }
  }
  function safeQueryAll(root, selector) {
    if (!root || !selector) return [];
    try { return $$(selector, root); } catch (err) { return []; }
  }
  function warnOnce(key, msg) {
    if (warned[key]) return;
    warned[key] = true;
    console.warn('[proto-ui] ' + msg);
  }
  function findView(id) {
    if (!id) return null;
    for (var i = 0; i < state.views.length; i++) {
      if (state.views[i].getAttribute('data-proto-view') === id) return state.views[i];
    }
    return null;
  }
  function activeContainer() {
    if (!state.views.length) return state.app;
    return findView(state.currentView) || state.app;
  }
  function resolveInActiveView(selector) {
    var container = activeContainer();
    var found = safeQuery(container, selector);
    if (found) return found;
    if (container !== state.app) {
      var all = safeQueryAll(state.app, selector);
      for (var i = 0; i < all.length; i++) {
        var owner = all[i].closest ? all[i].closest('.proto-view') : null;
        if (!owner || owner === container) return all[i];
      }
    }
    return null;
  }
  function rectOf(node) {
    var r = node.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }
  function intersectRect(a, b) {
    var left = Math.max(a.left, b.left);
    var top = Math.max(a.top, b.top);
    var right = Math.min(a.right, b.right);
    var bottom = Math.min(a.bottom, b.bottom);
    if (right - left < 1 || bottom - top < 1) return null;
    return { left: left, top: top, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }
  function isEditable(t) {
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable === true;
  }

  /* ---------- init ---------- */

  function init() {
    if (state.inited) return;
    var app = document.getElementById('proto-app');
    if (!app) {
      console.warn('[proto-ui] #proto-app not found; runtime disabled.');
      return;
    }
    state.inited = true;
    state.app = app;
    state.appParent = app.parentNode;
    state.appNext = app.nextSibling;
    state.views = $$('.proto-view', app);

    createToggle();
    createOverlay();
    buildIndex();

    app.addEventListener('click', onAppClickCapture, true);
    app.addEventListener('click', onAppClickBubble);
    app.addEventListener('mouseover', onAppMouseOver);
    app.addEventListener('mouseleave', onAppMouseLeave);
    app.addEventListener('input', onAppInputEvent, true);
    app.addEventListener('change', onAppInputEvent, true);
    app.addEventListener('submit', onAppInputEvent, true);
    app.addEventListener('protosuccess', onAppInputEvent, true);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    if (state.views.length) {
      var initial = config.initialView;
      if (!findView(initial)) {
        var marked = null;
        for (var i = 0; i < state.views.length; i++) {
          if (state.views[i].classList.contains('is-active')) { marked = state.views[i]; break; }
        }
        initial = (marked || state.views[0]).getAttribute('data-proto-view');
      }
      showView(initial, true);
    }
  }

  /* ---------- toggle button & overlay chrome ---------- */

  function createToggle() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'proto-ui-toggle';
    btn.className = 'proto-ui-toggle';
    btn.title = L.openAnnotateTitle;
    btn.setAttribute('aria-label', L.openAnnotate);
    var label = document.createElement('span');
    label.textContent = L.annotate;
    var key = document.createElement('span');
    key.className = 'proto-ui-toggle-key';
    key.textContent = 'Alt+Shift+A';
    btn.appendChild(label);
    btn.appendChild(key);
    btn.addEventListener('click', function () { enterAnnotation(); });
    document.body.appendChild(btn);
    el.toggle = btn;
  }

  function createOverlay() {
    var overlay = document.createElement('div');
    overlay.id = 'proto-ui-overlay';
    overlay.className = 'proto-ui-overlay';
    overlay.hidden = true;
    overlay.innerHTML = [
      '<div class="proto-ui-bar">',
      '  <div class="proto-ui-bar-title" id="proto-ui-title"></div>',
      '  <div class="proto-ui-bar-actions">',
      '    <button type="button" class="proto-ui-btn" data-act="index" aria-expanded="false"></button>',
      '    <button type="button" class="proto-ui-btn" data-act="tour"></button>',
      '    <button type="button" class="proto-ui-btn" data-act="exit"></button>',
      '  </div>',
      '</div>',
      '<div class="proto-ui-index" id="proto-ui-index" hidden></div>',
      '<div class="proto-ui-stage">',
      '  <div class="proto-ui-frame-wrap" id="proto-ui-frame-wrap">',
      '    <div class="proto-ui-frame" id="proto-ui-frame"></div>',
      '  </div>',
      '</div>',
      '<svg class="proto-ui-lines" id="proto-ui-lines" aria-hidden="true"></svg>',
      '<div class="proto-ui-pins" id="proto-ui-pins"></div>',
      '<div class="proto-ui-cards" id="proto-ui-cards"></div>',
      '<div class="proto-ui-focus" id="proto-ui-focus"></div>',
      '<div class="proto-ui-list" id="proto-ui-list" hidden></div>',
      '<div class="proto-ui-hl" id="proto-ui-hl" hidden></div>',
      '<div class="proto-ui-tour" id="proto-ui-tour" hidden></div>'
    ].join('');
    document.body.appendChild(overlay);

    el.overlay = overlay;
    el.bar = $('.proto-ui-bar', overlay);
    el.title = $('#proto-ui-title', overlay);
    el.indexBtn = $('[data-act="index"]', overlay);
    el.tourBtn = $('[data-act="tour"]', overlay);
    el.index = $('#proto-ui-index', overlay);
    el.stage = $('.proto-ui-stage', overlay);
    el.wrap = $('#proto-ui-frame-wrap', overlay);
    el.frame = $('#proto-ui-frame', overlay);
    el.svg = $('#proto-ui-lines', overlay);
    el.pins = $('#proto-ui-pins', overlay);
    el.cards = $('#proto-ui-cards', overlay);
    el.focus = $('#proto-ui-focus', overlay);
    el.list = $('#proto-ui-list', overlay);
    el.hl = $('#proto-ui-hl', overlay);
    el.tourPanel = $('#proto-ui-tour', overlay);

    el.indexBtn.textContent = L.index;
    el.tourBtn.textContent = L.tour;
    $('[data-act="exit"]', overlay).textContent = L.exitAnnotate;
    el.title.textContent = config.title || document.title || L.prototype;
    if (state.views.length <= 1) el.indexBtn.hidden = true;
    if (!tourSteps.length) el.tourBtn.hidden = true;

    overlay.addEventListener('click', onOverlayClick);
    el.index.addEventListener('click', onIndexClick);
    el.tourPanel.addEventListener('click', onTourPanelClick);
  }

  function onOverlayClick(ev) {
    var t = ev.target;
    var actBtn = t.closest ? t.closest('[data-act]') : null;
    if (actBtn) {
      var act = actBtn.getAttribute('data-act');
      if (act === 'exit') { exitAnnotation(); return; }
      if (act === 'index') { toggleIndex(); return; }
      if (act === 'tour') { startTour(); return; }
    }
    if (t.closest && t.closest('.proto-ui-index')) return;
    if (t.closest && t.closest('.proto-ui-tour')) return;
    closeIndex();
    if (t.closest && t.closest('.proto-ui-card, .proto-ui-pin, .proto-ui-entry, .proto-ui-frame-wrap, .proto-ui-bar')) return;
    if (!state.tour.active) clearSelection();
  }

  /* ---------- screen / state index ---------- */

  function buildIndex() {
    el.index.innerHTML = '';
    var groups = [];
    var map = {};
    state.views.forEach(function (v) {
      var viewId = v.getAttribute('data-proto-view') || '';
      var screenId = v.getAttribute('data-proto-screen') || viewId;
      var title = v.getAttribute('data-proto-title') || screenId;
      var stateLabel = v.getAttribute('data-proto-state') || '';
      if (!map[screenId]) {
        map[screenId] = { title: title, items: [] };
        groups.push(map[screenId]);
      }
      map[screenId].items.push({ view: viewId, label: stateLabel, title: title });
    });
    groups.forEach(function (g) {
      var group = document.createElement('div');
      group.className = 'proto-ui-index-group';
      var single = g.items.length === 1 && !g.items[0].label;
      if (!single) {
        var head = document.createElement('div');
        head.className = 'proto-ui-index-title';
        head.textContent = g.title;
        group.appendChild(head);
      }
      g.items.forEach(function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'proto-ui-index-item';
        btn.setAttribute('data-view', item.view);
        var label = document.createElement('span');
        label.textContent = single ? item.title : (item.label || L.defaultState);
        btn.appendChild(label);
        var dot = document.createElement('span');
        dot.className = 'proto-ui-index-dot';
        btn.appendChild(dot);
        group.appendChild(btn);
      });
      el.index.appendChild(group);
    });
    updateIndexActive();
  }

  function updateIndexActive() {
    if (!el.index) return;
    $$('.proto-ui-index-item', el.index).forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-view') === state.currentView);
    });
  }

  function toggleIndex() {
    if (!el.index) return;
    var willShow = el.index.hidden;
    el.index.hidden = !willShow;
    el.indexBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
    if (willShow) updateIndexActive();
  }

  function closeIndex() {
    if (!el.index || el.index.hidden) return;
    el.index.hidden = true;
    el.indexBtn.setAttribute('aria-expanded', 'false');
  }

  function onIndexClick(ev) {
    var btn = ev.target.closest ? ev.target.closest('.proto-ui-index-item') : null;
    if (!btn) return;
    var viewId = btn.getAttribute('data-view');
    closeIndex();
    if (state.tour.active) exitTour();
    showView(viewId);
  }

  /* ---------- view switching ---------- */

  function showView(id, isInitial) {
    if (!state.views.length) return;
    var target = findView(id);
    if (!target) {
      if (!isInitial) console.warn('[proto-ui] unknown view:', id);
      return;
    }
    state.currentView = id;
    state.views.forEach(function (v) {
      var on = v === target;
      v.classList.toggle('is-active', on);
      if (on) {
        v.removeAttribute('hidden');
        v.hidden = false;
      } else {
        v.setAttribute('hidden', '');
        v.hidden = true;
      }
    });
    updateIndexActive();
    if (!isInitial) {
      try {
        document.dispatchEvent(new CustomEvent('protoviewchange', { detail: { view: id } }));
      } catch (err) { /* ignore */ }
    }
    // Let product navigation confirm the result, including after asynchronous validation.
    if (state.tour.active && state.tour.waitForView === id && state.currentView === id) {
      showTourStep(state.tour.index + 1);
    }
    if (state.annotationMode && !state.tour.active) {
      clearSelection();
      refreshAnnotations();
    }
  }

  function onAppClickBubble(ev) {
    var goEl = ev.target.closest ? ev.target.closest('[data-proto-go]') : null;
    if (!goEl) return;
    var viewId = goEl.getAttribute('data-proto-go');
    if (!viewId) return;
    ev.preventDefault();
    showView(viewId);
  }

  /* ---------- annotation mode enter / exit ---------- */

  function enterAnnotation() {
    if (!state.inited || state.annotationMode) return;
    state.annotationMode = true;
    state.layout.selected = -1;
    state.layout.hover = -1;
    el.toggle.hidden = true;
    el.overlay.hidden = false;
    el.overlay.classList.remove('proto-ui-touring');
    el.tourPanel.hidden = true;

    var bodyBg = '#ffffff';
    try {
      var bg = getComputedStyle(document.body).backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') bodyBg = bg;
    } catch (err) { /* ignore */ }
    el.frame.style.backgroundColor = bodyBg;
    el.frame.appendChild(state.app);

    el.overlay.classList.remove('is-fallback');
    el.overlay.style.removeProperty('--proto-tour-reserve');
    refreshAnnotations();
    startLoop();
  }

  function exitAnnotation() {
    if (!state.annotationMode) return;
    if (state.tour.active) exitTour(true);
    state.annotationMode = false;
    stopLoop();
    clearSelection();
    clearOverlayContent();
    closeIndex();
    el.overlay.style.removeProperty('--proto-tour-reserve');
    el.overlay.hidden = true;
    if (state.app && state.appParent) {
      if (state.appNext && state.appNext.parentNode === state.appParent) {
        state.appParent.insertBefore(state.app, state.appNext);
      } else {
        state.appParent.appendChild(state.app);
      }
    }
    el.toggle.hidden = false;
  }

  function logicalSize() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var vp = config.viewport;
    if (vp && Number(vp.width) > 0) {
      var w = Number(vp.width);
      var h = Number(vp.height) > 0 ? Number(vp.height) : Math.round(w * 0.625);
      return { w: w, h: h };
    }
    return { w: vw, h: vh };
  }

  function applyFrameScale(scale) {
    var size = logicalSize();
    el.frame.style.width = size.w + 'px';
    el.frame.style.height = size.h + 'px';
    el.frame.style.transform = 'scale(' + scale + ')';
    el.wrap.style.width = Math.round(size.w * scale) + 'px';
    el.wrap.style.height = Math.round(size.h * scale) + 'px';
    state.frameScale = scale;
  }

  function stageRect() {
    return rectOf(el.stage || el.overlay);
  }

  function fitFrameToStage() {
    var sr = stageRect();
    var size = logicalSize();
    var margin = 12;
    var scale = Math.min((sr.width - margin * 2) / size.w, (sr.height - margin * 2) / size.h);
    if (!isFinite(scale) || scale <= 0) scale = 0.2;
    applyFrameScale(scale);
  }

  function syncTourReserve() {
    if (!el.tourPanel || !el.overlay) return;
    var vh = window.innerHeight;
    var panelH = el.tourPanel.hidden ? 0 : el.tourPanel.offsetHeight;
    var reserve = panelH ? Math.min(vh * 0.55, panelH + 32) : 12;
    el.overlay.style.setProperty('--proto-tour-reserve', Math.round(reserve) + 'px');
  }

  function layoutTourFrame() {
    fitFrameToStage();
  }

  function onResize() {
    if (!state.annotationMode || state.resizePending) return;
    state.resizePending = true;
    requestAnimationFrame(function () {
      state.resizePending = false;
      if (!state.annotationMode) return;
      if (state.tour.active) {
        syncTourReserve();
        layoutTourFrame();
        updateConnectors();
      } else {
        layoutAnnotations();
        updateConnectors();
      }
    });
  }

  /* ---------- update loop ---------- */

  function startLoop() {
    if (state.rafId) return;
    state.lastTick = 0;
    state.rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function tick(ts) {
    state.rafId = 0;
    if (!state.annotationMode) return;
    if (state.layout.dirty) {
      state.layout.dirty = false;
      layoutAnnotations();
    }
    if (!state.lastTick || ts - state.lastTick >= 50) {
      state.lastTick = ts;
      updateConnectors();
    }
    state.rafId = requestAnimationFrame(tick);
  }

  /* ---------- annotations: build ---------- */

  function clearOverlayContent() {
    el.pins.innerHTML = '';
    el.cards.innerHTML = '';
    el.focus.innerHTML = '';
    el.list.innerHTML = '';
    while (el.svg.firstChild) el.svg.removeChild(el.svg.firstChild);
    el.hl.hidden = true;
    el.hl.classList.remove('proto-ui-hl-tour');
    el.list.hidden = true;
    state.entries = [];
    state.layout.fallback = false;
    state.layout.selected = -1;
    state.layout.hover = -1;
    state.layout.dirty = false;
    if (el.overlay) el.overlay.classList.remove('is-fallback');
  }

  function refreshAnnotations() {
    if (!state.inited || !state.annotationMode || state.tour.active) return;
    clearOverlayContent();
    var viewId = state.currentView;

    annotationsData.forEach(function (a, i) {
      var number = i + 1;
      if (!a || typeof a !== 'object') return;
      var selector = a.target;
      if (!selector) {
        warnOnce('nosel-' + i, 'annotation #' + number + ' has no target selector.');
        return;
      }
      if (state.views.length && a.view && a.view !== viewId) return;
      var targetEl = resolveInActiveView(selector);
      if (!targetEl) {
        warnOnce('missing-' + i + '-' + (viewId || ''), 'annotation #' + number + ' target not found in current view: ' + selector);
        return;
      }
      state.entries.push(createEntry(number, a, targetEl));
    });

    layoutAnnotations();
    updateConnectors();
  }

  function deriveSummary(body) {
    if (!body) return '';
    var lines = String(body).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/^\s*(?:[-*•]|\d+[.、)])\s*/, '').trim();
      if (!line) continue;
      var m = line.match(/^[\s\S]*?[。！？!?；;]/);
      var s = m ? m[0] : line;
      s = s.trim();
      if (s.length > 72) s = s.slice(0, 71) + '…';
      return s;
    }
    return '';
  }

  function createEntry(number, data, targetEl) {
    var entry = {
      number: number,
      data: data,
      targetEl: targetEl,
      visible: false,
      collapsedH: 0,
      cardEl: null,
      pinEl: null,
      lineEl: null,
      listEl: null,
      pos: null,
      side: null
    };

    var card = document.createElement('div');
    card.className = 'proto-ui-card';
    card.setAttribute('data-number', String(number));
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-expanded', 'false');
    var head = document.createElement('div');
    head.className = 'proto-ui-card-head';
    var num = document.createElement('span');
    num.className = 'proto-ui-card-num';
    num.textContent = String(number);
    var title = document.createElement('span');
    title.className = 'proto-ui-card-title';
    title.textContent = data.title || (L.note + number);
    head.appendChild(num);
    head.appendChild(title);
    var summaryText = typeof data.summary === 'string' && data.summary.trim()
      ? data.summary.trim()
      : deriveSummary(data.body);
    var summary = document.createElement('div');
    summary.className = 'proto-ui-card-summary';
    summary.textContent = summaryText;
    if (!summaryText) summary.hidden = true;
    var body = document.createElement('div');
    body.className = 'proto-ui-card-body';
    body.textContent = data.body || '';
    if (!data.body) body.hidden = true;
    card.appendChild(head);
    card.appendChild(summary);
    card.appendChild(body);
    card.addEventListener('click', function (ev) {
      ev.stopPropagation();
      selectEntry(entry);
    });
    card.addEventListener('mouseenter', function () { setHover(entry); });
    card.addEventListener('mouseleave', function () { clearHover(entry); });
    card.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        selectEntry(entry);
      }
    });
    el.cards.appendChild(card);
    card.style.width = '200px';
    card.style.display = 'block';
    entry.collapsedH = card.offsetHeight || 0;
    card.style.display = 'none';

    var pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'proto-ui-pin';
    pin.textContent = String(number);
    pin.title = data.title || (L.note + number);
    pin.setAttribute('aria-label', L.note + number + ': ' + (data.title || ''));
    pin.addEventListener('click', function (ev) {
      ev.stopPropagation();
      selectEntry(entry);
    });
    pin.addEventListener('mouseenter', function () { setHover(entry); });
    pin.addEventListener('mouseleave', function () { clearHover(entry); });
    el.pins.appendChild(pin);

    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.svg.appendChild(path);

    var listBtn = document.createElement('button');
    listBtn.type = 'button';
    listBtn.className = 'proto-ui-entry';
    var lnum = document.createElement('span');
    lnum.className = 'proto-ui-card-num';
    lnum.textContent = String(number);
    var ltitle = document.createElement('span');
    ltitle.className = 'proto-ui-entry-title';
    ltitle.textContent = data.title || (L.note + number);
    listBtn.appendChild(lnum);
    listBtn.appendChild(ltitle);
    listBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (entry.targetEl && entry.targetEl.scrollIntoView) {
        try { entry.targetEl.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { /* ignore */ }
      }
      selectEntry(entry, true);
    });
    listBtn.addEventListener('mouseenter', function () { setHover(entry); });
    listBtn.addEventListener('mouseleave', function () { clearHover(entry); });
    el.list.appendChild(listBtn);

    entry.cardEl = card;
    entry.pinEl = pin;
    entry.lineEl = path;
    entry.listEl = listBtn;
    return entry;
  }

  /* ---------- annotations: layout ---------- */

  function findSlot(intervals, idealStart, size, laneMin, laneMax, gap) {
    var maxStart = laneMax - size;
    if (maxStart < laneMin) return null;
    var sorted = intervals.slice().sort(function (a, b) { return a.start - b.start; });
    var start = clamp(idealStart, laneMin, maxStart);
    var i, s, ok;

    s = start;
    for (i = 0; i < sorted.length; i++) {
      if (s < sorted[i].end + gap && s + size > sorted[i].start - gap) {
        s = sorted[i].end + gap;
      }
    }
    if (s <= maxStart) {
      ok = true;
      for (i = 0; i < sorted.length; i++) {
        if (s < sorted[i].end + gap && s + size > sorted[i].start - gap) { ok = false; break; }
      }
      if (ok) return s;
    }

    s = start;
    for (i = sorted.length - 1; i >= 0; i--) {
      if (s < sorted[i].end + gap && s + size > sorted[i].start - gap) {
        s = sorted[i].start - gap - size;
      }
    }
    if (s >= laneMin) {
      ok = true;
      for (i = 0; i < sorted.length; i++) {
        if (s < sorted[i].end + gap && s + size > sorted[i].start - gap) { ok = false; break; }
      }
      if (ok) return s;
    }
    return null;
  }

  function computeLayoutGeometry(maxCardH) {
    var pad = 12;
    var gap = 14;
    var sr = stageRect();
    var minSide = 180;
    var maxW = sr.width - 2 * (pad + gap + minSide + 1);
    var maxH = sr.height - 2 * (gap + maxCardH + 1);
    var size = logicalSize();
    var maxScale = Math.min(1, maxW / size.w, maxH / size.h);
    return { maxScale: maxScale };
  }

  function tryLayoutAtFrame() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var pad = 12;
    var gap = 14;
    var barR = rectOf(el.bar);
    var topBound = barR.bottom + 10;
    var fr = rectOf(el.wrap);
    var frameRect = { left: fr.left, top: fr.top, right: fr.right, bottom: fr.bottom, width: fr.width, height: fr.height };

    var lanes = {
      left:   { x0: pad, x1: fr.left - gap, y0: topBound, y1: vh - pad },
      right:  { x0: fr.right + gap, x1: vw - pad, y0: topBound, y1: vh - pad },
      top:    { x0: fr.left, x1: fr.right, y0: topBound, y1: fr.top - gap },
      bottom: { x0: fr.left, x1: fr.right, y0: fr.bottom + gap, y1: vh - pad }
    };

    function laneInfo(side) {
      var lane = lanes[side];
      var lw = lane.x1 - lane.x0;
      if (side === 'left' || side === 'right') {
        if (lw < 140) return null;
        return { cardW: Math.min(230, lw), lane: lane };
      }
      var lh = lane.y1 - lane.y0;
      if (lh < 24) return null;
      var cw = Math.min(240, Math.max(170, Math.round(fr.width * 0.24)));
      if (lw < cw) cw = lw;
      if (cw < 140) return null;
      return { cardW: cw, lane: lane };
    }

    var sideInfo = {
      left: laneInfo('left'),
      right: laneInfo('right'),
      top: laneInfo('top'),
      bottom: laneInfo('bottom')
    };

    var visibleEntries = [];
    state.entries.forEach(function (entry) {
      entry.visible = false;
      entry.pos = null;
      entry.side = null;
      entry._vr = null;
      if (!entry.targetEl || !entry.targetEl.isConnected) return;
      var tr = rectOf(entry.targetEl);
      var vr = intersectRect(tr, frameRect);
      if (!vr) return;
      entry.visible = true;
      entry._vr = vr;
      visibleEntries.push(entry);
    });

    var occupied = { left: [], right: [], top: [], bottom: [] };
    for (var i = 0; i < visibleEntries.length; i++) {
      var entry = visibleEntries[i];
      var vr = entry._vr;
      var cardH = entry.collapsedH || 46;
      var cands = [
        { side: 'left', d: vr.left - fr.left },
        { side: 'right', d: fr.right - vr.right },
        { side: 'top', d: vr.top - fr.top },
        { side: 'bottom', d: fr.bottom - vr.bottom }
      ].sort(function (a, b) { return a.d - b.d; });

      var placedOk = false;
      for (var c = 0; c < cands.length && !placedOk; c++) {
        var side = cands[c].side;
        var info = sideInfo[side];
        if (!info) continue;
        if (side === 'left' || side === 'right') {
          if (cardH > info.lane.y1 - info.lane.y0) continue;
          var startY = findSlot(occupied[side], vr.top + vr.height / 2 - cardH / 2, cardH, info.lane.y0, info.lane.y1, gap);
          if (startY == null) continue;
          occupied[side].push({ start: startY, end: startY + cardH });
          var x = side === 'left' ? info.lane.x1 - info.cardW : info.lane.x0;
          entry.pos = { x: x, y: startY, w: info.cardW, h: cardH };
          entry.side = side;
          placedOk = true;
        } else {
          if (cardH > info.lane.y1 - info.lane.y0) continue;
          var startX = findSlot(occupied[side], vr.left + vr.width / 2 - info.cardW / 2, info.cardW, info.lane.x0, info.lane.x1, gap);
          if (startX == null) continue;
          occupied[side].push({ start: startX, end: startX + info.cardW });
          var y = side === 'top' ? info.lane.y1 - cardH : info.lane.y0;
          entry.pos = { x: startX, y: y, w: info.cardW, h: cardH };
          entry.side = side;
          placedOk = true;
        }
      }

      if (!placedOk) return { ok: false };
    }
    return { ok: true };
  }

  function layoutAnnotations() {
    if (!state.annotationMode || !el.wrap) return;
    if (!state.entries.length) {
      el.overlay.classList.remove('is-fallback');
      el.list.hidden = true;
      state.layout.fallback = false;
      state.layout.selected = -1;
      state.layout.hover = -1;
      fitFrameToStage();
      return;
    }

    el.overlay.classList.remove('is-fallback');
    var maxCardH = 0;
    state.entries.forEach(function (entry) {
      if (entry.collapsedH > maxCardH) maxCardH = entry.collapsedH;
    });
    if (!maxCardH) maxCardH = 46;

    var geo = computeLayoutGeometry(maxCardH);
    var scale = geo.maxScale;
    var minScale = 0.4;
    var ok = false;
    var attempts = 0;
    if (isFinite(scale) && scale >= minScale) {
      while (attempts < 18) {
        applyFrameScale(scale);
        var res = tryLayoutAtFrame();
        if (res.ok) { ok = true; break; }
        scale *= 0.94;
        attempts++;
        if (scale < minScale) break;
      }
    }

    if (!ok) {
      el.overlay.classList.add('is-fallback');
      state.layout.fallback = true;
      if (state.layout.selected >= state.entries.length) state.layout.selected = -1;
      state.layout.hover = -1;
      state.entries.forEach(function (entry) {
        entry.visible = false;
        entry.pos = null;
        entry.side = null;
        entry._vr = null;
        entry.cardEl.style.display = 'none';
        entry.cardEl.style.maxHeight = '';
        entry.cardEl.style.overflowY = '';
        entry.cardEl.classList.remove('is-focused');
        if (entry.cardEl.parentNode !== el.cards) el.cards.appendChild(entry.cardEl);
      });
      fitFrameToStage();
      el.list.hidden = false;
      applyEntryStates();
      syncFallback();
      updateConnectors();
      return;
    }

    state.layout.fallback = false;
    el.list.hidden = true;
    state.entries.forEach(function (entry) {
      if (entry.cardEl.parentNode !== el.cards) el.cards.appendChild(entry.cardEl);
      entry.cardEl.classList.remove('is-focused');
      if (!entry.visible || !entry.pos) {
        entry.cardEl.style.display = 'none';
        return;
      }
      entry.cardEl.style.display = 'block';
      entry.cardEl.style.width = entry.pos.w + 'px';
      entry.cardEl.style.left = entry.pos.x + 'px';
      entry.cardEl.style.top = entry.pos.y + 'px';
    });
    applyEntryStates();
  }

  function positionExpandedCard() {
    if (state.layout.fallback) return;
    var selected = state.layout.selected >= 0 ? state.entries[state.layout.selected] : null;
    state.entries.forEach(function (entry) {
      if (!entry.pos) return;
      entry.cardEl.style.left = entry.pos.x + 'px';
      entry.cardEl.style.top = entry.pos.y + 'px';
      entry.cardEl.style.width = entry.pos.w + 'px';
      entry.cardEl.style.maxHeight = '';
      entry.cardEl.style.overflowY = '';
    });
    if (!selected || !selected.pos || !selected.visible) return;
    if (!selected.cardEl.classList.contains('is-expanded')) return;
    var sel = selected;
    var fr = rectOf(el.wrap);
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var pad = 12;
    var gap = 14;
    var topBound = (el.bar ? rectOf(el.bar).bottom : 48) + 10;
    var availH = Math.max(120, vh - topBound - pad);

    if (sel.side === 'top' || sel.side === 'bottom') {
      var side = (sel.pos.x + sel.pos.w / 2) < (fr.left + fr.width / 2) ? 'left' : 'right';
      var laneStart = side === 'left' ? pad : fr.right + gap;
      var laneEnd = side === 'left' ? fr.left - gap : vw - pad;
      var laneW = laneEnd - laneStart;
      if (laneW >= 140) {
        var w = Math.min(230, laneW);
        sel.cardEl.style.width = w + 'px';
        sel.cardEl.style.left = (side === 'left' ? laneEnd - w : laneStart) + 'px';
      }
    }

    var h = sel.cardEl.offsetHeight;
    if (h > availH) {
      sel.cardEl.style.maxHeight = availH + 'px';
      sel.cardEl.style.overflowY = 'auto';
      h = sel.cardEl.offsetHeight;
    }
    var y = sel.pos.y + (sel.pos.h - h) / 2;
    y = clamp(y, topBound, Math.max(topBound, vh - pad - h));
    sel.cardEl.style.top = y + 'px';
  }

  function syncFallback() {
    if (!state.layout.fallback) return;
    var selected = state.layout.selected >= 0 ? state.entries[state.layout.selected] : null;
    state.entries.forEach(function (entry) {
      if (entry === selected) {
        entry.cardEl.style.display = 'block';
        entry.cardEl.classList.add('is-focused');
        if (entry.cardEl.parentNode !== el.focus) el.focus.appendChild(entry.cardEl);
      } else {
        entry.cardEl.style.display = 'none';
        entry.cardEl.classList.remove('is-focused');
        if (entry.cardEl.parentNode !== el.cards) el.cards.appendChild(entry.cardEl);
      }
    });
  }

  /* ---------- connectors & highlight ---------- */

  function round1(n) { return Math.round(n * 10) / 10; }

  function borderPoint(rect, toward) {
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = toward.x - cx;
    var dy = toward.y - cy;
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return { x: cx, y: cy };
    var sx = Math.abs(dx) < 0.01 ? Infinity : (rect.width / 2) / Math.abs(dx);
    var sy = Math.abs(dy) < 0.01 ? Infinity : (rect.height / 2) / Math.abs(dy);
    var f = Math.min(sx, sy);
    return { x: cx + dx * f, y: cy + dy * f };
  }

  function drawLine(entry, cardRect, targetRect, active) {
    var cardCenter = { x: cardRect.left + cardRect.width / 2, y: cardRect.top + cardRect.height / 2 };
    var targetCenter = { x: targetRect.left + targetRect.width / 2, y: targetRect.top + targetRect.height / 2 };
    var s = borderPoint(cardRect, targetCenter);
    var t = borderPoint(targetRect, cardCenter);
    entry.lineEl.setAttribute('d', 'M ' + round1(s.x) + ' ' + round1(s.y) + ' L ' + round1(t.x) + ' ' + round1(t.y));
    entry.lineEl.classList.toggle('is-active', !!active);
  }

  function positionHl(r, isTour) {
    var pad = 3;
    el.hl.style.left = (r.left - pad) + 'px';
    el.hl.style.top = (r.top - pad) + 'px';
    el.hl.style.width = Math.max(0, r.width + pad * 2) + 'px';
    el.hl.style.height = Math.max(0, r.height + pad * 2) + 'px';
    el.hl.hidden = false;
    el.hl.classList.toggle('proto-ui-hl-tour', !!isTour);
  }

  function updateTourHighlight(frameRect) {
    var target = state.tour.targetEl;
    if (!target || !target.isConnected) {
      el.hl.hidden = true;
      return;
    }
    var vr = intersectRect(rectOf(target), frameRect);
    if (!vr) {
      el.hl.hidden = true;
      return;
    }
    positionHl(vr, true);
  }

  function pickFallbackZone(frameRect, vw, vh, barBottom) {
    var margin = 12;
    var gap = 12;
    var top = barBottom + 10;
    var bottom = vh - margin;
    var left = margin;
    var right = vw - margin;
    var lr = !el.list.hidden ? rectOf(el.list) : null;
    var listRight = lr ? lr.right : 0;
    var listBottom = lr ? lr.bottom : 0;
    var listLeft = lr ? lr.left : right;
    var zones = [
      { x: listRight + gap, y: top, w: right - (listRight + gap), h: bottom - top },
      { x: Math.max(left, listLeft), y: listBottom + gap, w: right - Math.max(left, listLeft), h: bottom - (listBottom + gap) },
      { x: left, y: top, w: frameRect.left - gap - left, h: bottom - top },
      { x: frameRect.right + gap, y: top, w: (lr ? listLeft - gap : right) - (frameRect.right + gap), h: bottom - top },
      { x: left, y: top, w: (lr ? listLeft - gap : right) - left, h: frameRect.top - gap - top },
      { x: left, y: frameRect.bottom + gap, w: (lr ? listLeft - gap : right) - left, h: bottom - (frameRect.bottom + gap) },
      { x: left, y: Math.max(frameRect.bottom, listBottom) + gap, w: right - left, h: bottom - (Math.max(frameRect.bottom, listBottom) + gap) }
    ];
    function hits(a, b) {
      return a.x < b.right && a.x + a.w > b.left && a.y < b.bottom && a.y + a.h > b.top;
    }
    zones = zones.filter(function (z) {
      return z.w >= 150 && z.h >= 96 && !hits(z, frameRect) && !(lr && hits(z, lr));
    });
    zones.sort(function (a, b) { return b.w * b.h - a.w * a.h; });
    return zones[0] || null;
  }

  function updateConnectors() {
    if (!state.annotationMode || !el.wrap) return;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var fr = rectOf(el.wrap);
    var frameRect = { left: fr.left, top: fr.top, right: fr.right, bottom: fr.bottom, width: fr.width, height: fr.height };

    if (state.tour.active) {
      updateTourHighlight(frameRect);
      return;
    }

    var anyVisibilityChange = false;
    var activeIdx = state.layout.selected >= 0 ? state.layout.selected : state.layout.hover;
    var barBottom = el.bar ? rectOf(el.bar).bottom : 48;

    state.entries.forEach(function (entry, idx) {
      if (entry.targetEl && !entry.targetEl.isConnected) {
        entry.targetEl = resolveInActiveView(entry.data.target);
        anyVisibilityChange = true;
      }
      if (!entry.targetEl) {
        entry.pinEl.style.display = 'none';
        entry.lineEl.style.display = 'none';
        return;
      }
      var tr = rectOf(entry.targetEl);
      var vr = intersectRect(tr, frameRect);
      var visibleNow = !!vr;
      if (visibleNow !== entry.visible) {
        entry.visible = visibleNow;
        anyVisibilityChange = true;
      }
      if (!visibleNow) {
        entry.pinEl.style.display = 'none';
        entry.lineEl.style.display = 'none';
        if (!state.layout.fallback) entry.cardEl.style.display = 'none';
        return;
      }

      entry.pinEl.style.display = '';
      entry.pinEl.style.left = (vr.left + 2) + 'px';
      entry.pinEl.style.top = (vr.top + 2) + 'px';

      var isActive = idx === activeIdx;

      if (state.layout.fallback) {
        if (idx === state.layout.selected) {
          var cw = Math.min(280, Math.max(210, Math.round(vw * 0.2)));
          var cmaxH = Math.max(120, vh - barBottom - 10 - 12);
          var margin = 12;
          var zone = pickFallbackZone(frameRect, vw, vh, barBottom);
          var x, y, w, maxH;
          if (zone) {
            w = Math.min(cw, Math.max(150, Math.floor(zone.w)));
            maxH = Math.max(96, Math.min(cmaxH, Math.floor(zone.h)));
          } else {
            w = cw;
            maxH = cmaxH;
          }
          entry.cardEl.style.width = w + 'px';
          entry.cardEl.style.maxHeight = maxH + 'px';
          entry.cardEl.style.overflowY = 'auto';
          var ch = entry.cardEl.offsetHeight;
          if (zone) {
            x = zone.x + Math.max(0, (zone.w - w) / 2);
            y = zone.y + Math.max(0, (zone.h - ch) / 2);
          } else {
            var cgap = 18;
            var maxRight = !el.list.hidden ? rectOf(el.list).left - margin : vw - margin;
            var maxLeft = Math.max(margin, maxRight - w);
            x = vr.right + cgap;
            if (x + w > maxRight) x = vr.left - cgap - w;
            if (x < margin) x = maxLeft;
            if (x > maxLeft) x = maxLeft;
            y = clamp(vr.top + vr.height / 2 - ch / 2, barBottom + 10, Math.max(barBottom + 10, vh - margin - ch));
          }
          x = clamp(x, margin, Math.max(margin, vw - margin - w));
          y = clamp(y, barBottom + 10, Math.max(barBottom + 10, vh - margin - ch));
          entry.cardEl.style.left = Math.round(x) + 'px';
          entry.cardEl.style.top = Math.round(y) + 'px';
          var cardRect = { left: x, top: y, right: x + w, bottom: y + ch, width: w, height: ch };
          drawLine(entry, cardRect, vr, true);
          entry.lineEl.style.display = '';
        } else {
          entry.lineEl.style.display = 'none';
        }
      } else if (entry.pos && entry.cardEl.style.display !== 'none') {
        var cr = rectOf(entry.cardEl);
        if (cr.width > 0) {
          drawLine(entry, cr, vr, isActive);
          entry.lineEl.style.display = '';
        } else {
          entry.lineEl.style.display = 'none';
        }
      } else {
        entry.lineEl.style.display = 'none';
      }
    });

    var hlEntry = activeIdx >= 0 ? state.entries[activeIdx] : null;
    el.hl.classList.remove('proto-ui-hl-tour');
    if (hlEntry && hlEntry.targetEl && hlEntry.targetEl.isConnected) {
      var hvr = intersectRect(rectOf(hlEntry.targetEl), frameRect);
      if (hvr) positionHl(hvr, false);
      else el.hl.hidden = true;
    } else {
      el.hl.hidden = true;
    }

    if (anyVisibilityChange) state.layout.dirty = true;
  }

  /* ---------- selection & hover ---------- */

  function indexOfEntry(entry) { return state.entries.indexOf(entry); }

  function applyEntryStates() {
    state.entries.forEach(function (entry, i) {
      var active = i === state.layout.selected;
      var hover = i === state.layout.hover;
      entry.cardEl.classList.toggle('is-active', active);
      entry.cardEl.classList.toggle('is-hover', hover && !active);
      entry.cardEl.classList.toggle('is-expanded', active);
      entry.cardEl.setAttribute('aria-expanded', active ? 'true' : 'false');
      entry.pinEl.classList.toggle('is-active', active || hover);
      if (entry.listEl) entry.listEl.classList.toggle('is-active', active || hover);
    });
    if (!state.layout.fallback) positionExpandedCard();
  }

  function setHover(entry) {
    if (state.tour.active) return;
    state.layout.hover = indexOfEntry(entry);
    applyEntryStates();
    updateConnectors();
  }

  function clearHover(entry) {
    if (state.tour.active) return;
    if (state.layout.hover === indexOfEntry(entry)) {
      state.layout.hover = -1;
      applyEntryStates();
      updateConnectors();
    }
  }

  function selectEntry(entry, force) {
    if (state.tour.active) return;
    var i = indexOfEntry(entry);
    if (i < 0) return;
    if (!force && state.layout.selected === i) state.layout.selected = -1;
    else state.layout.selected = i;
    applyEntryStates();
    if (state.layout.fallback) syncFallback();
    updateConnectors();
  }

  function clearSelection() {
    if (state.layout.selected === -1 && state.layout.hover === -1) return;
    state.layout.selected = -1;
    state.layout.hover = -1;
    applyEntryStates();
    if (state.layout.fallback) syncFallback();
    if (state.annotationMode) updateConnectors();
  }

  /* ---------- prototype interaction hooks ---------- */

  function onAppClickCapture(ev) {
    if (!state.annotationMode) return;
    if (state.tour.active) {
      handleTourAction('click', ev);
      return;
    }
    var hit = -1;
    for (var i = 0; i < state.entries.length; i++) {
      var t = state.entries[i].targetEl;
      if (t && t.isConnected && (t === ev.target || t.contains(ev.target))) {
        hit = i;
        break;
      }
    }
    if (hit >= 0) selectEntry(state.entries[hit], true);
    else clearSelection();
  }

  function findEntryForNode(node) {
    for (var i = state.entries.length - 1; i >= 0; i--) {
      var t = state.entries[i].targetEl;
      if (t && t.isConnected && (t === node || t.contains(node))) return state.entries[i];
    }
    return null;
  }

  function onAppMouseOver(ev) {
    if (!state.annotationMode || state.tour.active) return;
    var entry = findEntryForNode(ev.target);
    var idx = entry ? indexOfEntry(entry) : -1;
    if (idx === state.layout.hover) return;
    state.layout.hover = idx;
    applyEntryStates();
    updateConnectors();
  }

  function onAppMouseLeave() {
    if (!state.annotationMode || state.tour.active) return;
    if (state.layout.hover === -1) return;
    state.layout.hover = -1;
    applyEntryStates();
    updateConnectors();
  }

  function onAppInputEvent(ev) {
    if (!state.annotationMode || !state.tour.active) return;
    handleTourAction(ev.type, ev);
  }

  /* ---------- step walkthrough ---------- */

  function startTour() {
    if (!state.inited || !state.annotationMode || !tourSteps.length || state.tour.active) return;
    closeIndex();
    clearSelection();
    state.tour.active = true;
    state.tour.complete = false;
    state.tour.index = 0;
    state.tour.targetEl = null;
    el.overlay.classList.add('proto-ui-touring');
    el.tourPanel.hidden = false;
    el.tourBtn.disabled = true;
    el.hl.hidden = true;
    showTourStep(0);
  }

  function showTourStep(i) {
    state.tour.waitForView = null;
    if (i < 0) i = 0;
    if (i >= tourSteps.length) {
      state.tour.index = tourSteps.length;
      state.tour.complete = true;
      state.tour.targetEl = null;
      el.hl.hidden = true;
      renderTourPanel();
      syncTourReserve();
      layoutTourFrame();
      updateConnectors();
      return;
    }
    state.tour.index = i;
    state.tour.complete = false;
    var step = tourSteps[i] || {};
    if (step.view && state.views.length && step.view !== state.currentView && findView(step.view)) {
      showView(step.view);
    }

    var next = tourSteps[i + 1];
    if (next && next.view && next.view !== state.currentView) {
      state.tour.waitForView = next.view;
    }

    var target = null;
    if (step.target) {
      target = resolveInActiveView(step.target);
      if (!target) {
        warnOnce('tour-' + i, 'tour step ' + (i + 1) + ' target not found: ' + step.target);
      }
    }
    state.tour.targetEl = target || null;

    if (target && target.scrollIntoView) {
      try { target.scrollIntoView({ block: 'center', inline: 'center' }); } catch (err) { /* ignore */ }
    }
    renderTourPanel();
    syncTourReserve();
    layoutTourFrame();
    updateConnectors();
  }

  function makeTourBtn(act, label, extraClass) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'proto-ui-btn' + (extraClass ? ' ' + extraClass : '');
    b.setAttribute('data-tour', act);
    b.textContent = label;
    return b;
  }

  function renderTourPanel() {
    var panel = el.tourPanel;
    panel.innerHTML = '';

    if (state.tour.complete) {
      var head0 = document.createElement('div');
      head0.className = 'proto-ui-tour-head';
      var step0 = document.createElement('span');
      step0.className = 'proto-ui-tour-step';
      step0.textContent = L.completed;
      head0.appendChild(step0);
      var title0 = document.createElement('div');
      title0.className = 'proto-ui-tour-title';
      title0.textContent = L.tourDone;
      var body0 = document.createElement('div');
      body0.className = 'proto-ui-tour-body';
      body0.textContent = L.tourDoneBody;
      var actions0 = document.createElement('div');
      actions0.className = 'proto-ui-tour-actions';
      actions0.appendChild(makeTourBtn('restart', L.restart, ''));
      actions0.appendChild(makeTourBtn('exit', L.exitTour, ''));
      panel.appendChild(head0);
      panel.appendChild(title0);
      panel.appendChild(body0);
      panel.appendChild(actions0);
      return;
    }

    var step = tourSteps[state.tour.index] || {};
    var total = tourSteps.length;

    var head = document.createElement('div');
    head.className = 'proto-ui-tour-head';
    var label = document.createElement('span');
    label.className = 'proto-ui-tour-step';
    label.textContent = L.step + (state.tour.index + 1) + ' / ' + total;
    var hint = document.createElement('span');
    hint.className = 'proto-ui-tour-hint';
    var needsResult = !!state.tour.waitForView || step.advanceOn === 'protosuccess';
    if (needsResult) {
      hint.textContent = L.resultHint;
    } else if (!state.tour.targetEl) {
      hint.textContent = L.missingTarget;
    } else if ((step.advanceOn || 'click') === 'manual') {
      hint.textContent = L.manualHint;
    } else {
      hint.textContent = L.autoHint;
    }
    head.appendChild(label);
    head.appendChild(hint);

    var title = document.createElement('div');
    title.className = 'proto-ui-tour-title';
    title.textContent = step.title || (L.step + (state.tour.index + 1));

    var body = document.createElement('div');
    body.className = 'proto-ui-tour-body';
    body.textContent = step.body || '';
    if (!step.body) body.hidden = true;

    var actions = document.createElement('div');
    actions.className = 'proto-ui-tour-actions';
    var prev = makeTourBtn('prev', L.prev, '');
    if (state.tour.index === 0) prev.disabled = true;
    actions.appendChild(prev);
    var next = makeTourBtn('next', state.tour.index === total - 1 ? L.finish : L.next, 'proto-ui-btn-primary');
    next.disabled = needsResult;
    actions.appendChild(next);
    actions.appendChild(makeTourBtn('exit', L.exitTour, ''));

    panel.appendChild(head);
    panel.appendChild(title);
    panel.appendChild(body);
    panel.appendChild(actions);
  }

  function onTourPanelClick(ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-tour]') : null;
    if (!btn || btn.disabled) { return; }
    var act = btn.getAttribute('data-tour');
    if (act === 'prev') showTourStep(state.tour.index - 1);
    else if (act === 'next') showTourStep(state.tour.index + 1);
    else if (act === 'restart') showTourStep(0);
    else if (act === 'exit') exitTour();
  }

  function handleTourAction(type, ev) {
    if (!state.tour.active || state.tour.complete || state.tour.waitForView) { return; }
    var step = tourSteps[state.tour.index];
    if (!step) return;
    var advanceOn = step.advanceOn || 'click';
    if (advanceOn === 'manual' || advanceOn !== type) return;
    var target = state.tour.targetEl;
    if (!target || !target.isConnected) return;
    var t = ev.target;
    // Only submit originates on an ancestor of the annotated control.
    var fromForm = type === 'submit' && t.contains(target) && (!ev.submitter || target.contains(ev.submitter));
    if (!target.contains(t) && !fromForm) { return; }
    var expected = state.tour.index;
    window.setTimeout(function () {
      if (!state.tour.active || state.tour.complete) return;
      if (state.tour.index !== expected) return;
      showTourStep(expected + 1);
    }, 0);
  }

  function exitTour(skipRefresh) {
    if (!state.tour.active) return;
    state.tour.active = false;
    state.tour.complete = false;
    state.tour.targetEl = null;
    state.tour.index = 0;
    el.overlay.classList.remove('proto-ui-touring');
    el.tourPanel.hidden = true;
    el.tourBtn.disabled = false;
    el.hl.hidden = true;
    el.hl.classList.remove('proto-ui-hl-tour');
    el.overlay.style.removeProperty('--proto-tour-reserve');
    if (!skipRefresh) {
      refreshAnnotations();
      updateConnectors();
    }
  }

  /* ---------- keyboard ---------- */

  function onKeyDown(ev) {
    if (ev.altKey && ev.shiftKey && (ev.key === 'A' || ev.key === 'a' || ev.code === 'KeyA')) {
      if (isEditable(ev.target)) return;
      ev.preventDefault();
      if (state.annotationMode) exitAnnotation();
      else enterAnnotation();
      return;
    }
    if (ev.key === 'Escape' || ev.key === 'Esc') {
      if (!state.annotationMode) return;
      if (isEditable(ev.target) && !state.tour.active) return;
      if (state.tour.active) { exitTour(); return; }
      if (!el.index.hidden) { closeIndex(); return; }
      if (state.layout.selected !== -1) { clearSelection(); return; }
      exitAnnotation();
    }
  }

  /* ---------- public API & bootstrap ---------- */

  window.ProtoUI = {
    __protoUi: true,
    show: function (id) { showView(id); },
    getView: function () { return state.currentView; },
    enterAnnotations: enterAnnotation,
    exitAnnotations: exitAnnotation,
    startTour: function () {
      if (!state.annotationMode) enterAnnotation();
      startTour();
    }
  };

  if (document.getElementById('proto-app')) {
    init();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
