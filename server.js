const http = require('node:http');
const path = require('node:path');
const express = require('express');
const { initDb, formatRouteRow, hashPassword, verifyPassword } = require('./src/db');
const { createAuth } = require('./src/auth');
const { createRealtime } = require('./src/realtime');

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_CITIES = ['Torreón', 'Gómez Palacio', 'Lerdo'];
const LAGUNA_BOUNDS = {
  minLat: 25.40,
  maxLat: 25.69,
  minLng: -103.66,
  maxLng: -103.24
};

function isInsideLaguna(lat, lng) {
  return (
    lat >= LAGUNA_BOUNDS.minLat &&
    lat <= LAGUNA_BOUNDS.maxLat &&
    lng >= LAGUNA_BOUNDS.minLng &&
    lng <= LAGUNA_BOUNDS.maxLng
  );
}

function normalizeCities(input) {
  if (!Array.isArray(input)) return [];
  const valid = [];
  for (const item of input) {
    const clean = String(item || '').trim();
    const match = ALLOWED_CITIES.find((c) => c.toLowerCase() === clean.toLowerCase());
    if (match && !valid.includes(match)) {
      valid.push(match);
    }
  }
  return valid;
}

function normalizePoints(input) {
  if (!Array.isArray(input)) return [];
  const points = [];
  for (const pt of input) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 &&
      lng >= -180 && lng <= 180
    ) {
      points.push([Number(lat.toFixed(6)), Number(lng.toFixed(6))]);
    }
  }
  return points;
}

function validateRoutePayload(body) {
  const name = String(body?.name || '').trim();
  if (!name) {
    return { error: 'El nombre del camión/ruta es obligatorio.' };
  }

  const cities = normalizeCities(body?.cities);
  if (cities.length === 0) {
    return { error: 'Selecciona al menos una ciudad (Torreón, Gómez Palacio o Lerdo).' };
  }

  const routeColor = String(body?.route_color || '#16a34a').trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(routeColor)) {
    return { error: 'El color de la ruta debe ser un código hexadecimal válido (ej. #16a34a).' };
  }

  const points = normalizePoints(body?.points);
  if (points.length < 2) {
    return { error: 'Traza al menos 2 puntos en el mapa para formar la ruta.' };
  }

  const outOfBounds = points.some(([lat, lng]) => !isInsideLaguna(lat, lng));
  if (outOfBounds) {
    return { error: 'Todos los puntos de la ruta deben estar dentro de la Comarca Lagunera (Lerdo, Gómez Palacio y Torreón).' };
  }

  return {
    data: {
      name,
      cities,
      route_color: routeColor.toLowerCase(),
      bus_color_desc: String(body?.bus_color_desc || '').trim() || 'Sin especificar',
      specifications: String(body?.specifications || '').trim() || 'Sin especificaciones adicionales',
      cost_estimated: String(body?.cost_estimated ?? 'N/A').trim() || 'N/A',
      cost_student: String(body?.cost_student ?? 'N/A').trim() || 'N/A',
      cost_senior: String(body?.cost_senior ?? 'N/A').trim() || 'N/A',
      points
    }
  };
}

function getAllRoutes(db) {
  const rows = db.prepare('SELECT * FROM routes WHERE is_active = 1 ORDER BY id ASC').all();
  return rows.map(formatRouteRow);
}

const db = initDb();
const auth = createAuth(db);

const app = express();
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const realtime = createRealtime(server, db);

app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules', 'leaflet', 'dist')));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'BUSGP' });
});

app.get('/api/routes', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const city = String(req.query.city || '').trim().toLowerCase();

  let routes = getAllRoutes(db);

  if (city && city !== 'todas') {
    routes = routes.filter((r) => r.cities.some((c) => c.toLowerCase().includes(city)));
  }

  if (q) {
    const terms = q.split(/[\s,]+/).filter(Boolean);
    routes = routes.filter((r) => {
      const haystack = [
        r.name,
        r.cities.join(' '),
        r.bus_color_desc,
        r.specifications
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return terms.every((term) => {
        const normTerm = term.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return haystack.includes(normTerm);
      });
    });
  }

  res.json({ routes });
});

app.get('/api/live-buses', (_req, res) => {
  res.json({ buses: realtime.getActiveBuses() });
});

app.get('/api/auth/me', (req, res) => {
  const user = auth.getAccountFromRequest(req);
  res.json({
    user,
    admin: user?.role === 'admin' ? user : null
  });
});

app.post('/api/auth/login', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  const password = String(req.body?.password || '');

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Ingresa tu usuario o correo y tu contraseña.' });
  }

  let account = db.prepare(
    'SELECT * FROM admins WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
  ).get(identifier, identifier);
  let role = 'admin';

  if (!account) {
    account = db.prepare(
      'SELECT * FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
    ).get(identifier, identifier);
    role = 'user';
  }

  if (!account || !verifyPassword(password, account.password_hash)) {
    return res.status(401).json({ error: 'Usuario/correo o contraseña incorrectos.' });
  }

  const token = auth.signToken(account, role);
  auth.setSessionCookie(res, token);

  const publicAccount = {
    id: account.id,
    username: account.username,
    email: account.email,
    display_name: account.display_name,
    role
  };

  res.json({
    user: publicAccount,
    admin: role === 'admin' ? publicAccount : null
  });
});

