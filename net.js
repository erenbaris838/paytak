// Peer-to-peer rooms. PeerJS (WebRTC) in production, BroadcastChannel with ?net=bc for local tests.
const QS = new URLSearchParams(location.search);
const PREFIX = 'paytak-coop-';
export function genCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
async function loadPeer() {
  if (window.Peer) return;
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = res; s.onerror = () => rej(new Error('peerjs')); document.head.appendChild(s); });
}
function wrapConn(c) {
  const conn = { id: c.peer, onmsg: null, onclose: null, send(m) { try { if (c.open) c.send(m); } catch (e) {} }, close() { try { c.close(); } catch (e) {} } };
  c.on('data', d => conn.onmsg && conn.onmsg(d));
  const cl = () => { if (conn.onclose) { const f = conn.onclose; conn.onclose = null; f(); } };
  c.on('close', cl); c.on('error', cl);
  return conn;
}
export const NET = QS.get('net') === 'bc' ? {
  async host(code, cb) {
    const ch = new BroadcastChannel('paytak-' + code), conns = new Map();
    ch.onmessage = e => {
      const m = e.data; if (m.to !== 'host') return;
      let c = conns.get(m.from);
      if (m.type === 'open') { c = { id: m.from, onmsg: null, onclose: null, send: d => ch.postMessage({ to: m.from, from: 'host', type: 'data', d }), close: () => ch.postMessage({ to: m.from, from: 'host', type: 'close' }) }; conns.set(m.from, c); ch.postMessage({ to: m.from, from: 'host', type: 'opened' }); cb.conn(c); }
      else if (m.type === 'data' && c && c.onmsg) c.onmsg(m.d);
      else if (m.type === 'close' && c) { conns.delete(m.from); c.onclose && c.onclose(); }
    };
    setTimeout(() => cb.ready(), 20);
    return { close() { for (const id of conns.keys()) ch.postMessage({ to: id, from: 'host', type: 'close' }); ch.close(); } };
  },
  async join(code, cb) {
    const id = 'c' + Math.random().toString(36).slice(2), ch = new BroadcastChannel('paytak-' + code);
    const conn = { id: 'host', onmsg: null, onclose: null, send: d => ch.postMessage({ to: 'host', from: id, type: 'data', d }), close: () => ch.postMessage({ to: 'host', from: id, type: 'close' }) };
    const to = setTimeout(() => cb.error('peer-unavailable'), 2500);
    ch.onmessage = e => { const m = e.data; if (m.to !== id) return; if (m.type === 'opened') { clearTimeout(to); cb.open(conn); } else if (m.type === 'data' && conn.onmsg) conn.onmsg(m.d); else if (m.type === 'close' && conn.onclose) conn.onclose(); };
    ch.postMessage({ to: 'host', from: id, type: 'open' });
    return { close() { conn.close(); ch.close(); } };
  }
} : {
  async host(code, cb) {
    await loadPeer();
    const peer = new window.Peer(PREFIX + code.toLowerCase(), { debug: 0 });
    peer.on('open', () => cb.ready());
    peer.on('error', e => cb.error(e.type));
    peer.on('connection', c => { const conn = wrapConn(c); c.on('open', () => cb.conn(conn)); });
    return { close() { try { peer.destroy(); } catch (e) {} } };
  },
  async join(code, cb) {
    await loadPeer();
    const peer = new window.Peer({ debug: 0 });
    let opened = false;
    const to = setTimeout(() => { if (!opened) cb.error('timeout'); }, 15000);
    peer.on('error', e => { clearTimeout(to); cb.error(e.type); });
    peer.on('open', () => { const c = peer.connect(PREFIX + code.toLowerCase(), { reliable: true, serialization: 'json' }); const conn = wrapConn(c); c.on('open', () => { opened = true; clearTimeout(to); cb.open(conn); }); });
    return { close() { try { peer.destroy(); } catch (e) {} } };
  }
};
