/**
 * Stage confidence monitor.
 *
 * Read-only: it renders the live state pushed by the operator app and never sends
 * commands. Connectivity is restored automatically, and the PIN gate appears when the
 * server requires a new session.
 */
(function () {
  'use strict';

  var els = {
    sourceTitle: document.getElementById('source-title'),
    slideNumber: document.getElementById('slide-number'),
    current: document.getElementById('current'),
    nowBody: document.getElementById('now-body'),
    currentReference: document.getElementById('current-reference'),
    next: document.getElementById('next'),
    nextLabel: document.getElementById('next-label'),
    notes: document.getElementById('notes'),
    banner: document.getElementById('banner'),
    bannerText: document.getElementById('banner-text'),
    screenState: document.getElementById('screen-state'),
    status: document.getElementById('status'),
    clock: document.getElementById('clock'),
    today: document.getElementById('today'),
  };

  var client = null;
  var gate = null;
  var errorTimer = null;
  var bootTimer = null;
  var booting = false;
  var lastState = null;

  function setStatus(kind, text) {
    els.status.className =
      'status' + (kind === 'online' ? ' is-online' : kind === 'offline' ? ' is-offline' : '');
    els.status.textContent = text || (kind === 'online' ? 'Live' : 'Connecting…');
  }

  function showNotice(message) {
    setStatus('offline', 'Notice');
    els.status.title = message;
    window.clearTimeout(errorTimer);
    errorTimer = window.setTimeout(function () {
      setStatus('online', 'Live');
    }, 6000);
  }

  function updateScreenFlag(state) {
    var flags = [];
    if (state.isBlack) flags.push('Projector black');
    if (state.isClear) flags.push('Text cleared');
    if (!state.isLive) flags.push('Idle');

    if (flags.length === 0) {
      els.screenState.hidden = true;
      els.screenState.textContent = '';
      return;
    }
    els.screenState.hidden = false;
    els.screenState.textContent = flags.join(' · ');
    els.screenState.className = 'badge' + (state.isBlack ? ' is-live' : '');
  }

  /**
   * Shrink a text block until it fits its panel. Long verses stay readable on any
   * screen instead of overflowing or leaving one orphaned word on a line.
   */
  function fitText(element, container, maxSize, minSize) {
    var size = maxSize;
    element.style.fontSize = size + 'px';
    while (size > minSize && container.scrollHeight > container.clientHeight + 1) {
      size -= 2;
      element.style.fontSize = size + 'px';
    }
  }

  function widestLine(text) {
    var lines = String(text || '').split('\n');
    var widest = 1;
    for (var i = 0; i < lines.length; i += 1) {
      if (lines[i].length > widest) widest = lines[i].length;
    }
    return widest;
  }

  function fitPanels() {
    if (!lastState) return;
    // Start from a size where the longest lyric line almost fills the panel width, then
    // shrink further only if the stanza still does not fit vertically.
    var mainWidth = els.current.clientWidth;
    var nextWidth = els.next.clientWidth;
    var mainMax = Math.round(
      Math.min(72, Math.max(26, mainWidth / (widestLine(els.current.textContent) * 0.52))),
    );
    var nextMax = Math.round(
      Math.min(34, Math.max(14, nextWidth / (widestLine(els.next.textContent) * 0.55))),
    );
    fitText(els.current, els.nowBody, mainMax, 18);
    fitText(els.next, els.next, nextMax, 12);
  }

  function render(state) {
    lastState = state;
    var slides = Array.isArray(state.slides) ? state.slides : [];
    var index = typeof state.index === 'number' ? state.index : 0;
    var current = index >= 0 && index < slides.length ? slides[index] : null;
    var next = index + 1 < slides.length ? slides[index + 1] : null;

    els.sourceTitle.textContent = state.sourceTitle || 'No content loaded';
    els.slideNumber.textContent = slides.length ? index + 1 + ' / ' + slides.length : '—';

    els.current.textContent = current
      ? current.text || ''
      : state.isLive
        ? '—'
        : 'Nothing on screen yet';

    els.currentReference.textContent = current && current.reference ? current.reference : '';

    els.next.textContent = next ? next.text || '' : 'End of presentation';
    if (next && next.label) {
      els.nextLabel.hidden = false;
      els.nextLabel.textContent = next.label;
    } else {
      els.nextLabel.hidden = true;
      els.nextLabel.textContent = '';
    }

    els.notes.textContent = state.stageNotes || '—';

    var hasAlert = Boolean(state.stageMessage);
    els.banner.hidden = !hasAlert;
    els.bannerText.textContent = state.stageMessage || '';

    updateScreenFlag(state);
    window.requestAnimationFrame(fitPanels);
  }

  function handleConnection(kind, message) {
    if (kind === 'online') setStatus('online', 'Live');
    else setStatus('offline', message || 'Reconnecting…');
  }

  function handleAuthRequired() {
    setStatus('offline', 'Locked');
    if (gate) gate.show('A new session is needed. Enter the PIN to reconnect.');
  }

  function connect() {
    setStatus('connecting', 'Connecting…');
    // One client for the lifetime of the page; it owns its socket and its listeners.
    if (!client) {
      client = WC.createClient({
        role: 'stage',
        onState: render,
        onConnection: handleConnection,
        onAuthRequired: handleAuthRequired,
        onError: showNotice,
      });
    }
    client.connect();
  }

  function startClock() {
    var tick = function () {
      var now = new Date();
      els.clock.textContent = WC.formatTime(now);
      els.today.textContent = WC.formatDate(now);
    };
    tick();
    window.setInterval(tick, 1000);
  }

  function boot() {
    // A retry must never run alongside another attempt: that would open two sockets.
    if (booting) return;
    booting = true;
    window.clearTimeout(bootTimer);
    setStatus('connecting', 'Connecting…');

    WC.status()
      .then(function (status) {
        booting = false;
        if (WC.token.get()) {
          gate.hide();
          connect();
          return null;
        }
        if (status.requiresPin) {
          gate.show('');
          return null;
        }
        // No PIN required: trade nothing for a session token so the monitor is read-only
        // but still authenticated like every other client.
        return WC.signIn('').then(function () {
          gate.hide();
          connect();
        });
      })
      .catch(function (error) {
        booting = false;
        setStatus('offline', 'Server unreachable');
        console.warn('WorshipCastBGC: the stage monitor could not reach the server.', error);
        bootTimer = window.setTimeout(boot, 5000);
      });
  }

  window.addEventListener('resize', function () {
    window.requestAnimationFrame(fitPanels);
  });

  function start() {
    // The gate and the client are created exactly once. Rebuilding either on a retry
    // would stack submit handlers and leave old sockets connected.
    gate = WC.createGate({ onSignedIn: connect });
    startClock();
    boot();
  }

  start();
})();
