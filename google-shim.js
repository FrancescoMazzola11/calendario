/* Adattatore standalone: fornisce a index.html le stesse API che offre claude.ai
 * (claude.use("mcp") per Google Calendar e claude.use("db") per lo stato), ma
 * parlando direttamente con le API Google.
 *   - Calendario: Google Calendar API (calendario principale)
 *   - Stato (target, +1, tema): file privato nella cartella nascosta dell'app su Google Drive
 * Il token vive solo in memoria. Nessun dato lascia il browser verso altri server. */
(function () {
  "use strict";
  var CID = (window.APP_CONFIG && window.APP_CONFIG.googleClientId) || "";
  var SCOPES = "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/drive.appdata";
  var TZ = (Intl.DateTimeFormat().resolvedOptions().timeZone) || "Europe/Rome";
  var STATE_FILE = "calendario-state.json";
  var FLAG = "gcal.signedin";

  var token = null, expiresAt = 0, signed = false;
  var gisPromise = null, tokenClient = null, pending = null, tokenPromise = null;
  var watchers = [], authListeners = [];
  var stateFileId = null, lastStateJson = null, dbSubs = [], dbTimer = null;

  function err(code, message) { return { code: code, message: message || code }; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- autenticazione (Google Identity Services, token model) ---------- */
  function loadGis() {
    if (gisPromise) return gisPromise;
    gisPromise = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { gisPromise = null; rej(err("server_unavailable", "Impossibile caricare l'accesso Google")); };
      document.head.appendChild(s);
    });
    return gisPromise;
  }
  function setSigned(v) {
    if (signed === v) return;
    signed = v; lsSet(FLAG, v ? "1" : null);
    authListeners.forEach(function (f) { try { f(v); } catch (e) {} });
    if (v) { refreshAll(); dbRefresh(); startDbPoll(); } else { stopDbPoll(); }
  }
  function requestToken(prompt) {
    if (!CID) return Promise.reject(err("server_not_connected", "ID client Google mancante"));
    if (tokenPromise) return tokenPromise;
    tokenPromise = loadGis().then(function () {
      return new Promise(function (res, rej) {
        pending = { res: res, rej: rej };
        if (!tokenClient) {
          tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: CID, scope: SCOPES,
            callback: function (r) {
              var p = pending; pending = null; if (!p) return;
              if (!r || r.error) { p.rej(err("needs_reauth", r && r.error)); return; }
              token = r.access_token; expiresAt = Date.now() + ((r.expires_in || 3600) - 60) * 1000;
              setSigned(true); p.res(token);
            },
            error_callback: function (e) { var p = pending; pending = null; if (p) p.rej(err("needs_reauth", e && e.type)); }
          });
        }
        tokenClient.requestAccessToken({ prompt: prompt });
      });
    }).then(function (t) { tokenPromise = null; return t; }, function (e) { tokenPromise = null; throw e; });
    return tokenPromise;
  }
  function getToken() {
    if (!CID) return Promise.reject(err("server_not_connected", "ID client Google mancante"));
    if (token && Date.now() < expiresAt) return Promise.resolve(token);
    if (signed || lsGet(FLAG) === "1") return requestToken("").catch(function (e) { setSigned(false); throw e; });
    return Promise.reject(err("needs_reauth", "Accedi con Google"));
  }
  async function api(url, opts) {
    var t = await getToken();
    var o = opts || {}; var headers = Object.assign({ Authorization: "Bearer " + t }, o.headers || {});
    var r;
    try { r = await fetch(url, Object.assign({}, o, { headers: headers })); }
    catch (e) { throw err("server_unavailable", "Rete non raggiungibile"); }
    if (r.status === 401) { token = null; expiresAt = 0; throw err("needs_reauth", "Sessione scaduta"); }
    if (r.status === 429 || r.status >= 500) throw err("server_unavailable", "Servizio Google momentaneamente non disponibile (" + r.status + ")");
    if (!r.ok) {
      var msg = ""; try { var j = await r.json(); msg = j && j.error && (j.error.message || j.error.status) || ""; } catch (e) {}
      throw err("tool_error", msg || ("Errore " + r.status));
    }
    if (r.status === 204) return null;
    var ct = r.headers.get("content-type") || "";
    return ct.indexOf("json") >= 0 ? r.json() : r.text();
  }

  /* ---------- Google Calendar (stessa forma di claude.use("mcp")) ---------- */
  function toRFC(s) { return /(Z|[+-]\d\d:\d\d)$/.test(s) ? s : new Date(s).toISOString(); }
  var MAX_PAGES = 20;
  async function listEvents(input) {
    var q = new URLSearchParams({ singleEvents: "true", orderBy: "startTime", maxResults: "250", timeMin: toRFC(input.startTime), timeMax: toRFC(input.endTime) });
    var items = [], page = null, truncated = false;
    /* tetto di sicurezza: 20 pagine da 250 = 5000 eventi (prima 4 pagine = 1000); se superato, payload.truncated = true */
    for (var i = 0; i < MAX_PAGES; i++) {
      if (page) q.set("pageToken", page);
      var r = await api("https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(input.calendarId || "primary") + "/events?" + q.toString());
      items = items.concat((r && r.items) || []);
      page = r && r.nextPageToken; if (!page) break;
      if (i === MAX_PAGES - 1) truncated = true;
    }
    return truncated ? { events: items, truncated: true } : { events: items };
  }
  async function createEvent(a) {
    if (!a || !a.summary || !a.startTime || !a.endTime) throw err("bad_request", "Titolo e orari obbligatori");
    var body = { summary: a.summary };
    if (a.description) body.description = a.description;
    if (a.allDay) { body.start = { date: a.startTime.slice(0, 10) }; body.end = { date: a.endTime.slice(0, 10) }; }
    else { body.start = { dateTime: a.startTime, timeZone: TZ }; body.end = { dateTime: a.endTime, timeZone: TZ }; }
    return api("https://www.googleapis.com/calendar/v3/calendars/primary/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }
  function runWatcher(w) {
    return listEvents(w.input).then(function (payload) {
      w.handler({ type: "data", result: { payload: payload, content: [] } });
    }, function (e) { w.handler({ type: "error", error: e && e.code ? e : err("upstream_error", String(e)) }); });
  }
  function refreshAll() { watchers.forEach(runWatcher); }
  setInterval(function () { if (signed && !document.hidden) refreshAll(); }, 300000);
  var mcp = {
    watchTool: function (server, tool, input, handler) {
      if (tool !== "list_events") { Promise.resolve().then(function () { handler({ type: "error", error: err("bad_request", "Tool non supportato") }); }); return function () {}; }
      var w = { input: input, handler: handler }; watchers.push(w);
      Promise.resolve().then(function () { if (watchers.indexOf(w) >= 0) runWatcher(w); });
      return function () { var i = watchers.indexOf(w); if (i >= 0) watchers.splice(i, 1); };
    },
    callTool: function (server, tool, input) {
      if (tool === "create_event") return createEvent(input).then(function (ev) { return { payload: ev, content: [] }; });
      if (tool === "list_calendars") return api("https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250").then(function (r) { return { payload: { calendars: (r && r.items) || [] }, content: [] }; });
      if (tool === "list_events") return listEvents(input).then(function (p) { return { payload: p, content: [] }; });
      return Promise.reject(err("bad_request", "Tool non supportato"));
    },
    invalidate: function () { refreshAll(); return Promise.resolve(); },
    listTools: function () { return Promise.resolve({ servers: [{ server: "Google Calendar", authStatus: signed ? "connected" : "needs_reauth", tools: [] }] }); },
    describeTool: function () { return Promise.reject(err("bad_request")); }
  };

  /* ---------- stato su Drive (stessa forma di claude.use("db").doc("state/main")) ---------- */
  async function findStateFile() {
    if (stateFileId) return stateFileId;
    var q = encodeURIComponent("name='" + STATE_FILE + "'");
    var r = await api("https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id)&q=" + q);
    stateFileId = r && r.files && r.files[0] ? r.files[0].id : null;
    return stateFileId;
  }
  async function readState() {
    var id = await findStateFile(); if (!id) return null;
    var txt = await api("https://www.googleapis.com/drive/v3/files/" + id + "?alt=media");
    return typeof txt === "string" ? txt : JSON.stringify(txt);
  }
  async function writeState(json) {
    var id = await findStateFile();
    if (id) { await api("https://www.googleapis.com/upload/drive/v3/files/" + id + "?uploadType=media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: json }); return; }
    var b = "calbound" + Math.random().toString(36).slice(2);
    var body = "--" + b + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify({ name: STATE_FILE, parents: ["appDataFolder"] }) +
      "\r\n--" + b + "\r\nContent-Type: application/json\r\n\r\n" + json + "\r\n--" + b + "--";
    var r = await api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + b }, body: body });
    stateFileId = r && r.id;
  }
  function snapFrom(json) {
    var exists = json !== null && json !== undefined, data = null;
    if (exists) { try { data = JSON.parse(json); } catch (e) { exists = false; } }
    return { id: "main", exists: exists, data: function () { return exists ? data : undefined; }, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function emitState(json) { var s = snapFrom(json); dbSubs.slice().forEach(function (x) { try { x.next(s); } catch (e) {} }); }
  var firstState = true;
  async function dbRefresh() {
    if (!signed || !dbSubs.length) return;
    try {
      var json = await readState();
      if (firstState || json !== lastStateJson) { firstState = false; lastStateJson = json; emitState(json); }
    } catch (e) { dbSubs.slice().forEach(function (x) { if (x.error && e && e.code && e.code !== "server_unavailable") { try { x.error({ code: "unavailable", message: e.message }); } catch (z) {} } }); }
  }
  function startDbPoll() { stopDbPoll(); dbTimer = setInterval(function () { if (!document.hidden) dbRefresh(); }, 30000); }
  function stopDbPoll() { if (dbTimer) { clearInterval(dbTimer); dbTimer = null; } }
  var db = {
    doc: function (path) {
      if (path !== "state/main") throw new TypeError("Percorso non supportato");
      return {
        set: function (d) {
          var json = JSON.stringify(d);
          return writeState(json).then(function () { lastStateJson = json; }, function (e) { throw { code: "unavailable", message: e && e.message }; });
        },
        onSnapshot: function (next, error) {
          var sub = { next: next, error: error }; dbSubs.push(sub);
          if (signed) { firstState = true; dbRefresh(); }
          return function () { var i = dbSubs.indexOf(sub); if (i >= 0) dbSubs.splice(i, 1); };
        }
      };
    }
  };

  window.gcalSignedIn = function () { return signed; };
  window.gcalSignIn = function () { return requestToken(""); };
  window.claude = { use: function (name) { return Promise.resolve(name === "mcp" ? mcp : name === "db" ? db : null); } };

  /* ---------- interfaccia di accesso ---------- */
  function buildUi() {
    var anchor = document.getElementById("dbstat"); if (!anchor || !anchor.parentNode) return;
    var box = document.createElement("div"); box.id = "gsign"; box.style.cssText = "margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center";
    anchor.parentNode.appendChild(box);
    function render() {
      box.replaceChildren();
      if (!CID) {
        var d = document.createElement("div"); d.className = "status err"; d.style.maxWidth = "60ch";
        d.textContent = "Manca l'ID client Google. Segui il README del progetto (5 minuti), poi inseriscilo in config.js.";
        box.appendChild(d); return;
      }
      if (signed) {
        var o = document.createElement("span"); o.className = "status"; o.textContent = "Google collegato"; box.appendChild(o);
        var b2 = document.createElement("button"); b2.textContent = "Esci"; b2.onclick = function () {
          if (token && window.google && google.accounts && google.accounts.oauth2) { try { google.accounts.oauth2.revoke(token, function () {}); } catch (e) {} }
          token = null; expiresAt = 0; stateFileId = null; lastStateJson = null; firstState = true; setSigned(false);
        }; box.appendChild(b2); return;
      }
      var b = document.createElement("button"); b.id = "gsign-btn"; b.textContent = "Accedi con Google";
      b.style.cssText = "background:var(--accent);color:var(--surface);border-color:var(--accent)";
      b.onclick = function () { b.disabled = true; requestToken("").then(function () {}, function () {}).then(function () { b.disabled = false; }); };
      box.appendChild(b);
    }
    authListeners.push(render); render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buildUi); else buildUi();
  if (CID && lsGet(FLAG) === "1") { setTimeout(function () { requestToken("").catch(function () { setSigned(false); authListeners.forEach(function (f) { f(false); }); }); }, 0); }
})();
