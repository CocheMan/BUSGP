const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');

const STALE_MS = 45 * 1000;

function createRealtime(server, db) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const liveReporters = new Map();

  function getActiveBuses() {
    const now = Date.now();
    const list = [];
    for (const [clientId, entry] of liveReporters.entries()) {
      if (now - entry.updatedAt > STALE_MS) {
        liveReporters.delete(clientId);
        continue;
      }
      list.push({
        id: entry.clientId,
        routeId: entry.routeId,
        lat: entry.lat,
        lng: entry.lng,
        accuracy: entry.accuracy,
        speed: entry.speed,
        updatedAt: entry.updatedAt
      });
    }
    return list;
  }

  function broadcast(payload) {
    const message = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        client.send(message);
      }
    }
  }

  function broadcastLiveBuses() {
    broadcast({
      type: 'live_buses',
      buses: getActiveBuses(),
      serverTime: Date.now()
    });
  }

  function broadcastRoutesUpdated(routes) {
    broadcast({
      type: 'routes_updated',
      routes
    });
  }

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID();
    ws.clientId = clientId;

    ws.send(JSON.stringify({
      type: 'welcome',
      clientId,
      buses: getActiveBuses(),
      serverTime: Date.now()
    }));

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString('utf8'));
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'location_share') {
        if (!msg.enabled) {
          if (liveReporters.delete(clientId)) {
            broadcastLiveBuses();
          }
          return;
        }

        const routeId = Number(msg.routeId);
        const lat = Number(msg.lat);
        const lng = Number(msg.lng);
        const accuracy = msg.accuracy != null ? Number(msg.accuracy) : null;
        const speed = msg.speed != null ? Number(msg.speed) : null;

        if (
          !Number.isInteger(routeId) ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 || lat > 90 ||
          lng < -180 || lng > 180
        ) {
          return;
        }

        const routeExists = db.prepare('SELECT id FROM routes WHERE id = ? AND is_active = 1').get(routeId);
        if (!routeExists) {
          return;
        }

        liveReporters.set(clientId, {
          clientId,
          routeId,
          lat,
          lng,
          accuracy: Number.isFinite(accuracy) ? accuracy : null,
          speed: Number.isFinite(speed) ? speed : null,
          updatedAt: Date.now()
        });
        broadcastLiveBuses();
      }
    });

    ws.on('close', () => {
      if (liveReporters.delete(clientId)) {
        broadcastLiveBuses();
      }
    });
  });

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [clientId, entry] of liveReporters.entries()) {
      if (now - entry.updatedAt > STALE_MS) {
        liveReporters.delete(clientId);
        changed = true;
      }
    }
    if (changed) {
      broadcastLiveBuses();
    }
  }, 10000);
  cleanupTimer.unref();

  return {
    getActiveBuses,
    broadcastRoutesUpdated
  };
}

module.exports = { createRealtime };
