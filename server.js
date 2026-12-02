const http = require('node:http');
const path = require('node:path');
const express = require('express');
const { initDb, hashPassword, verifyPassword } = require('./src/db');
const { createAuth } = require('./src/auth');
const { createRealtime } = require('./src/realtime');

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_CITIES = ['Torreón', 'Gómez Palacio', 'Lerdo'];
const CARPOOL_GRAY_COLOR = '#6b7280';
const MAX_DOC_BYTES = 3 * 1024 * 1024;
const ALLOWED_DOC_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:application/pdf;base64,'
];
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

function validateDocumentDataUrl(value, label) {
  const str = String(value || '').trim();
  const prefix = ALLOWED_DOC_PREFIXES.find((p) => str.startsWith(p));
  if (!prefix) {
    return { error: `El archivo de "${label}" debe ser imagen (JPG, PNG, WebP) o PDF.` };
  }
  const b64 = str.slice(prefix.length);
  const approxBytes = Math.floor((b64.length * 3) / 4);
  if (approxBytes === 0 || approxBytes > MAX_DOC_BYTES) {
    return { error: `El archivo de "${label}" no puede superar 3 MB.` };
  }
  return { dataUrl: str };
}

function validateRoutePayload(body, options = {}) {
  const isCarpool = Boolean(options.isCarpool);
  const name = String(body?.name || '').trim();
  if (!name) {
    return { error: isCarpool ? 'El nombre o destino de tu ruta es obligatorio.' : 'El nombre del camión/ruta es obligatorio.' };
  }

  const cities = normalizeCities(body?.cities);
  if (cities.length === 0) {
    return { error: 'Selecciona al menos una ciudad (Torreón, Gómez Palacio o Lerdo).' };
  }

  const routeColor = isCarpool
    ? CARPOOL_GRAY_COLOR
    : String(body?.route_color || '#16a34a').trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(routeColor)) {
    return { error: 'El color de la ruta debe ser un código hexadecimal válido (ej. #16a34a).' };
  }

  const points = normalizePoints(body?.points);
  if (points.length < 2) {
    return { error: 'Traza al menos 2 puntos en el mapa para formar la ruta.' };
  }

  const stops = normalizePoints(body?.stops);
  if (isCarpool && stops.length < 1) {
    return { error: 'Marca al menos 1 punto dorado en el mapa indicando dónde te vas a parar.' };
  }

  const allCoords = [...points, ...stops];
  const outOfBounds = allCoords.some(([lat, lng]) => !isInsideLaguna(lat, lng));
  if (outOfBounds) {
    return { error: 'Todos los puntos y paradas deben estar dentro de la Comarca Lagunera (Lerdo, Gómez Palacio y Torreón).' };
  }

  const carDesc = String(body?.bus_color_desc || '').trim();
  if (isCarpool && !carDesc) {
    return { error: 'Ingresa la descripción de tu carro (modelo, color o referencia).' };
  }

  return {
    data: {
      name,
      cities,
      route_color: routeColor.toLowerCase(),
      bus_color_desc: carDesc || 'Sin especificar',
      specifications: String(body?.specifications || '').trim() || 'Sin especificaciones adicionales',
      cost_estimated: String(body?.cost_estimated ?? 'N/A').trim() || 'N/A',
      cost_student: isCarpool ? (String(body?.cost_estimated ?? 'N/A').trim() || 'N/A') : (String(body?.cost_student ?? 'N/A').trim() || 'N/A'),
      cost_senior: isCarpool ? 'N/A' : (String(body?.cost_senior ?? 'N/A').trim() || 'N/A'),
      points,
      stops,
      route_type: isCarpool ? 'carpool' : 'bus',
      owner_user_id: isCarpool ? options.ownerUserId : null
    }
  };
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

