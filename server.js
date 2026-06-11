const http = require('http');
const { WebSocketServer } = require('ws');
const crypto = require('crypto');

const PORT = process.env.PORT || 3001;

// In-memory store (resets on restart — für Produktion: Redis/Supabase ergänzen)
const sessions = {};   // sessionId -> { id, name, messages[], advisorSocket }
const advisors = new Set(); // alle verbundenen Berater-Sockets

// ── HTTP-Server (Health-Check für Render/Railway) ──────────────────────────
const httpServer = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Kraaibeek Chat Server läuft.');
});

const wss = new WebSocketServer({ server: httpServer });

function broadcast(socket, data) {
  if (socket && socket.readyState === 1) {
    socket.send(JSON.stringify(data));
  }
}

function broadcastToAdvisors(data) {
  advisors.forEach(s => broadcast(s, data));
}

function now() {
  return new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

wss.on('connection', (ws) => {
  let role = null;       // 'user' | 'advisor'
  let sessionId = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    // ── JOIN als Nutzer ──────────────────────────────────────────────────
    if (msg.type === 'join_user') {
      role = 'user';
      sessionId = msg.sessionId || crypto.randomUUID();

      if (!sessions[sessionId]) {
        sessions[sessionId] = {
          id: sessionId,
          name: 'Nutzer ' + sessionId.slice(-4).toUpperCase(),
          startedAt: new Date().toISOString(),
          messages: [],
          socket: ws,
          unread: 0,
        };
        // Begrüßungsnachricht
        const welcome = {
          from: 'advisor',
          text: 'Herzlich willkommen zur Ernährungssprechstunde. Wie kann ich Ihnen heute helfen?',
          time: now(),
          id: Date.now(),
        };
        sessions[sessionId].messages.push(welcome);
        broadcast(ws, { type: 'history', messages: sessions[sessionId].messages });
        broadcastToAdvisors({ type: 'session_new', session: sessionSnapshot(sessionId) });
      } else {
        sessions[sessionId].socket = ws;
        broadcast(ws, { type: 'history', messages: sessions[sessionId].messages });
      }
      broadcast(ws, { type: 'joined', sessionId });
      return;
    }

    // ── JOIN als Berater ─────────────────────────────────────────────────
    if (msg.type === 'join_advisor') {
      role = 'advisor';
      advisors.add(ws);
      // Alle Sessions schicken
      const all = Object.values(sessions).map(s => sessionSnapshot(s.id));
      broadcast(ws, { type: 'sessions_all', sessions: all });
      return;
    }

    // ── Nachricht vom Nutzer ─────────────────────────────────────────────
    if (msg.type === 'user_message' && sessionId && sessions[sessionId]) {
      const m = { from: 'user', text: msg.text, time: now(), id: Date.now() };
      sessions[sessionId].messages.push(m);
      sessions[sessionId].unread = (sessions[sessionId].unread || 0) + 1;
      // An alle Berater
      broadcastToAdvisors({ type: 'new_message', sessionId, message: m, unread: sessions[sessionId].unread });
      return;
    }

    // ── Nachricht vom Berater ────────────────────────────────────────────
    if (msg.type === 'advisor_message' && msg.sessionId && sessions[msg.sessionId]) {
      const m = { from: 'advisor', text: msg.text, time: now(), id: Date.now() };
      sessions[msg.sessionId].messages.push(m);
      sessions[msg.sessionId].unread = 0;
      // An den Nutzer
      broadcast(sessions[msg.sessionId].socket, { type: 'new_message', message: m });
      // An alle Berater (Sync)
      broadcastToAdvisors({ type: 'advisor_sent', sessionId: msg.sessionId, message: m });
      return;
    }

    // ── Berater öffnet Gespräch (unread zurücksetzen) ────────────────────
    if (msg.type === 'open_session' && sessions[msg.sessionId]) {
      sessions[msg.sessionId].unread = 0;
      broadcast(ws, { type: 'history_session', sessionId: msg.sessionId, messages: sessions[msg.sessionId].messages });
      broadcastToAdvisors({ type: 'unread_reset', sessionId: msg.sessionId });
      return;
    }
  });

  ws.on('close', () => {
    if (role === 'advisor') advisors.delete(ws);
    if (role === 'user' && sessionId && sessions[sessionId]) {
      sessions[sessionId].socket = null;
    }
  });
});

function sessionSnapshot(sid) {
  const s = sessions[sid];
  if (!s) return null;
  return {
    id: s.id,
    name: s.name,
    startedAt: s.startedAt,
    unread: s.unread || 0,
    lastMessage: s.messages.length ? s.messages[s.messages.length - 1] : null,
  };
}

httpServer.listen(PORT, () => {
  console.log(`Kraaibeek Chat Server läuft auf Port ${PORT}`);
});
