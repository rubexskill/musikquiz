// Die Verbindung zwischen iPad und Handys im Party-Modus.
// Beide reden nicht direkt miteinander, sondern über öffentliche Vermittler (MQTT über WebSocket). Das braucht kein Konto und keinen
// eigenen Server und geht auch, wenn ein Handy im Mobilfunk ist. Es laufen immer alle drei gleichzeitig: Solange einer erreichbar ist,
// klappt es. Die Vermittler sehen nur Zeichensalat: Jede Nachricht ist mit dem Code aus dem QR-Code verschlüsselt (AES-GCM), und
// nichts wird dort gespeichert (kein „retain“).
export const RELAYS = [
  { url: 'wss://broker.emqx.io:8084/mqtt' },
  { url: 'wss://test.mosquitto.org:8081/mqtt' },
  { url: 'wss://public.cloud.shiftr.io/', user: 'public', pass: 'public' },
];

// ---- Der Code der Runde: acht Zeichen ohne leicht verwechselbare ----
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((n) => ABC[n % 32]).join('');
export const cleanCode = (s) => { const c = String(s ?? '').toUpperCase().replace(/0/g, 'O').replace(/1/g, 'I').replace(/[^A-Z0-9]/g, ''); return c.length === 8 && [...c].every((x) => ABC.includes(x)) ? c : ''; };
export const showCode = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;

const bytes = (s) => new TextEncoder().encode(s), text = (b) => new TextDecoder().decode(b);
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const secrets = async (code) => {
  const base = await crypto.subtle.importKey('raw', bytes(code), 'PBKDF2', false, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('music-party-1'), iterations: 150000 }, base, 384));
  return { key: await crypto.subtle.importKey('raw', raw.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), room: hex(raw.slice(32)) };
};
const seal = async (key, obj) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(JSON.stringify(obj)))), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; };
const unseal = async (key, b) => JSON.parse(text(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))));

