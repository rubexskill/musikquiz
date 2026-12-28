// Speicher: kleine, wichtige Dinge synchron in localStorage (Spielstand überlebt
// sofortiges Beenden), große Listen in IndexedDB.
const PREFIX = 'zr.';

export const local = {
  get(k, fallback = null) {
    try { const v = localStorage.getItem(PREFIX + k); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(PREFIX + k); } catch { /* egal */ } },
};

const STORES = { sets: 'id', tracks: 'key', years: null, history: 'ts' };
let opening = null;

function open() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    // iOS lässt das Öffnen selten hängen: nach 4 s aufgeben, der nächste Zugriff versucht es neu
    const timer = setTimeout(() => reject(new Error('Speicher antwortet nicht')), 4000);
    const rq = indexedDB.open('zeitrille', 1);
    rq.onupgradeneeded = () => {
      for (const [name, keyPath] of Object.entries(STORES)) {
        if (!rq.result.objectStoreNames.contains(name)) rq.result.createObjectStore(name, keyPath ? { keyPath } : undefined);
      }
    };
    rq.onsuccess = () => {
      clearTimeout(timer);
      rq.result.onclose = () => { opening = null; };
      rq.result.onversionchange = () => { rq.result.close(); opening = null; };
      resolve(rq.result);
    };
    rq.onerror = () => { clearTimeout(timer); reject(rq.error); };
  });
  opening.catch(() => { opening = null; });
  return opening;
}

async function tx(store, mode, fn, again = true) {
  try {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const out = fn(t.objectStore(store));
      t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
      t.onerror = t.onabort = () => reject(t.error);
    });
  } catch (e) {
    // Verbindung kann nach langem Hintergrund weg sein: einmal neu öffnen
    if (!again) throw e;
    opening = null;
    return tx(store, mode, fn, false);
  }
}

export const db = {
  get: (s, k) => tx(s, 'readonly', (o) => o.get(k)),
  all: (s) => tx(s, 'readonly', (o) => o.getAll()),
  put: (s, v, k) => tx(s, 'readwrite', (o) => (k === undefined ? o.put(v) : o.put(v, k))),
  putMany: (s, list) => tx(s, 'readwrite', (o) => { for (const v of list) o.put(v); }),
  del: (s, k) => tx(s, 'readwrite', (o) => o.delete(k)),
  clear: (s) => tx(s, 'readwrite', (o) => o.clear()),
};

export const yearStore = {
  getYear: (k) => db.get('years', k).catch(() => null),
  putYear: (k, v) => db.put('years', v, k),
};
