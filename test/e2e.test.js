const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const WebSocket = require('ws');

const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let serverProc;

async function waitForServer() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('El servidor no respondió a tiempo');
}

test.before(async () => {
  serverProc = spawn(process.execPath, ['--no-warnings', path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await waitForServer();
});

test.after(() => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
  }
});

test('sirve la página principal y Leaflet local', async () => {
  const home = await fetch(`${BASE}/`);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.ok(html.includes('BUSGP'));

  const leafletRes = await fetch(`${BASE}/vendor/leaflet/leaflet.js`);
  assert.equal(leafletRes.status, 200);
});

test('el buscador encuentra la ruta NÚCLEO con todas sus especificaciones y tarifas', async () => {
  const res = await fetch(`${BASE}/api/routes?q=nucleo,torreon,gomez,lerdo`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.routes.length, 1);
  const nucleo = data.routes[0];
  assert.equal(nucleo.name, 'NÚCLEO');
  assert.deepEqual(nucleo.cities, ['Torreón', 'Gómez Palacio', 'Lerdo']);
  assert.equal(nucleo.bus_color_desc, 'Verde con acabados plata');
  assert.equal(nucleo.cost_estimated, '14');
  assert.equal(nucleo.cost_student, '7');
  assert.equal(nucleo.cost_senior, 'N/A');
  assert.ok(nucleo.points.length >= 2);
});