// ---- MQTT 3.1.1, nur was wir brauchen: anmelden, abonnieren, senden, lebendig bleiben ----
const word = (s) => { const b = typeof s === 'string' ? bytes(s) : s; return [b.length >> 8, b.length & 255, ...b]; };
const pack = (type, ...parts) => { const body = parts.flatMap((p) => [...p]), len = []; let n = body.length; do { len.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return new Uint8Array([type, ...len, ...body]); };
export const mqtt = {
  connect: (id, user, pass, alive) => pack(0x10, word('MQTT'), [4, 2 | (user ? 0xc0 : 0), alive >> 8, alive & 255], word(id), user ? word(user) : [], user ? word(pass) : []),
  subscribe: (topic) => pack(0x82, [0, 1], word(topic), [0]),
  publish: (topic, body) => pack(0x30, word(topic), body),
  ping: () => new Uint8Array([0xc0, 0]),
  // Zerlegt, was ankam. Gibt die Pakete und den angefangenen Rest zurück.
  read: (buf) => {
    const out = []; let at = 0;
    for (;;) {
      let len = 0, mul = 1, p = at + 1, b;
      do { if (p >= buf.length) return { out, rest: buf.slice(at) }; b = buf[p++]; len += (b & 127) * mul; mul *= 128; } while (b & 128);
      if (p + len > buf.length) return { out, rest: buf.slice(at) };
      const body = buf.slice(p, p + len), type = buf[at] >> 4, qos = (buf[at] >> 1) & 3; at = p + len;
      if (type === 3) { const n = body[0] * 256 + body[1]; out.push({ type, topic: text(body.slice(2, 2 + n)), body: body.slice(2 + n + (qos ? 2 : 0)) }); } else out.push({ type, body });
    }
  },
};

// Eine Leitung zu einem Vermittler. Reißt sie ab, verbindet sie sich von selbst neu.
const ALIVE = 30;
const wire = ({ url, user, pass }, topic, { onData, onChange }) => {
  let ws = null, up = false, gone = false, tries = 0, again = 0, ping = 0, late = 0, rest = new Uint8Array();
  const set = (v) => { if (up !== v) { up = v; onChange(); } };
  const drop = () => { clearInterval(ping); clearTimeout(late); const w = ws; ws = null; if (w) { w.onopen = w.onclose = w.onerror = w.onmessage = null; try { w.close(); } catch { /* schon zu */ } } set(false); };
  const retry = () => { drop(); if (gone) return; clearTimeout(again); again = setTimeout(open, Math.min(15000, 600 * 2 ** tries++) * (0.8 + Math.random() * 0.4)); };
  const open = () => {
    if (gone || ws) return; clearTimeout(again); rest = new Uint8Array();
    try { ws = new WebSocket(url, 'mqtt'); } catch { return retry(); }
    ws.binaryType = 'arraybuffer'; late = setTimeout(retry, 9000);
    ws.onopen = () => ws.send(mqtt.connect(`m${hex(crypto.getRandomValues(new Uint8Array(10)))}`, user, pass, ALIVE));
    ws.onclose = ws.onerror = retry;
    ws.onmessage = (e) => {
      const got = new Uint8Array(e.data), all = new Uint8Array(rest.length + got.length); all.set(rest); all.set(got, rest.length);
      const r = mqtt.read(all); rest = r.rest;
      for (const m of r.out) {
        if (m.type === 2) { if (m.body[1]) return retry(); ws.send(mqtt.subscribe(topic)); }
        else if (m.type === 9) { clearTimeout(late); tries = 0; set(true); let quiet = 0; ping = setInterval(() => { if (quiet++ > 1) return retry(); try { ws.send(mqtt.ping()); } catch { retry(); } }, ALIVE * 400); ws.onpong = () => { quiet = 0; clearTimeout(late); }; }
        else if (m.type === 13) ws.onpong?.();
        else if (m.type === 3) onData(m.body);
      }
    };
  };
  open();
  return { get up() { return up; }, send: (to, body) => { if (up) try { ws.send(mqtt.publish(to, body)); } catch { retry(); } }, // Nach einer Pause wirkt eine Leitung oft noch offen, ist aber tot. Antwortet der Vermittler nicht gleich, wird neu verbunden.
    wake: () => { tries = 0; if (!up) { drop(); open(); } else { try { ws.send(mqtt.ping()); } catch { return retry(); } clearTimeout(late); late = setTimeout(retry, 3500); } }, close: () => { gone = true; clearTimeout(again); drop(); } };
};

// role: „h“ (iPad) oder „g“ (Handy). Das iPad hört alle Handys, die Handys hören das iPad.
// onMessage(nachricht, absender) kommt je Nachricht genau einmal, auch wenn sie über mehrere Vermittler eintrifft.
export const link = ({ code, role, me, onMessage, onChange = () => {} }) => {
  let wires = [], key = null, room = '', gone = false, no = 0, line = Promise.resolve(); const seen = new Set(), waiting = [];
  const other = role === 'h' ? 'g' : 'h', count = () => wires.filter((w) => w.up).length;
  const ready = secrets(code).then((s) => {
    if (gone) return; ({ key, room } = s);
    wires = RELAYS.map((r) => wire(r, `music/${room}/${other}`, { onChange: () => { if (gone) return; onChange(count()); if (count()) waiting.splice(0).forEach(send); }, onData: async (b) => {
      let m; try { m = await unseal(key, b); } catch { return; } // fremd oder kaputt
      if (gone || seen.has(m.i)) return; seen.add(m.i); if (seen.size > 600) seen.delete(seen.values().next().value);
      onMessage(m.b, m.f);
    } }));
  });
  // Ohne Leitung warten höchstens die letzten Nachrichten. Der Reihe nach verschlüsseln, damit keine die andere überholt.
  const send = (b) => { if (gone) return; if (!count()) { waiting.push(b); if (waiting.length > 6) waiting.shift(); return; } line = line.then(async () => { const data = await seal(key, { i: `${me}.${(no += 1)}.${Math.random().toString(36).slice(2, 6)}`, f: me, b }); wires.forEach((w) => w.send(`music/${room}/${role}`, data)); }).catch(() => {}); };
  const wake = () => { if (document.visibilityState === 'visible') wires.forEach((w) => w.wake()); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);
  return { send, ready, get up() { return count(); }, close: async () => { await line; gone = true; document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('pageshow', wake); wires.forEach((w) => w.close()); } };
};