app.post('/api/auth/register', (req, res) => {
  const username = String(req.body?.username || '').replace(/\s+/g, ' ').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const displayName = String(req.body?.display_name || username).trim();
  const password = String(req.body?.password || '');

  if (username.length < 3 || username.length > 40 || !/^[\p{L}\p{N}_.\s-]+$/u.test(username)) {
    return res.status(400).json({ error: 'El usuario debe tener entre 3 y 40 caracteres válidos (letras, números, espacios o guiones).' });
  }
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const existsAdmin = db.prepare(
    'SELECT id FROM admins WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
  ).get(username, email);
  const existsUser = db.prepare(
    'SELECT id FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
  ).get(username, email);

  if (existsAdmin || existsUser) {
    return res.status(409).json({ error: 'Ese usuario o correo ya está registrado.' });
  }

  const info = db.prepare(`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (?, ?, ?, ?)
  `).run(username, email, hashPassword(password), displayName || username);

  const created = db.prepare(
    'SELECT id, username, email, display_name FROM users WHERE id = ?'
  ).get(info.lastInsertRowid);

  const token = auth.signToken(created, 'user');
  auth.setSessionCookie(res, token);

  res.status(201).json({
    user: { ...created, role: 'user' },
    admin: null
  });
});

app.post('/api/auth/logout', (_req, res) => {
  auth.clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', auth.requireAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  const table = req.account.role === 'admin' ? 'admins' : 'users';
  const account = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.account.id);
  if (!account || !verifyPassword(currentPassword, account.password_hash)) {
    return res.status(401).json({ error: 'La contraseña actual no coincide.' });
  }

  db.prepare(`UPDATE ${table} SET password_hash = ? WHERE id = ?`).run(
    hashPassword(newPassword),
    account.id
  );
  res.json({ ok: true });
});

app.post('/api/routes', auth.requireAdmin, (req, res) => {
  const { error, data } = validateRoutePayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const info = db.prepare(`
    INSERT INTO routes (
      name, cities, route_color, bus_color_desc, specifications,
      cost_estimated, cost_student, cost_senior, points
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.name,
    JSON.stringify(data.cities),
    data.route_color,
    data.bus_color_desc,
    data.specifications,
    data.cost_estimated,
    data.cost_student,
    data.cost_senior,
    JSON.stringify(data.points)
  );

  const created = formatRouteRow(db.prepare('SELECT * FROM routes WHERE id = ?').get(info.lastInsertRowid));
  realtime.broadcastRoutesUpdated(getAllRoutes(db));
  res.status(201).json({ route: created });
});

app.put('/api/routes/:id', auth.requireAdmin, (req, res) => {
  const routeId = Number(req.params.id);
  if (!Number.isInteger(routeId)) {
    return res.status(400).json({ error: 'ID de ruta inválido.' });
  }

  const existing = db.prepare('SELECT id FROM routes WHERE id = ? AND is_active = 1').get(routeId);
  if (!existing) {
    return res.status(404).json({ error: 'Ruta no encontrada.' });
  }

  const { error, data } = validateRoutePayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  db.prepare(`
    UPDATE routes SET
      name = ?,
      cities = ?,
      route_color = ?,
      bus_color_desc = ?,
      specifications = ?,
      cost_estimated = ?,
      cost_student = ?,
      cost_senior = ?,
      points = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    data.name,
    JSON.stringify(data.cities),
    data.route_color,
    data.bus_color_desc,
    data.specifications,
    data.cost_estimated,
    data.cost_student,
    data.cost_senior,
    JSON.stringify(data.points),
    routeId
  );

  const updated = formatRouteRow(db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId));
  realtime.broadcastRoutesUpdated(getAllRoutes(db));
  res.json({ route: updated });
});

app.patch('/api/routes/:id/color', auth.requireAdmin, (req, res) => {
  const routeId = Number(req.params.id);
  const routeColor = String(req.body?.route_color || '').trim();
  if (!Number.isInteger(routeId) || !/^#[0-9a-fA-F]{6}$/.test(routeColor)) {
    return res.status(400).json({ error: 'ID o color inválido.' });
  }

  const existing = db.prepare('SELECT id FROM routes WHERE id = ? AND is_active = 1').get(routeId);
  if (!existing) {
    return res.status(404).json({ error: 'Ruta no encontrada.' });
  }

  db.prepare(`
    UPDATE routes SET route_color = ?, updated_at = datetime('now') WHERE id = ?
  `).run(routeColor.toLowerCase(), routeId);

  const updated = formatRouteRow(db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId));
  realtime.broadcastRoutesUpdated(getAllRoutes(db));
  res.json({ route: updated });
});

app.delete('/api/routes/:id', auth.requireAdmin, (req, res) => {
  const routeId = Number(req.params.id);
  if (!Number.isInteger(routeId)) {
    return res.status(400).json({ error: 'ID de ruta inválido.' });
  }

  const existing = db.prepare('SELECT id FROM routes WHERE id = ? AND is_active = 1').get(routeId);
  if (!existing) {
    return res.status(404).json({ error: 'Ruta no encontrada.' });
  }

  db.prepare('DELETE FROM routes WHERE id = ?').run(routeId);
  realtime.broadcastRoutesUpdated(getAllRoutes(db));
  res.json({ ok: true });
});

app.delete('/api/routes', auth.requireAdmin, (req, res) => {
  const deleteAll = Boolean(req.body?.all);
  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];

  if (deleteAll) {
    db.prepare('DELETE FROM routes').run();
    realtime.broadcastRoutesUpdated(getAllRoutes(db));
    return res.json({ ok: true, routes: [] });
  }

  const ids = rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) {
    return res.status(400).json({ error: 'Indica las rutas a eliminar.' });
  }

  const placeholders = ids.map(() => '?').join(',');
  db.prepare(`DELETE FROM routes WHERE id IN (${placeholders})`).run(...ids);
  const routes = getAllRoutes(db);
  realtime.broadcastRoutesUpdated(routes);
  res.json({ ok: true, routes });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`BUSGP servidor escuchando en http://localhost:${PORT}`);
});