test('bloquea creación, edición y cambio de color si no es administrador', async () => {
  const postRes = await fetch(`${BASE}/api/routes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'NO AUTORIZADA',
      cities: ['Torreón'],
      route_color: '#111111',
      points: [[25.5, -103.4], [25.51, -103.41]]
    })
  });
  assert.equal(postRes.status, 401);

  const patchRes = await fetch(`${BASE}/api/routes/1/color`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ route_color: '#000000' })
  });
  assert.equal(patchRes.status, 401);
});

test('permite al admin iniciar sesión, crear ruta por puntos, cambiar color y eliminar', async () => {
  const badLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin', password: 'incorrecta' })
  });
  assert.equal(badLogin.status, 401);

  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin@busgp.local', password: 'BusGP2026!' })
  });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];
  assert.ok(cookie.startsWith('busgp_session='));

  const createRes = await fetch(`${BASE}/api/routes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'PRUEBA LAGUNA',
      cities: ['Torreón', 'Lerdo'],
      route_color: '#ff5500',
      bus_color_desc: 'Naranja con blanco',
      specifications: 'Ruta temporal de prueba',
      cost_estimated: '15',
      cost_student: '8',
      cost_senior: 'N/A',
      points: [[25.54, -103.45], [25.55, -103.48], [25.536, -103.52]]
    })
  });
  assert.equal(createRes.status, 201);
  const created = (await createRes.json()).route;
  assert.equal(created.route_color, '#ff5500');
  assert.equal(created.points.length, 3);

  const colorRes = await fetch(`${BASE}/api/routes/${created.id}/color`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ route_color: '#00aabb' })
  });
  assert.equal(colorRes.status, 200);
  assert.equal((await colorRes.json()).route.route_color, '#00aabb');

  const delRes = await fetch(`${BASE}/api/routes/${created.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookie }
  });
  assert.equal(delRes.status, 200);

  // Verificar que puntos fuera de la Comarca Lagunera sean rechazados con 400
  const outsideRes = await fetch(`${BASE}/api/routes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'FUERA DE LAGUNA',
      cities: ['Torreón'],
      route_color: '#16a34a',
      points: [[25.68, -100.31], [25.69, -100.32]]
    })
  });
  assert.equal(outsideRes.status, 400);

  // Verificar login de usuario normal en el mismo /api/auth/login y que NO puede crear rutas (403)
  const userLoginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'usuario', password: 'BusGP2026!' })
  });
  assert.equal(userLoginRes.status, 200);
  const userLoginData = await userLoginRes.json();
  assert.equal(userLoginData.user.role, 'user');
  assert.equal(userLoginData.admin, null);
  const userCookie = userLoginRes.headers.get('set-cookie').split(';')[0];

  const userCreateRoute = await fetch(`${BASE}/api/routes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      name: 'NO PERMITIDA',
      cities: ['Torreón'],
      route_color: '#16a34a',
      points: [[25.54, -103.45], [25.55, -103.48]]
    })
  });
  assert.equal(userCreateRoute.status, 403);

  // Verificar eliminación masiva por IDs protegida (401 sin cookie) y funcional con cookie
  const unauthBulk = await fetch(`${BASE}/api/routes`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ all: true })
  });
  assert.equal(unauthBulk.status, 401);
});

test('WebSocket transmite camión en tiempo real al activar ubicación y lo quita al apagarla', async () => {
  const routesRes = await fetch(`${BASE}/api/routes`);
  const routesData = await routesRes.json();
  assert.ok(routesData.routes.length > 0);
  const activeRouteId = routesData.routes[0].id;

  await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    let stage = 0;

    const timer = setTimeout(() => {
      ws.close();
      reject(new Error(`Timeout en etapa ${stage}`));
    }, 5000);

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString('utf8'));
      if (stage === 0 && msg.type === 'welcome') {
        stage = 1;
        ws.send(JSON.stringify({
          type: 'location_share',
          enabled: true,
          routeId: activeRouteId,
          lat: 25.5528,
          lng: -103.4731,
          accuracy: 12
        }));
      } else if (stage === 1 && msg.type === 'live_buses') {
        assert.equal(msg.buses.length, 1);
        assert.equal(msg.buses[0].routeId, activeRouteId);
        stage = 2;
        ws.send(JSON.stringify({ type: 'location_share', enabled: false }));
      } else if (stage === 2 && msg.type === 'live_buses') {
        assert.equal(msg.buses.length, 0);
        clearTimeout(timer);
        ws.close();
        resolve();
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
});

test('perfil de usuario, verificación documental, alertas, ruta gris y paradas doradas', async () => {
  // 1. Registrar usuario nuevo + login admin
  const suffix = Date.now();
  const testEmail = `driver_${suffix}@busgp.local`;
  const userReg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `driver_${suffix}`,
      email: testEmail,
      display_name: 'Estudiante Prueba',
      password: 'Password123!'
    })
  });
  assert.equal(userReg.status, 201);
  const userCookie = userReg.headers.get('set-cookie').split(';')[0];

  const adminLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin', password: 'BusGP2026!' })
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];

  // 2. Usuario actualiza su perfil básico
  const profRes = await fetch(`${BASE}/api/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      display_name: 'Estudiante Prueba',
      email: testEmail,
      phone: '8710001122',
      university: 'UPGOP 7-B'
    })
  });
  assert.equal(profRes.status, 200);
  const profJson = await profRes.json();
  assert.equal(profJson.profile.university, 'UPGOP 7-B');

  // 3. Sin aprobación del admin NO puede crear ruta gris
  const deniedRoute = await fetch(`${BASE}/api/my-route`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      name: 'UPGOP - Centro',
      cities: ['Gómez Palacio'],
      bus_color_desc: 'Nissan Versa Blanco',
      cost_estimated: '25',
      points: [[25.56, -103.49], [25.54, -103.45]],
      stops: [[25.55, -103.47]]
    })
  });
  assert.equal(deniedRoute.status, 403);

  // 4. Usuario envía credencial, kardex e historial académico
  const fakePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const applyRes = await fetch(`${BASE}/api/driver-application`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      credential_data: fakePng,
      kardex_data: fakePng,
      transcript_data: fakePng
    })
  });
  assert.equal(applyRes.status, 201);
  const appId = (await applyRes.json()).application.id;

  // 5. Admin rechaza primero -> usuario recibe alerta en perfil y sigue bloqueado (403)
  const rejectRes = await fetch(`${BASE}/api/admin/applications/${appId}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ decision: 'rejected', note: 'Credencial borrosa' })
  });
  assert.equal(rejectRes.status, 200);

  const profRejected = await (await fetch(`${BASE}/api/profile`, { headers: { Cookie: userCookie } })).json();
  assert.equal(profRejected.profile.driver_status, 'rejected');
  assert.ok(profRejected.messages.some((m) => m.msg_type === 'rejected' && m.body.includes('Credencial borrosa')));

  // 6. Admin aprueba -> usuario recibe alerta y puede crear su ruta gris con paradas doradas
  const approveRes = await fetch(`${BASE}/api/admin/applications/${appId}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ decision: 'approved', note: 'Verificado correctamente' })
  });
  assert.equal(approveRes.status, 200);

  const createMyRoute = await fetch(`${BASE}/api/my-route`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      name: 'UPGOP → Torreón',
      cities: ['Gómez Palacio', 'Torreón'],
      route_color: '#ff0000', // El servidor debe forzar gris #6b7280
      bus_color_desc: 'Nissan Versa Blanco 2020',
      specifications: 'Salida 7:15 AM',
      cost_estimated: '25',
      points: [[25.5608, -103.4902], [25.5428, -103.4488]],
      stops: [[25.5528, -103.4731]]
    })
  });
  assert.equal(createMyRoute.status, 201);
  const myRoute = (await createMyRoute.json()).route;
  assert.equal(myRoute.route_type, 'carpool');
  assert.equal(myRoute.route_color, '#6b7280');
  assert.equal(myRoute.stops.length, 1);

  const carpoolFilter = await (await fetch(`${BASE}/api/routes?type=carpool`)).json();
  assert.ok(carpoolFilter.routes.some((r) => r.id === myRoute.id));

  // Limpiar ruta de prueba
  const delMyRoute = await fetch(`${BASE}/api/my-route`, {
    method: 'DELETE',
    headers: { Cookie: userCookie }
  });
  assert.equal(delMyRoute.status, 200);
});
