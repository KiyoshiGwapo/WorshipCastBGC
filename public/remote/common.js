/**
 * Shared browser helpers for the LAN pages (stage monitor + remote control).
 *
 * These pages are served by the Express server running inside Electron. They must
 * work on a phone connected only to the church Wi-Fi: plain script, no bundles, no
 * external libraries, no internet access.
 *
 * Responsibilities:
 *  - keep the session token issued by POST /api/session
 *  - open and maintain the WebSocket connection (/ws?role=…, token as subprotocol)
 *  - send validated commands and receive live state
 *  - render the PIN gate when the operator requires a PIN
 */
(function (window) {
  'use strict';

  var TOKEN_KEY = 'worshipcast.session-token';

  /** Small helper object shared by stage.js and remote.js. */
  var WC = {};

  /** What this page signs in as. remote.js changes it; a session cannot change role. */
  WC.role = 'stage';

  // One token per role: a tab that was a stage monitor signs in again to be a remote.
  function tokenKey() {
    return TOKEN_KEY + '.' + WC.role;
  }

  function readStorage() {
    try {
      return window.sessionStorage;
    } catch (error) {
      // Private browsing modes can block storage; the pages still work, they simply
      // ask for the PIN again after a reload.
      console.warn('WorshipCastBGC: session storage is unavailable.', error);
      return null;
    }
  }

  WC.token = {
    get: function () {
      var storage = readStorage();
      return storage ? storage.getItem(tokenKey()) || '' : '';
    },
    set: function (token) {
      var storage = readStorage();
      if (storage) storage.setItem(tokenKey(), token);
    },
    clear: function () {
      var storage = readStorage();
      if (storage) storage.removeItem(tokenKey());
    },
  };

  /** JSON request against the local server. Rejects with the server's message. */
  WC.request = function (path, options) {
    var settings = options || {};
    var headers = {};
    if (settings.body) headers['Content-Type'] = 'application/json';
    if (settings.token) headers.Authorization = 'Bearer ' + settings.token;
    return window
      .fetch(path, {
        method: settings.method || 'GET',
        headers: headers,
        body: settings.body ? JSON.stringify(settings.body) : undefined,
        cache: 'no-store',
        credentials: 'same-origin',
      })
      .then(function (response) {
        return response
          .json()
          .catch(function (error) {
            console.warn('WorshipCastBGC: the server did not return JSON.', error);
            return {};
          })
          .then(function (body) {
            if (!response.ok) {
              var failure = new Error(
                body.error || 'The server rejected the request (' + response.status + ').',
              );
              failure.status = response.status;
              throw failure;
            }
            return body;
          });
      })
      .catch(function (error) {
        if (error instanceof Error && error.status) throw error;
        throw new Error('The local server could not be reached. Check the Wi-Fi connection.');
      });
  };

  WC.status = function () {
    return WC.request('/api/status');
  };

  /** Exchange the PIN (or nothing when no PIN is required) for a session token. */
  WC.signIn = function (pin) {
    return WC.request('/api/session', {
      method: 'POST',
      body: { pin: pin || '', role: WC.role },
    }).then(function (body) {
      if (!body.token) throw new Error('The server did not issue a session token.');
      WC.token.set(body.token);
      return body.token;
    });
  };

  /**
   * True only when the server says the saved session is no longer valid. A server that
   * cannot be reached says nothing about the session, so that is false.
   */
  WC.sessionRejected = function () {
    return WC.request('/api/state', { token: WC.token.get() })
      .then(function () {
        return false;
      })
      .catch(function (error) {
        return error.status === 401;
      });
  };

  WC.formatTime = function (date) {
    var hours = date.getHours();
    var minutes = date.getMinutes();
    return (hours < 10 ? '0' : '') + hours + ':' + (minutes < 10 ? '0' : '') + minutes;
  };

  WC.formatDate = function (date) {
    return date.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  /** Collapse a slide's text into one short line for previews. */
  WC.firstLine = function (text, maxLength) {
    var single = (text || '').replace(/\s+/g, ' ').trim();
    if (single.length <= maxLength) return single;
    return single.slice(0, Math.max(0, maxLength - 1)) + '…';
  };

  /**
   * WebSocket client for this page.
   *
   * The role comes from WC.role.
   * options: { onState, onConnection, onError, onAuthRequired }
   * Returns { command, reconnect, close }.
   */
  WC.createClient = function (options) {
    var handlers = options || {};
    var socket = null;
    var retryDelay = 1000;
    var retryTimer = null;
    var pingTimer = null;
    var opened = false;
    var stopped = false;

    function clearTimers() {
      if (retryTimer) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (pingTimer) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
    }

    function socketUrl() {
      var protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return protocol + '//' + window.location.host + '/ws?role=' + encodeURIComponent(WC.role);
    }

    function send(message) {
      if (socket && socket.readyState === 1) socket.send(JSON.stringify(message));
    }

    function scheduleReconnect() {
      if (stopped) return;
      clearTimers();
      retryTimer = window.setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 10000);
    }

    /** Get a new session after the server refused the saved one. */
    function renewSession() {
      WC.token.clear();
      // The server may not need a PIN at all: in that case renew silently instead of
      // interrupting the operator with a PIN prompt they cannot satisfy.
      WC.status()
        .then(function (status) {
          if (status.requiresPin) {
            if (handlers.onAuthRequired) handlers.onAuthRequired();
            return null;
          }
          return WC.signIn('').then(function () {
            connect();
          });
        })
        .catch(function (error) {
          console.warn('WorshipCastBGC: could not renew the session.', error);
          if (handlers.onAuthRequired) handlers.onAuthRequired();
        });
    }

    function handleMessage(event) {
      var message;
      try {
        message = JSON.parse(event.data);
      } catch (error) {
        console.warn('WorshipCastBGC: received a malformed message.', error);
        return;
      }
      if (message.type === 'welcome' || message.type === 'live-state') {
        if (handlers.onState) handlers.onState(message.state);
      } else if (message.type === 'error') {
        if (handlers.onError) handlers.onError(message.message);
      }
    }

    function connect() {
      if (stopped) return;
      // Never open a second socket while one is connecting or already open.
      if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;
      if (!WC.token.get()) {
        if (handlers.onAuthRequired) handlers.onAuthRequired();
        return;
      }

      clearTimers();
      opened = false;

      try {
        socket = new WebSocket(socketUrl(), ['worshipcast', WC.token.get()]);
      } catch (error) {
        console.warn('WorshipCastBGC: could not open the live connection.', error);
        if (handlers.onConnection) handlers.onConnection('offline', 'Could not connect');
        scheduleReconnect();
        return;
      }

      socket.onopen = function () {
        opened = true;
        retryDelay = 1000;
        if (handlers.onConnection) handlers.onConnection('online', '');
        pingTimer = window.setInterval(function () {
          send({ type: 'ping' });
        }, 20000);
      };

      socket.onmessage = handleMessage;

      socket.onerror = function () {
        // The close handler runs right after this and takes care of recovery.
      };

      socket.onclose = function () {
        socket = null;
        clearTimers();
        if (handlers.onConnection) handlers.onConnection('offline', 'Reconnecting…');
        if (stopped) return;

        if (opened) {
          scheduleReconnect();
          return;
        }

        // A browser hides why a socket never opened, so ask the server: the session may
        // have expired or the PIN may have changed. Otherwise the Wi-Fi or server is away.
        WC.sessionRejected().then(function (rejected) {
          if (stopped || socket) return;
          if (rejected) renewSession();
          else scheduleReconnect();
        });
      };
    }

    function command(name, payload) {
      var message = { type: 'command', command: name };
      if (payload && typeof payload.value === 'number') message.value = payload.value;
      if (payload && typeof payload.text === 'string') message.text = payload.text;
      send(message);
    }

    function handleOnline() {
      if (!socket) connect();
    }

    function handleVisibilityChange() {
      if (!document.hidden && !socket) connect();
    }

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return {
      /** Open the socket. Called by the page once a session token exists. */
      connect: function () {
        retryDelay = 1000;
        connect();
      },
      command: command,
      close: function () {
        stopped = true;
        clearTimers();
        // Listeners belong to this client only; leaving them behind would stack up with
        // every reconnection the page makes.
        window.removeEventListener('online', handleOnline);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (socket) socket.close();
        socket = null;
      },
    };
  };

  /**
   * The PIN gate shared by both pages.
   * Expects the markup with ids gate, gate-form, gate-pin, gate-submit, gate-message.
   */
  WC.createGate = function (options) {
    var settings = options || {};
    var gate = document.getElementById('gate');
    var form = document.getElementById('gate-form');
    var input = document.getElementById('gate-pin');
    var submit = document.getElementById('gate-submit');
    var message = document.getElementById('gate-message');

    if (!gate || !form || !input || !submit || !message) {
      console.warn('WorshipCastBGC: the PIN gate markup is missing.');
      return { show: function () {}, hide: function () {} };
    }

    function setBusy(busy) {
      submit.disabled = busy;
      submit.textContent = busy ? 'Checking…' : 'Unlock';
    }

    function show(text) {
      gate.classList.add('is-open');
      message.textContent = text || '';
      input.value = '';
      setBusy(false);
      window.setTimeout(function () {
        input.focus();
      }, 60);
    }

    function hide() {
      gate.classList.remove('is-open');
      message.textContent = '';
      // Reset the button so the gate is usable again if the session later expires.
      setBusy(false);
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      setBusy(true);
      message.textContent = '';
      WC.signIn(input.value.trim())
        .then(function () {
          hide();
          if (settings.onSignedIn) settings.onSignedIn();
        })
        .catch(function (error) {
          setBusy(false);
          message.textContent = error && error.message ? error.message : 'That PIN is not correct.';
          input.select();
        });
    });

    return { show: show, hide: hide };
  };

  window.WC = WC;
})(window);
