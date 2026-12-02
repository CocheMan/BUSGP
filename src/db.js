const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');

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

function formatRouteRow(row) {
  if (!row) return null;
  let cities = [];
  let points = [];
  try {
    cities = Array.isArray(row.cities) ? row.cities : JSON.parse(row.cities || '[]');
  } catch {
    cities = [];
  }
  try {
    points = Array.isArray(row.points) ? row.points : JSON.parse(row.points || '[]');
  } catch {
    points = [];
  }
  return {
    id: Number(row.id),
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

const SEED_ROUTES = [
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

function createSqliteAdapter() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const raw = new DatabaseSync(DB_PATH);

  raw.exec(`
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

  return {
    engine: 'sqlite',

    async countAdmins() {
      return raw.prepare('SELECT COUNT(*) AS count FROM admins').get().count;
    },
    async countUsers() {
      return raw.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    },
    async countRoutes() {
      return raw.prepare('SELECT COUNT(*) AS count FROM routes').get().count;
    },

    async insertAdmin({ username, email, passwordHash, displayName }) {
      raw.prepare(
        'INSERT INTO admins (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)'
      ).run(username, email, passwordHash, displayName);
    },

    async getAdminByIdentifier(identifier) {
      return raw.prepare(
        'SELECT * FROM admins WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
      ).get(identifier, identifier) || null;
    },

    async getUserByIdentifier(identifier) {
      return raw.prepare(
        'SELECT * FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
      ).get(identifier, identifier) || null;
    },

    async getAccountById(role, id) {
      const table = role === 'user' ? 'users' : 'admins';
      return raw.prepare(
        `SELECT id, username, email, display_name FROM ${table} WHERE id = ?`
      ).get(id) || null;
    },

    async getAccountWithHashById(role, id) {
      const table = role === 'user' ? 'users' : 'admins';
      return raw.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) || null;
    },

    async accountExists(username, email) {
      const a = raw.prepare(
        'SELECT id FROM admins WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
      ).get(username, email);
      const u = raw.prepare(
        'SELECT id FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
      ).get(username, email);
      return Boolean(a || u);
    },

    async createUser({ username, email, passwordHash, displayName }) {
      const info = raw.prepare(
        'INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)'
      ).run(username, email, passwordHash, displayName);
      return raw.prepare(
        'SELECT id, username, email, display_name FROM users WHERE id = ?'
      ).get(info.lastInsertRowid);
    },

    async updatePassword(role, id, passwordHash) {
      const table = role === 'user' ? 'users' : 'admins';
      raw.prepare(`UPDATE ${table} SET password_hash = ? WHERE id = ?`).run(passwordHash, id);
    },

    async getAllRoutes() {
      const rows = raw.prepare('SELECT * FROM routes WHERE is_active = 1 ORDER BY id ASC').all();
      return rows.map(formatRouteRow);
    },

    async routeExists(id) {
      return Boolean(raw.prepare('SELECT id FROM routes WHERE id = ? AND is_active = 1').get(id));
    },

    async createRoute(data) {
      const info = raw.prepare(`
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
      return formatRouteRow(raw.prepare('SELECT * FROM routes WHERE id = ?').get(info.lastInsertRowid));
    },

    async updateRoute(id, data) {
      const existing = await this.routeExists(id);
      if (!existing) return null;
      raw.prepare(`
        UPDATE routes SET
          name = ?, cities = ?, route_color = ?, bus_color_desc = ?,
          specifications = ?, cost_estimated = ?, cost_student = ?,
          cost_senior = ?, points = ?, updated_at = datetime('now')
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
        id
      );
      return formatRouteRow(raw.prepare('SELECT * FROM routes WHERE id = ?').get(id));
    },

    async updateRouteColor(id, color) {
      const existing = await this.routeExists(id);
      if (!existing) return null;
      raw.prepare("UPDATE routes SET route_color = ?, updated_at = datetime('now') WHERE id = ?").run(color, id);
      return formatRouteRow(raw.prepare('SELECT * FROM routes WHERE id = ?').get(id));
    },

    async deleteRoute(id) {
      const existing = await this.routeExists(id);
      if (!existing) return false;
      raw.prepare('DELETE FROM routes WHERE id = ?').run(id);
      return true;
    },

    async deleteAllRoutes() {
      raw.prepare('DELETE FROM routes').run();
    },

    async deleteRoutesByIds(ids) {
      const placeholders = ids.map(() => '?').join(',');
      raw.prepare(`DELETE FROM routes WHERE id IN (${placeholders})`).run(...ids);
    }
  };
}

async function createPostgresAdapter(databaseUrl) {
  const needsSsl =
    databaseUrl.includes('.render.com') ||
    databaseUrl.includes('neon.tech') ||
    databaseUrl.includes('supabase.') ||
    databaseUrl.includes('sslmode=require');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: needsSsl ? { rejectUnauthorized: false } : false
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS routes (
      id SERIAL PRIMARY KEY,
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  return {
    engine: 'postgres',

    async countAdmins() {
      const r = await pool.query('SELECT COUNT(*)::int AS count FROM admins');
      return r.rows[0].count;
    },
    async countUsers() {
      const r = await pool.query('SELECT COUNT(*)::int AS count FROM users');
      return r.rows[0].count;
    },
    async countRoutes() {
      const r = await pool.query('SELECT COUNT(*)::int AS count FROM routes');
      return r.rows[0].count;
    },

    async insertAdmin({ username, email, passwordHash, displayName }) {
      await pool.query(
        'INSERT INTO admins (username, email, password_hash, display_name) VALUES ($1, $2, $3, $4)',
        [username, email, passwordHash, displayName]
      );
    },

    async getAdminByIdentifier(identifier) {
      const r = await pool.query(
        'SELECT * FROM admins WHERE lower(username) = lower($1) OR lower(email) = lower($1) LIMIT 1',
        [identifier]
      );
      return r.rows[0] || null;
    },

    async getUserByIdentifier(identifier) {
      const r = await pool.query(
        'SELECT * FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($1) LIMIT 1',
        [identifier]
      );
      return r.rows[0] || null;
    },

    async getAccountById(role, id) {
      const table = role === 'user' ? 'users' : 'admins';
      const r = await pool.query(
        `SELECT id, username, email, display_name FROM ${table} WHERE id = $1`,
        [id]
      );
      return r.rows[0] || null;
    },

    async getAccountWithHashById(role, id) {
      const table = role === 'user' ? 'users' : 'admins';
      const r = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
      return r.rows[0] || null;
    },

    async accountExists(username, email) {
      const a = await pool.query(
        'SELECT id FROM admins WHERE lower(username) = lower($1) OR lower(email) = lower($2) LIMIT 1',
        [username, email]
      );
      if (a.rows.length > 0) return true;
      const u = await pool.query(
        'SELECT id FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2) LIMIT 1',
        [username, email]
      );
      return u.rows.length > 0;
    },

    async createUser({ username, email, passwordHash, displayName }) {
      const r = await pool.query(
        'INSERT INTO users (username, email, password_hash, display_name) VALUES ($1, $2, $3, $4) RETURNING id, username, email, display_name',
        [username, email, passwordHash, displayName]
      );
      return r.rows[0];
    },

    async updatePassword(role, id, passwordHash) {
      const table = role === 'user' ? 'users' : 'admins';
      await pool.query(`UPDATE ${table} SET password_hash = $1 WHERE id = $2`, [passwordHash, id]);
    },

    async getAllRoutes() {
      const r = await pool.query('SELECT * FROM routes WHERE is_active = 1 ORDER BY id ASC');
      return r.rows.map(formatRouteRow);
    },

    async routeExists(id) {
      const r = await pool.query('SELECT id FROM routes WHERE id = $1 AND is_active = 1', [id]);
      return r.rows.length > 0;
    },

    async createRoute(data) {
      const r = await pool.query(
        `INSERT INTO routes (
          name, cities, route_color, bus_color_desc, specifications,
          cost_estimated, cost_student, cost_senior, points
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [
          data.name,
          JSON.stringify(data.cities),
          data.route_color,
          data.bus_color_desc,
          data.specifications,
          data.cost_estimated,
          data.cost_student,
          data.cost_senior,
          JSON.stringify(data.points)
        ]
      );
      return formatRouteRow(r.rows[0]);
    },

    async updateRoute(id, data) {
      const r = await pool.query(
        `UPDATE routes SET
          name = $1, cities = $2, route_color = $3, bus_color_desc = $4,
          specifications = $5, cost_estimated = $6, cost_student = $7,
          cost_senior = $8, points = $9, updated_at = NOW()
        WHERE id = $10 AND is_active = 1 RETURNING *`,
        [
          data.name,
          JSON.stringify(data.cities),
          data.route_color,
          data.bus_color_desc,
          data.specifications,
          data.cost_estimated,
          data.cost_student,
          data.cost_senior,
          JSON.stringify(data.points),
          id
        ]
      );
      return formatRouteRow(r.rows[0] || null);
    },

    async updateRouteColor(id, color) {
      const r = await pool.query(
        'UPDATE routes SET route_color = $1, updated_at = NOW() WHERE id = $2 AND is_active = 1 RETURNING *',
        [color, id]
      );
      return formatRouteRow(r.rows[0] || null);
    },

    async deleteRoute(id) {
      const r = await pool.query('DELETE FROM routes WHERE id = $1 AND is_active = 1', [id]);
      return r.rowCount > 0;
    },

    async deleteAllRoutes() {
      await pool.query('DELETE FROM routes');
    },

    async deleteRoutesByIds(ids) {
      await pool.query('DELETE FROM routes WHERE id = ANY($1::int[])', [ids]);
    }
  };
}

async function seedInitialData(db) {
  if ((await db.countAdmins()) === 0) {
    await db.insertAdmin({
      username: process.env.ADMIN_INITIAL_USER || 'admin',
      email: process.env.ADMIN_INITIAL_EMAIL || 'admin@busgp.local',
      passwordHash: hashPassword(process.env.ADMIN_INITIAL_PASSWORD || 'BusGP2026!'),
      displayName: 'Administrador BUSGP'
    });
  }

  if ((await db.countUsers()) === 0) {
    await db.createUser({
      username: 'usuario',
      email: 'usuario@busgp.local',
      passwordHash: hashPassword('BusGP2026!'),
      displayName: 'Usuario La Laguna'
    });
  }

  if ((await db.countRoutes()) === 0) {
    for (const r of SEED_ROUTES) {
      await db.createRoute(r);
    }
  }
}

async function initDb() {
  const databaseUrl = String(process.env.DATABASE_URL || '').trim();
  const db = databaseUrl
    ? await createPostgresAdapter(databaseUrl)
    : createSqliteAdapter();

  await seedInitialData(db);
  return db;
}

module.exports = {
  DATA_DIR,
  initDb,
  formatRouteRow,
  hashPassword,
  verifyPassword
};