async function startServer() {
  const db = await initDb();
  const auth = createAuth(db);

  const app = express();
  app.use(express.json({ limit: '15mb' }));

  const server = http.createServer(app);
  const realtime = createRealtime(server, db);

  app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules', 'leaflet', 'dist')));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'BUSGP', db: db.engine });
  });

  app.get('/api/routes', asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const city = String(req.query.city || '').trim().toLowerCase();
    const type = String(req.query.type || '').trim().toLowerCase();

    let routes = await db.getAllRoutes();

    if (type === 'bus' || type === 'carpool') {
      routes = routes.filter((r) => r.route_type === type);
    }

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
  }));

  app.get('/api/live-buses', (_req, res) => {
    res.json({ buses: realtime.getActiveBuses() });
  });

  app.get('/api/auth/me', asyncHandler(async (req, res) => {
    const user = await auth.getAccountFromRequest(req);
    res.json({
      user,
      admin: user?.role === 'admin' ? user : null
    });
  }));

  app.post('/api/auth/login', asyncHandler(async (req, res) => {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Ingresa tu usuario o correo y tu contraseña.' });
    }

    let account = await db.getAdminByIdentifier(identifier);
    let role = 'admin';

    if (!account) {
      account = await db.getUserByIdentifier(identifier);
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
      role,
      ...(role === 'user' ? {
        phone: account.phone || '',
        university: account.university || '',
        driver_status: account.driver_status || 'none'
      } : {})
    };

    res.json({
      user: publicAccount,
      admin: role === 'admin' ? publicAccount : null
    });
  }));

  app.post('/api/auth/register', asyncHandler(async (req, res) => {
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

    if (await db.accountExists(username, email)) {
      return res.status(409).json({ error: 'Ese usuario o correo ya está registrado.' });
    }

    const created = await db.createUser({
      username,
      email,
      passwordHash: hashPassword(password),
      displayName: displayName || username
    });

    const token = auth.signToken(created, 'user');
    auth.setSessionCookie(res, token);

    res.status(201).json({
      user: { ...created, role: 'user' },
      admin: null
    });
  }));

  app.post('/api/auth/logout', (_req, res) => {
    auth.clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', auth.requireAuth, asyncHandler(async (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }

    const account = await db.getAccountWithHashById(req.account.role, req.account.id);
    if (!account || !verifyPassword(currentPassword, account.password_hash)) {
      return res.status(401).json({ error: 'La contraseña actual no coincide.' });
    }

    await db.updatePassword(req.account.role, account.id, hashPassword(newPassword));
    res.json({ ok: true });
  }));

  // Perfil de usuario, mensajes y "Asocia tu ruta y genera ingresos"
  app.get('/api/profile', auth.requireUser, asyncHandler(async (req, res) => {
    const [application, messages, myRoute] = await Promise.all([
      db.getDriverApplicationMetaByUser(req.account.id),
      db.getUserMessages(req.account.id),
      db.getRouteByOwner(req.account.id)
    ]);
    res.json({
      profile: req.account,
      application,
      messages,
      myRoute
    });
  }));

  app.put('/api/profile', auth.requireUser, asyncHandler(async (req, res) => {
    const displayName = String(req.body?.display_name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const university = String(req.body?.university || '').trim();

    if (displayName.length < 2) {
      return res.status(400).json({ error: 'Ingresa tu nombre completo.' });
    }
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
    }

    if (await db.accountExists(req.account.username, email, req.account.id)) {
      return res.status(409).json({ error: 'Ese correo electrónico ya está en uso por otra cuenta.' });
    }

    const updated = await db.updateUserProfile(req.account.id, {
      displayName,
      email,
      phone,
      university
    });
    res.json({ profile: { ...updated, role: 'user' } });
  }));

  app.post('/api/profile/messages/read', auth.requireUser, asyncHandler(async (req, res) => {
    await db.markUserMessagesRead(req.account.id);
    res.json({ ok: true });
  }));

  app.post('/api/driver-application', auth.requireUser, asyncHandler(async (req, res) => {
    const cred = validateDocumentDataUrl(req.body?.credential_data, 'Credencial universitaria');
    if (cred.error) return res.status(400).json({ error: cred.error });

    const kardex = validateDocumentDataUrl(req.body?.kardex_data, 'Kardex');
    if (kardex.error) return res.status(400).json({ error: kardex.error });

    const transcript = validateDocumentDataUrl(req.body?.transcript_data, 'Historial académico activo');
    if (transcript.error) return res.status(400).json({ error: transcript.error });

    const application = await db.upsertDriverApplication(req.account.id, {
      credentialData: cred.dataUrl,
      kardexData: kardex.dataUrl,
      transcriptData: transcript.dataUrl
    });

    await db.addUserMessage(req.account.id, {
      title: 'Solicitud recibida',
      body: 'Tu credencial, kardex e historial académico están en revisión por el Administrador. Aquí recibirás la respuesta.',
      msgType: 'info'
    });

    const user = await db.getAccountById('user', req.account.id);
    res.status(201).json({ application, user: { ...user, role: 'user' } });
  }));

  // Ruta gris + puntos dorados para usuario aprobado (1 ruta activa por usuario)
  async function handleSaveMyRoute(req, res) {
    const { error, data } = validateRoutePayload(req.body, {
      isCarpool: true,
      ownerUserId: req.account.id
    });
    if (error) {
      return res.status(400).json({ error });
    }

    const existing = await db.getRouteByOwner(req.account.id);
    const saved = existing
      ? await db.updateRoute(existing.id, data)
      : await db.createRoute(data);

    realtime.broadcastRoutesUpdated(await db.getAllRoutes());
    res.status(existing ? 200 : 201).json({ route: saved });
  }

  app.post('/api/my-route', auth.requireApprovedDriver, asyncHandler(handleSaveMyRoute));
  app.put('/api/my-route', auth.requireApprovedDriver, asyncHandler(handleSaveMyRoute));

  app.delete('/api/my-route', auth.requireApprovedDriver, asyncHandler(async (req, res) => {
    const deleted = await db.deleteRouteByOwner(req.account.id);
    if (!deleted) {
      return res.status(404).json({ error: 'No tienes una ruta publicada.' });
    }
    realtime.broadcastRoutesUpdated(await db.getAllRoutes());
    res.json({ ok: true });
  }));

  // Revisión de solicitudes por el Administrador
  app.get('/api/admin/applications', auth.requireAdmin, asyncHandler(async (_req, res) => {
    const applications = await db.listDriverApplications();
    res.json({ applications });
  }));

  app.get('/api/admin/applications/:id', auth.requireAdmin, asyncHandler(async (req, res) => {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId)) {
      return res.status(400).json({ error: 'ID de solicitud inválido.' });
    }
    const application = await db.getDriverApplicationById(appId);
    if (!application) {
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }
    res.json({ application });
  }));

  app.post('/api/admin/applications/:id/review', auth.requireAdmin, asyncHandler(async (req, res) => {
    const appId = Number(req.params.id);
    const decision = String(req.body?.decision || '').trim();
    const note = String(req.body?.note || '').trim();

    if (!Number.isInteger(appId) || (decision !== 'approved' && decision !== 'rejected')) {
      return res.status(400).json({ error: 'Solicitud o decisión inválida.' });
    }

    const updated = await db.reviewDriverApplication(appId, {
      status: decision,
      adminNote: note
    });
    if (!updated) {
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }

    if (decision === 'approved') {
      await db.addUserMessage(updated.user_id, {
        title: '¡Solicitud aprobada! Ya puedes asociar tu ruta',
        body: note || 'El Administrador validó tus documentos escolares. Ya tienes liberada la opción para trazar tu ruta gris, marcar tus puntos dorados de parada y publicar tu precio y descripción del carro.',
        msgType: 'approved'
      });
    } else {
      await db.addUserMessage(updated.user_id, {
        title: 'Solicitud no admitida',
        body: note || 'Tu solicitud no fue admitida tras revisar los documentos enviados. Verifica que tu credencial, kardex e historial activo sean legibles e inténtalo nuevamente.',
        msgType: 'rejected'
      });
    }

    res.json({ application: updated });
  }));

  app.post('/api/routes', auth.requireAdmin, asyncHandler(async (req, res) => {
    const { error, data } = validateRoutePayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const created = await db.createRoute(data);
    realtime.broadcastRoutesUpdated(await db.getAllRoutes());
    res.status(201).json({ route: created });
  }));

  app.put('/api/routes/:id', auth.requireAdmin, asyncHandler(async (req, res) => {
    const routeId = Number(req.params.id);
    if (!Number.isInteger(routeId)) {
      return res.status(400).json({ error: 'ID de ruta inválido.' });
    }

    const { error, data } = validateRoutePayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const updated = await db.updateRoute(routeId, data);
    if (!updated) {
      return res.status(404).json({ error: 'Ruta no encontrada.' });
    }

    realtime.broadcastRoutesUpdated(await db.getAllRoutes());
    res.json({ route: updated });
  }));

  app.patch('/api/routes/:id/color', auth.requireAdmin, asyncHandler(async (req, res) => {
    const routeId = Number(req.params.id);
    const routeColor = String(req.body?.route_color || '').trim();
    if (!Number.isInteger(routeId) || !/^#[0-9a-fA-F]{6}$/.test(routeColor)) {
      return res.status(400).json({ error: 'ID o color inválido.' });
    }

    const updated = await db.updateRouteColor(routeId, routeColor.toLowerCase());
    if (!updated) {
      return res.status(404).json({ error: 'Ruta no encontrada.' });
    }

    realtime.broadcastRoutesUpdated(await db.getAllRoutes());
    res.json({ route: updated });
  }));

  app.delete('/api/routes/:id', auth.requireAdmin, asyncHandler(async (req, res) => {
    const routeId = Number(req.params.id);
    if (!Number.isInteger(routeId)) {
      return res.status(400).json({ error: 'ID de ruta inválido.' });
    }

    const deleted = await db.deleteRoute(routeId);
    if (!deleted) {
      return res.status(404).json({ error: 'Ruta no encontrada.' });
    }

    realtime.broadcastRoutesUpdated(await db.getAllRoutes());
    res.json({ ok: true });
  }));

  app.delete('/api/routes', auth.requireAdmin, asyncHandler(async (req, res) => {
    const deleteAll = Boolean(req.body?.all);
    const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];

    if (deleteAll) {
      await db.deleteAllRoutes();
      realtime.broadcastRoutesUpdated([]);
      return res.json({ ok: true, routes: [] });
    }

    const ids = rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length === 0) {
      return res.status(400).json({ error: 'Indica las rutas a eliminar.' });
    }

    await db.deleteRoutesByIds(ids);
    const routes = await db.getAllRoutes();
    realtime.broadcastRoutesUpdated(routes);
    res.json({ ok: true, routes });
  }));

  app.use((err, _req, res, _next) => {
    console.error('Error en servidor BUSGP:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BUSGP servidor escuchando en http://localhost:${PORT} (DB: ${db.engine})`);
  });
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar BUSGP:', err);
  process.exit(1);
});
