/**
 * LAN remote control.
 *
 * Sends validated commands over the WebSocket opened by common.js and renders the live
 * state the operator app broadcasts. Works offline on the local Wi-Fi.
 */
(function () {
  'use strict';

  WC.role = 'remote';

  var els = {
    status: document.getElementById('status'),
    sourceTitle: document.getElementById('source-title'),
    slideCount: document.getElementById('slide-count'),
    currentSurface: document.getElementById('current-surface'),
    currentText: document.getElementById('current-text'),
    nextSurface: document.getElementById('next-surface'),
    nextText: document.getElementById('next-text'),
    prev: document.getElementById('prev'),
    next: document.getElementById('next'),
    black: document.getElementById('black'),
    clear: document.getElementById('clear'),
    restore: document.getElementById('restore'),
    logo: document.getElementById('logo'),
    stop: document.getElementById('stop'),
    slideList: document.getElementById('slide-list'),
    slidesHint: document.getElementById('slides-hint'),
    toast: document.getElementById('toast'),
  };

  var client = null;
  var gate = null;
  var listSignature = '';
  var toastTimer = null;
  var bootTimer = null;
  var booting = false;

  function setStatus(kind, text) {
    els.status.className =
      'status' + (kind === 'online' ? ' is-online' : kind === 'offline' ? ' is-offline' : '');
    els.status.textContent = text || (kind === 'online' ? 'Connected' : 'Connecting…');
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, 3200);
  }

  function paint(surface, textElement, slide) {
    var style = (slide && slide.style) || {};
    surface.style.backgroundColor = style.backgroundColor || '#0b1220';
    surface.style.color = style.color || '#ffffff';
    textElement.style.textAlign = style.align || 'center';
    textElement.style.fontWeight = String(style.fontWeight || 600);
    textElement.textContent = slide ? slide.text || '' : '—';
  }

  function buildSlideList(slides) {
    els.slideList.innerHTML = '';

    if (!slides.length) {
      var empty = document.createElement('li');
      empty.className = 'remote-slide-empty';
      empty.textContent = 'The operator has not loaded anything yet.';
      els.slideList.appendChild(empty);
      els.slidesHint.textContent = 'Nothing loaded';
      return;
    }

    slides.forEach(function (slide, index) {
      var item = document.createElement('li');
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'remote-slide-item';
      button.dataset.index = String(index);

      var number = document.createElement('span');
      number.className = 'remote-slide-index';
      number.textContent = String(index + 1);

      var text = document.createElement('span');
      text.className = 'remote-slide-text';
      text.textContent = WC.firstLine(slide.text || slide.label || 'Slide', 90);

      button.appendChild(number);
      button.appendChild(text);
      button.addEventListener('click', function () {
        if (client) client.command('go-to', { value: index });
      });

      item.appendChild(button);
      els.slideList.appendChild(item);
    });

    els.slidesHint.textContent =
      slides.length + ' slide' + (slides.length === 1 ? '' : 's') + ' · tap to show';
  }

  function highlightCurrent(index) {
    var items = els.slideList.querySelectorAll('.remote-slide-item');
    for (var i = 0; i < items.length; i += 1) {
      var item = items[i];
      var isCurrent = Number(item.dataset.index) === index;
      item.classList.toggle('is-current', isCurrent);
    }
  }

  function render(state) {
    var slides = Array.isArray(state.slides) ? state.slides : [];
    var index = typeof state.index === 'number' ? state.index : 0;
    var current = index >= 0 && index < slides.length ? slides[index] : null;
    var next = index + 1 < slides.length ? slides[index + 1] : null;
    var total = slides.length;

    els.sourceTitle.textContent = state.sourceTitle || 'No content loaded';
    els.slideCount.textContent = total
      ? 'Slide ' + (index + 1) + ' of ' + total + (state.isLive ? '' : ' · standby')
      : 'Waiting for the operator…';

    if (state.isBlack || state.isClear) {
      // Drop the inline slide colours so the "blank" styling is what the operator sees.
      els.currentSurface.style.backgroundColor = '';
      els.currentSurface.style.color = '';
      els.currentText.style.textAlign = '';
      els.currentText.style.fontWeight = '';
      els.currentSurface.classList.add('is-blank');
      els.currentText.textContent = state.isBlack ? 'Projector is black' : 'Text is cleared';
    } else {
      els.currentSurface.classList.remove('is-blank');
      paint(els.currentSurface, els.currentText, current);
    }

    paint(els.nextSurface, els.nextText, next);
    if (!next) els.nextText.textContent = 'End of presentation';

    els.prev.disabled = total === 0 || index <= 0;
    els.next.disabled = total === 0 || index >= total - 1;
    els.black.classList.toggle('is-active', Boolean(state.isBlack));
    els.clear.classList.toggle('is-active', Boolean(state.isClear));
    els.logo.classList.toggle('is-active', Boolean(state.showLogo));
    els.logo.disabled = !state.logoUrl;

    var signature =
      String(state.sourceId || '') +
      '|' +
      total +
      '|' +
      (slides[0] ? slides[0].id : '') +
      '|' +
      (slides[0] ? String(slides[0].text || '').slice(0, 24) : '');

    if (signature !== listSignature) {
      listSignature = signature;
      buildSlideList(slides);
    }
    highlightCurrent(index);
  }

  function handleConnection(kind, message) {
    if (kind === 'online') setStatus('online', 'Connected');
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
        onState: render,
        onConnection: handleConnection,
        onAuthRequired: handleAuthRequired,
        onError: showToast,
      });
    }
    client.connect();
  }

  function bindControls() {
    els.prev.addEventListener('click', function () {
      if (client) client.command('previous');
    });
    els.next.addEventListener('click', function () {
      if (client) client.command('next');
    });
    els.black.addEventListener('click', function () {
      if (client) client.command('black');
    });
    els.clear.addEventListener('click', function () {
      if (client) client.command('clear');
    });
    els.restore.addEventListener('click', function () {
      if (client) client.command('restore');
    });
    els.logo.addEventListener('click', function () {
      if (client) client.command('logo-toggle');
    });
    els.stop.addEventListener('click', function () {
      if (client) client.command('stop');
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight') els.next.click();
      else if (event.key === 'ArrowLeft') els.prev.click();
    });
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
        return WC.signIn('').then(function () {
          gate.hide();
          connect();
        });
      })
      .catch(function (error) {
        booting = false;
        setStatus('offline', 'Server unreachable');
        showToast(error && error.message ? error.message : 'The local server is unreachable.');
        bootTimer = window.setTimeout(boot, 5000);
      });
  }

  function start() {
    // The gate and the client are created exactly once. Rebuilding either on a retry
    // would stack submit handlers and leave old sockets connected.
    gate = WC.createGate({ onSignedIn: connect });
    bindControls();
    boot();
  }

  start();
})();
