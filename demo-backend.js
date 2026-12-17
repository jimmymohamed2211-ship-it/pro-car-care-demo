/* =====================================================================
   Pro Car Care — in-browser backend for the static (GitHub Pages) demo.
   Runs the real server.mjs request handler against SQLite compiled to
   WebAssembly (sql.js). Data stays in this browser (IndexedDB).
   Loaded before app.js; app.js is unchanged and still calls /api/*.
   ===================================================================== */
(function () {
  'use strict';

  const IDB_NAME = 'pcc-demo';
  const IDB_KEY = 'db-v2';
  const nativeFetch = window.fetch.bind(window);
  let handler = null;
  let sqlDb = null;

  // ---------- IndexedDB persistence ----------
  function idb() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open(IDB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function idbGet(key) {
    const d = await idb();
    return new Promise((res) => {
      const q = d.transaction('kv').objectStore('kv').get(key);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => res(null);
    });
  }
  async function idbSet(key, val) {
    const d = await idb();
    return new Promise((res) => {
      const tx = d.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(val, key);
      tx.oncomplete = res;
      tx.onerror = res;
    });
  }
  async function idbDel(key) {
    const d = await idb();
    return new Promise((res) => {
      const tx = d.transaction('kv', 'readwrite');
      tx.objectStore('kv').delete(key);
      tx.oncomplete = res;
      tx.onerror = res;
    });
  }

  let saveTimer = null;
  function schedulePersist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { if (sqlDb) idbSet(IDB_KEY, sqlDb.export()); }, 300);
  }

  // ---------- node:sqlite DatabaseSync API on top of sql.js ----------
  const norm = (params) => params.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'bigint' ? Number(v) : v));

  function wrap(db) {
    return {
      exec(sql) { db.exec(sql); },
      prepare(sql) {
        return {
          get(...p) {
            const s = db.prepare(sql);
            try { s.bind(norm(p)); return s.step() ? s.getAsObject() : undefined; } finally { s.free(); }
          },
          all(...p) {
            const s = db.prepare(sql);
            const out = [];
            try { s.bind(norm(p)); while (s.step()) out.push(s.getAsObject()); } finally { s.free(); }
            return out;
          },
          run(...p) {
            db.run(sql, norm(p));
            const changes = db.getRowsModified();
            const id = db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0];
            return { changes, lastInsertRowid: id };
          },
          iterate(...p) { return this.all(...p)[Symbol.iterator](); }
        };
      },
      close() {}
    };
  }

  // ---------- Boot ----------
  async function boot() {
    const SQL = await window.initSqlJs({ locateFile: (f) => 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/' + f });
    let bytes = await idbGet(IDB_KEY);
    if (!bytes) bytes = new Uint8Array(await (await nativeFetch('demo.db')).arrayBuffer());
    sqlDb = new SQL.Database(bytes);
    const db = wrap(sqlDb);
    await window.__pccBootServer(db, (h) => { handler = h; return { listen() {} }; });
    await idbSet(IDB_KEY, sqlDb.export());
  }

  const ready = boot().catch((e) => { console.error('Demo backend failed to start', e); });
  window.__pccReady = ready;

  // ---------- fetch('/api/...') → server handler ----------
  window.fetch = async function (input, init) {
    init = init || {};
    const urlStr = typeof input === 'string' ? input : input.url;
    const u = new URL(urlStr, location.href);
    const idx = u.pathname.indexOf('/api/');
    if (u.origin !== location.origin || idx === -1) return nativeFetch(input, init);

    await ready;
    if (!handler) return new Response(JSON.stringify({ error: 'demo backend unavailable' }), { status: 503 });

    const method = String(init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
    let body = init.body;
    if (body && typeof body !== 'string') body = await new Response(body).text();

    const req = {
      method,
      url: u.pathname.slice(idx) + u.search,
      headers: {},
      async *[Symbol.asyncIterator]() { if (body) yield body; }
    };

    return new Promise((resolve) => {
      let status = 200;
      let headers = {};
      const res = {
        writeHead(s, h) { status = s; headers = h || {}; },
        setHeader(k, v) { headers[k] = v; },
        end(data) {
          resolve(new Response(status === 204 || status === 304 ? null : (data == null ? '' : data), { status, headers }));
          if (method !== 'GET') schedulePersist();
        }
      };
      Promise.resolve(handler(req, res)).catch((e) =>
        resolve(new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { 'content-type': 'application/json' } })));
    });
  };

})();
