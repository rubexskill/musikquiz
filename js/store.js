// Speicher: kleine Dinge sofort in localStorage, große Listen in IndexedDB.
// Alle Namen beginnen mit „jahrgang“, weil sich alle GitHub-Pages-Seiten eines Kontos den Speicher teilen.
// So hieß die App bis Version 4. Der Name bleibt hier stehen, sonst wären Playlists, Serie und Anmeldung weg.
const PRE = 'jahrgang.';
const ram = new Map();

export const local = {
  get(k, fallback = null) {
    try { const v = localStorage.getItem(PRE + k); return v === null ? (ram.get(k) ?? fallback) : JSON.parse(v); } catch { return ram.get(k) ?? fallback; }
  },
  set(k, v) { ram.set(k, v); try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch { return false; /* Speicher voll: läuft im Arbeitsspeicher weiter */ } },
  del(k) { ram.delete(k); try { localStorage.removeItem(PRE + k); } catch { /* egal */ } },
  wipe() { ram.clear(); try { Object.keys(localStorage).filter((k) => k.startsWith(PRE)).forEach((k) => localStorage.removeItem(k)); } catch { /* egal */ } },
};

const STORES = { tracks: 'id', years: 'k', fixes: 'k', sets: 'id', history: 'at', artists: 'id', keys: 'id', lists: 'id', meta: 'id' };
const mem = Object.fromEntries(Object.keys(STORES).map((s) => [s, new Map()]));
let opening = null;

const openOnce = () => new Promise((ok, no) => {
  // Safari lässt das Öffnen nach einem Kaltstart selten hängen: dann neu versuchen.
  const t = setTimeout(() => no(new Error('IndexedDB antwortet nicht')), 2500);
  const r = indexedDB.open('jahrgang', 2);
  r.onupgradeneeded = () => { for (const [s, keyPath] of Object.entries(STORES)) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath }); };
  r.onsuccess = () => {
    clearTimeout(t);
    r.result.onclose = r.result.onversionchange = () => { r.result.close(); opening = null; };
    ok(r.result);
  };
  r.onerror = () => { clearTimeout(t); no(r.error); };
});
export const health = { ok: true };
const open = () => (opening ??= openOnce().catch(openOnce).catch(openOnce).catch(() => { health.ok = false; return null; }));

const tx = async (store, mode, work) => {
  for (let i = 0; i < 2; i++) {
    const d = await open();
    if (!d) return undefined;
    try {
      return await new Promise((ok, no) => {
        const t = d.transaction(store, mode); const req = work(t.objectStore(store));
        t.oncomplete = () => ok(req?.result); t.onerror = t.onabort = () => no(t.error);
      });
    } catch (e) { if (i) { console.warn('Speicher', e); return undefined; } opening = null; }
  }
};

export const db = {
  async all(s) { return (await tx(s, 'readonly', (o) => o.getAll())) ?? [...mem[s].values()]; },
  async get(s, k) { return (await tx(s, 'readonly', (o) => o.get(k))) ?? mem[s].get(k); },
  async put(s, v) { mem[s].set(v[STORES[s]], v); await tx(s, 'readwrite', (o) => o.put(v)); },
  async putAll(s, list) { for (const v of list) mem[s].set(v[STORES[s]], v); await tx(s, 'readwrite', (o) => { for (const v of list) o.put(v); }); },
  async del(s, k) { mem[s].delete(k); await tx(s, 'readwrite', (o) => o.delete(k)); },
  async clear(s) { mem[s].clear(); await tx(s, 'readwrite', (o) => o.clear()); },
  async wipe() { for (const s of Object.keys(STORES)) await db.clear(s); },
};
