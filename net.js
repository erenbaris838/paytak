// Peer-to-peer rooms. PeerJS (WebRTC) in production, BroadcastChannel with ?net=bc for local tests.
// A room is reachable by its private 5-letter code; public rooms also claim one of a few shared "lobby slots"
// so Quick Match and the open-room list can find them without any server of our own.
const QS = new URLSearchParams(location.search);
const PREFIX = 'paytak-coop-';
export const PROTO = 10;
export const SLOTS = 8;
const slotId = n => 'paytak-pub2-' + n;
// STUN servers plus PeerJS' own TURN relays (used when a direct connection is impossible)
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] };
export function genCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
async function loadPeer() {
  if (window.Peer) return;
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = res; s.onerror = () => rej(new Error('peerjs')); document.head.appendChild(s); });
}
const mkPeer = id => id ? new window.Peer(id, { debug: 0, config: ICE }) : new window.Peer({ debug: 0, config: ICE });
function wrapConn(c) {
  const conn = { id: c.peer + ':' + (c.connectionId || ''), onmsg: null, onclose: null, send(m) { try { if (c.open) c.send(m); } catch (e) {} }, close() { try { c.close(); } catch (e) {} } };
  c.on('data', d => conn.onmsg && conn.onmsg(d));
  const cl = () => { if (conn.onclose) { const f = conn.onclose; conn.onclose = null; f(); } };
  c.on('close', cl); c.on('error', cl);
  return conn;
}
// claim the first free public slot; resolves to the slot number or 0
function claimSlot(onConn, tries = SLOTS) {
  return new Promise(res => {
    let n = 0;
    const next = () => {
      if (++n > tries) { res({ n: 0, peer: null }); return; }
      const p = mkPeer(slotId(n)); let done = false;
      p.on('open', () => { done = true; res({ n, peer: p }); });
      p.on('error', e => { if (done) return; done = true; try { p.destroy(); } catch (x) {} if (e.type === 'unavailable-id') next(); else res({ n: 0, peer: null }); });
      p.on('connection', c => { const conn = wrapConn(c); c.on('open', () => onConn(conn)); });
    };
    next();
  });
}
const BC = QS.get('net') === 'bc';
function bcHost(name, cb) {
  const ch = new BroadcastChannel(name), conns = new Map();
  ch.onmessage = e => {
    const m = e.data; if (m.to !== 'host') return;
    let c = conns.get(m.from);
    if (m.type === 'open') { c = { id: m.from, onmsg: null, onclose: null, send: d => ch.postMessage({ to: m.from, from: 'host', type: 'data', d }), close: () => ch.postMessage({ to: m.from, from: 'host', type: 'close' }) }; conns.set(m.from, c); ch.postMessage({ to: m.from, from: 'host', type: 'opened' }); cb.conn(c); }
    else if (m.type === 'data' && c && c.onmsg) c.onmsg(m.d);
    else if (m.type === 'close' && c) { conns.delete(m.from); c.onclose && c.onclose(); }
  };
  return { close() { try { for (const id of conns.keys()) ch.postMessage({ to: id, from: 'host', type: 'close' }); ch.close(); } catch (e) {} } };
}
function bcJoin(name, cb, wait = 2500) {
  const id = 'c' + Math.random().toString(36).slice(2), ch = new BroadcastChannel(name);
  const conn = { id: 'host', onmsg: null, onclose: null, send: d => { try { ch.postMessage({ to: 'host', from: id, type: 'data', d }); } catch (e) {} }, close: () => { try { ch.postMessage({ to: 'host', from: id, type: 'close' }); } catch (e) {} } };
  const to = setTimeout(() => cb.error('peer-unavailable'), wait);
  ch.onmessage = e => { const m = e.data; if (m.to !== id) return; if (m.type === 'opened') { clearTimeout(to); cb.open(conn); } else if (m.type === 'data' && conn.onmsg) conn.onmsg(m.d); else if (m.type === 'close' && conn.onclose) conn.onclose(); };
  ch.postMessage({ to: 'host', from: id, type: 'open' });
  return { close() { try { conn.close(); ch.close(); } catch (e) {} } };
}
export const NET = BC ? {
  async host(code, cb, o = {}) {
    const a = bcHost('paytak-' + code, cb); let b = null, slot = 0;
    if (o.pub) { for (let n = 1; n <= SLOTS; n++) { if (!localStorage.getItem('pk-bc-slot' + n)) { localStorage.setItem('pk-bc-slot' + n, code); slot = n; b = bcHost('paytak-pub-' + n, cb); break; } } }
    setTimeout(() => cb.ready(slot), 20);
    return { slot, close() { a.close(); if (b) { b.close(); localStorage.removeItem('pk-bc-slot' + slot); } } };
  },
  async join(code, cb) { return bcJoin(/^#\d$/.test(code) ? 'paytak-pub-' + code.slice(1) : 'paytak-' + code, cb); },
  async scan() {
    const out = [];
    await Promise.all(Array.from({ length: SLOTS }, (_, i) => new Promise(res => {
      if (!localStorage.getItem('pk-bc-slot' + (i + 1))) { res(); return; }
      let h = null; const fin = () => { if (h) h.close(); res(); };
      h = bcJoin('paytak-pub-' + (i + 1), { open: c => { c.onmsg = m => { if (m && m.t === 'info') out.push(Object.assign({ slot: i + 1 }, m)); fin(); }; c.send({ t: 'info?' }); setTimeout(fin, 900); }, error: () => res() }, 800);
    })));
    return out;
  }
} : {
  async host(code, cb, o = {}) {
    await loadPeer();
    const peer = mkPeer(PREFIX + code.toLowerCase()); let pub = null, slot = 0, closed = false;
    const onConn = conn => cb.conn(conn);
    peer.on('open', async () => { if (o.pub) { const r = await claimSlot(onConn); if (closed) { if (r.peer) r.peer.destroy(); return; } pub = r.peer; slot = r.n; } cb.ready(slot); });
    peer.on('error', e => cb.error(e.type));
    peer.on('connection', c => { const conn = wrapConn(c); c.on('open', () => onConn(conn)); });
    peer.on('disconnected', () => { if (!closed) try { peer.reconnect(); } catch (e) {} });
    return { get slot() { return slot; }, close() { closed = true; try { peer.destroy(); } catch (e) {} try { pub && pub.destroy(); } catch (e) {} } };
  },
  async join(code, cb) {
    await loadPeer();
    const peer = mkPeer(); let opened = false;
    const target = /^#\d$/.test(code) ? slotId(+code.slice(1)) : PREFIX + code.toLowerCase();
    const to = setTimeout(() => { if (!opened) cb.error('timeout'); }, 15000);
    peer.on('error', e => { clearTimeout(to); if (!opened) cb.error(e.type); });
    peer.on('open', () => { const c = peer.connect(target, { reliable: true, serialization: 'json' }); const conn = wrapConn(c); c.on('open', () => { opened = true; clearTimeout(to); cb.open(conn); }); });
    return { close() { try { peer.destroy(); } catch (e) {} } };
  },
  // ask every public slot who is there: [{ slot, n, max, lv, name, v }]
  async scan() {
    await loadPeer();
    return new Promise(res => {
      const out = [], peer = mkPeer(); let left = SLOTS, fin = false;
      const done = () => { if (fin) return; fin = true; clearTimeout(to); setTimeout(() => { try { peer.destroy(); } catch (e) {} }, 200); res(out); };
      const to = setTimeout(done, 5000);
      const one = () => { if (--left <= 0) done(); };
      peer.on('error', e => { if (e.type === 'peer-unavailable') one(); else if (!['network', 'disconnected'].includes(e.type)) done(); });
      peer.on('open', () => {
        for (let n = 1; n <= SLOTS; n++) {
          const c = peer.connect(slotId(n), { reliable: true, serialization: 'json' }); let got = false;
          c.on('open', () => c.send({ t: 'info?' }));
          c.on('data', m => { if (got || !m || m.t !== 'info') return; got = true; out.push(Object.assign({}, m, { slot: n })); try { c.close(); } catch (e) {} one(); });
          setTimeout(() => { if (!got) { try { c.close(); } catch (e) {} } }, 4000);
        }
      });
    });
  }
};
