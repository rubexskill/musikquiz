// Nachgebauter MQTT-Vermittler für Tests: eine gemeinsame Welt für beliebig viele Seiten, wie die echten im Internet.
// down: Adressen, die gerade nicht antworten. heard: alle Nachrichten, so wie ein Fremder sie sehen würde.
const word = (b, at) => { const n = b[at] * 256 + b[at + 1]; return [b.subarray(at + 2, at + 2 + n), at + 2 + n]; };
class Broker {
  constructor() { this.subs = new Map(); this.down = new Set(); this.heard = []; this.socks = new Set(); this.lag = 0; }
  async attach(target) { await target.routeWebSocket(/^wss:\/\/(broker\.emqx\.io|test\.mosquitto\.org|public\.cloud\.shiftr\.io)/, (ws) => this.serve(ws)); }
  serve(ws) {
    const host = new URL(ws.url()).host; if (this.down.has(host)) { ws.close(); return; }
    const me = { ws, host, topics: new Set() }; let buf = Buffer.alloc(0); this.socks.add(me); ws.onClose(() => this.socks.delete(me));
    ws.onMessage((m) => {
      buf = Buffer.concat([buf, Buffer.from(m)]);
      while (buf.length > 1) {
        let len = 0, mul = 1, p = 1, b; do { if (p >= buf.length) return; b = buf[p++]; len += (b & 127) * mul; mul *= 128; } while (b & 128); if (buf.length < p + len) return;
        const type = buf[0], body = buf.subarray(p, p + len); buf = buf.subarray(p + len);
        if (type === 0x10) { const [name] = word(body, 0); if (String(name) !== 'MQTT' || body[6] !== 4) throw new Error('Anmeldung falsch'); ws.send(Buffer.from([0x20, 2, 0, 0])); }
        else if (type === 0x82) { me.topics.add(String(word(body, 2)[0])); ws.send(Buffer.from([0x90, 3, body[0], body[1], 0])); }
        else if (type === 0xc0) ws.send(Buffer.from([0xd0, 0]));
        else if (type === 0x30) { const topic = String(word(body, 0)[0]); this.heard.push({ topic, body: Buffer.from(body) }); const head = [0x30]; let n = body.length; do { head.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); const all = Buffer.concat([Buffer.from(head), body]); for (const s of this.socks) if (s.host === host && s.topics.has(topic)) setTimeout(() => { if (this.socks.has(s)) try { s.ws.send(all); } catch { /* weg */ } }, this.lag); }
        else throw new Error(`Unerwartetes Paket ${type}`);
      }
    });
  }
  // Ein Vermittler fällt aus: Alle Leitungen reißen ab.
  kill(host) { this.down.add(host); for (const s of [...this.socks]) if (s.host === host) { this.socks.delete(s); s.ws.close(); } }
}
module.exports = { Broker, HOSTS: ['broker.emqx.io:8084', 'test.mosquitto.org:8081', 'public.cloud.shiftr.io'] };
