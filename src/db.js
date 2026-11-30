const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'busgp.sqlite');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function initDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      cities TEXT NOT NULL,
      route_color TEXT NOT NULL DEFAULT '#16a34a',
      bus_color_desc TEXT NOT NULL DEFAULT '',
      specifications TEXT NOT NULL DEFAULT '',
      cost_estimated TEXT NOT NULL DEFAULT 'N/A',
      cost_student TEXT NOT NULL DEFAULT 'N/A',
      cost_senior TEXT NOT NULL DEFAULT 'N/A',
      points TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const adminCount = db.prepare('SELECT COUNT(*) AS count FROM admins').get().count;
  if (adminCount === 0) {
    const initialPassword = process.env.ADMIN_INITIAL_PASSWORD || 'BusGP2026!';
    const initialEmail = process.env.ADMIN_INITIAL_EMAIL || 'admin@busgp.local';
    const initialUser = process.env.ADMIN_INITIAL_USER || 'admin';
    db.prepare(`
      INSERT INTO admins (username, email, password_hash, display_name)
      VALUES (?, ?, ?, ?)
    `).run(initialUser, initialEmail, hashPassword(initialPassword), 'Administrador BUSGP');
  }

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    db.prepare(`
      INSERT INTO users (username, email, password_hash, display_name)
      VALUES (?, ?, ?, ?)
    `).run('usuario', 'usuario@busgp.local', hashPassword('BusGP2026!'), 'Usuario La Laguna');
  }

  const routeCount = db.prepare('SELECT COUNT(*) AS count FROM routes').get().count;
  if (routeCount === 0) {
    const insertRoute = db.prepare(`
      INSERT INTO routes (
        name, cities, route_color, bus_color_desc, specifications,
        cost_estimated, cost_student, cost_senior, points
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedRoutes = [
      {
        name: 'NÚCLEO',
        cities: ['Torreón', 'Gómez Palacio', 'Lerdo'],
        route_color: '#16a34a',
        bus_color_desc: 'Verde con acabados plata',
        specifications: 'Cruza las 3 ciudades: Parque Victoria (Lerdo) → Blvd. Miguel Alemán (Gómez Palacio) → Puente Plateado → Centro y Blvd. Revolución (Torreón).',
        cost_estimated: '14',
        cost_student: '7',
        cost_senior: 'N/A',
        points: [
          [25.5364, -103.5246],
          [25.5425, -103.5172],
          [25.5512, -103.5055],
          [25.5608, -103.4902],
          [25.5582, -103.4810],
          [25.5528, -103.4731],
          [25.5458, -103.4648],
          [25.5416, -103.4550],
          [25.5428, -103.4465],
          [25.5396, -103.4310],
          [25.5368, -103.4135]
        ]
      },
      {
        name: 'TRIÁNGULO ROJO',
        cities: ['Torreón', 'Gómez Palacio'],
        route_color: '#e11d48',
        bus_color_desc: 'Rojo con franja blanca',
        specifications: 'Conecta Centro de Gómez Palacio y Zona Industrial con Mercado Alianza, Plaza Mayor y Blvd. Independencia en Torreón.',
        cost_estimated: '13',
        cost_student: '6.50',
        cost_senior: '6.50',
        points: [
          [25.5735, -103.4968],
          [25.5670, -103.4952],
          [25.5608, -103.4902],
          [25.5528, -103.4731],
          [25.5392, -103.4622],
          [25.5426, -103.4488],
          [25.5558, -103.4352],
          [25.5612, -103.4215]
        ]
      },
      {
        name: 'LERDO DIRECTO',
        cities: ['Lerdo', 'Gómez Palacio'],
        route_color: '#2563eb',
        bus_color_desc: 'Azul rey con techo blanco',
        specifications: 'Servicio directo entre Centro de Lerdo, Hospital General y Centro / Torre Eiffel de Gómez Palacio.',
        cost_estimated: '12',
        cost_student: '6',
        cost_senior: '6',
        points: [
          [25.5335, -103.5270],
          [25.5395, -103.5210],
          [25.5495, -103.5085],
          [25.5608, -103.4902],
          [25.5685, -103.4945],
          [25.5752, -103.4910]
        ]
      }
    ];

    for (const r of seedRoutes) {
      insertRoute.run(
        r.name,
        JSON.stringify(r.cities),
        r.route_color,
        r.bus_color_desc,
        r.specifications,
        r.cost_estimated,
        r.cost_student,
        r.cost_senior,
        JSON.stringify(r.points)
      );
    }
  }

  return db;
}

function formatRouteRow(row) {
  if (!row) return null;
  let cities = [];
  let points = [];
  try {
    cities = JSON.parse(row.cities || '[]');
  } catch {
    cities = [];
  }
  try {
    points = JSON.parse(row.points || '[]');
  } catch {
    points = [];
  }
  return {
    id: row.id,
    name: row.name,
    cities,
    route_color: row.route_color,
    bus_color_desc: row.bus_color_desc,
    specifications: row.specifications,
    cost_estimated: row.cost_estimated,
    cost_student: row.cost_student,
    cost_senior: row.cost_senior,
    points,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

module.exports = {
  DATA_DIR,
  initDb,
  formatRouteRow,
  hashPassword,
  verifyPassword
};
