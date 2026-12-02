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

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatRouteRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    cities: parseJsonArray(row.cities),
    route_color: row.route_color,
    bus_color_desc: row.bus_color_desc,
    specifications: row.specifications,
    cost_estimated: row.cost_estimated,
    cost_student: row.cost_student,
    cost_senior: row.cost_senior,
    points: parseJsonArray(row.points),
    stops: parseJsonArray(row.stops),
    route_type: row.route_type || 'bus',
    owner_user_id: row.owner_user_id != null ? Number(row.owner_user_id) : null,
    driver_name: row.driver_name || null,
    driver_university: row.driver_university || null,
    driver_phone: row.driver_phone || null,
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
    ],
    stops: [],
    route_type: 'bus',
    owner_user_id: null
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
    ],
    stops: [],
    route_type: 'bus',
    owner_user_id: null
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
    ],
    stops: [],
    route_type: 'bus',
    owner_user_id: null
  }
];

function ensureSqliteColumn(raw, table, column, definition) {
  const cols = raw.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    raw.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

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
      phone TEXT NOT NULL DEFAULT '',
      university TEXT NOT NULL DEFAULT '',
      driver_status TEXT NOT NULL DEFAULT 'none',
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
      stops TEXT NOT NULL DEFAULT '[]',
      route_type TEXT NOT NULL DEFAULT 'bus',
      owner_user_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS driver_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      credential_data TEXT NOT NULL,
      kardex_data TEXT NOT NULL,
      transcript_data TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      msg_type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  ensureSqliteColumn(raw, 'users', 'phone', "TEXT NOT NULL DEFAULT ''");
  ensureSqliteColumn(raw, 'users', 'university', "TEXT NOT NULL DEFAULT ''");
  ensureSqliteColumn(raw, 'users', 'driver_status', "TEXT NOT NULL DEFAULT 'none'");
  ensureSqliteColumn(raw, 'routes', 'stops', "TEXT NOT NULL DEFAULT '[]'");
  ensureSqliteColumn(raw, 'routes', 'route_type', "TEXT NOT NULL DEFAULT 'bus'");
  ensureSqliteColumn(raw, 'routes', 'owner_user_id', 'INTEGER');

  const routeSelectSql = `
    SELECT r.*, u.display_name AS driver_name, u.university AS driver_university, u.phone AS driver_phone
    FROM routes r
    LEFT JOIN users u ON r.owner_user_id = u.id
  `;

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
      if (role === 'user') {
        return raw.prepare(
          'SELECT id, username, email, display_name, phone, university, driver_status FROM users WHERE id = ?'
        ).get(id) || null;
      }
      return raw.prepare(
        'SELECT id, username, email, display_name FROM admins WHERE id = ?'
      ).get(id) || null;
    },

    async getAccountWithHashById(role, id) {
      const table = role === 'user' ? 'users' : 'admins';
      return raw.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) || null;
    },

    async accountExists(username, email, excludeUserId = null) {
      const a = raw.prepare(
        'SELECT id FROM admins WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
      ).get(username, email);
      const u = excludeUserId
        ? raw.prepare(
            'SELECT id FROM users WHERE (lower(username) = lower(?) OR lower(email) = lower(?)) AND id != ?'
          ).get(username, email, excludeUserId)
        : raw.prepare(
            'SELECT id FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)'
          ).get(username, email);
      return Boolean(a || u);
    },

    async createUser({ username, email, passwordHash, displayName }) {
      const info = raw.prepare(
        'INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)'
      ).run(username, email, passwordHash, displayName);
      return raw.prepare(
        'SELECT id, username, email, display_name, phone, university, driver_status FROM users WHERE id = ?'
      ).get(info.lastInsertRowid);
    },

    async updateUserProfile(userId, { displayName, email, phone, university }) {
      raw.prepare(
        'UPDATE users SET display_name = ?, email = ?, phone = ?, university = ? WHERE id = ?'
      ).run(displayName, email, phone, university, userId);
      return raw.prepare(
        'SELECT id, username, email, display_name, phone, university, driver_status FROM users WHERE id = ?'
      ).get(userId);
    },

    async updatePassword(role, id, passwordHash) {
      const table = role === 'user' ? 'users' : 'admins';
      raw.prepare(`UPDATE ${table} SET password_hash = ? WHERE id = ?`).run(passwordHash, id);
    },

    async upsertDriverApplication(userId, { credentialData, kardexData, transcriptData }) {
      raw.prepare(`
        INSERT INTO driver_applications (user_id, credential_data, kardex_data, transcript_data, status, admin_note, created_at, reviewed_at)
        VALUES (?, ?, ?, ?, 'pending', '', datetime('now'), NULL)
        ON CONFLICT(user_id) DO UPDATE SET
          credential_data = excluded.credential_data,
          kardex_data = excluded.kardex_data,
          transcript_data = excluded.transcript_data,
          status = 'pending',
          admin_note = '',
          created_at = datetime('now'),
          reviewed_at = NULL
      `).run(userId, credentialData, kardexData, transcriptData);
      raw.prepare("UPDATE users SET driver_status = 'pending' WHERE id = ?").run(userId);
      return raw.prepare(
        'SELECT id, user_id, status, admin_note, created_at, reviewed_at FROM driver_applications WHERE user_id = ?'
      ).get(userId);
    },

    async getDriverApplicationMetaByUser(userId) {
      return raw.prepare(
        'SELECT id, user_id, status, admin_note, created_at, reviewed_at FROM driver_applications WHERE user_id = ?'
      ).get(userId) || null;
    },

    async listDriverApplications() {
      return raw.prepare(`
        SELECT a.id, a.user_id, a.status, a.admin_note, a.created_at, a.reviewed_at,
               u.username, u.email, u.display_name, u.phone, u.university
        FROM driver_applications a
        JOIN users u ON a.user_id = u.id
        ORDER BY CASE a.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, a.created_at DESC
      `).all();
    },

    async getDriverApplicationById(appId) {
      return raw.prepare(`
        SELECT a.*, u.username, u.email, u.display_name, u.phone, u.university
        FROM driver_applications a
        JOIN users u ON a.user_id = u.id
        WHERE a.id = ?
      `).get(appId) || null;
    },

    async reviewDriverApplication(appId, { status, adminNote }) {
      const appRow = raw.prepare('SELECT * FROM driver_applications WHERE id = ?').get(appId);
      if (!appRow) return null;
      raw.prepare(
        "UPDATE driver_applications SET status = ?, admin_note = ?, reviewed_at = datetime('now') WHERE id = ?"
      ).run(status, adminNote, appId);
      raw.prepare('UPDATE users SET driver_status = ? WHERE id = ?').run(status, appRow.user_id);
      return raw.prepare(
        'SELECT id, user_id, status, admin_note, created_at, reviewed_at FROM driver_applications WHERE id = ?'
      ).get(appId);
    },

    async addUserMessage(userId, { title, body, msgType = 'info' }) {
      const info = raw.prepare(
        'INSERT INTO user_messages (user_id, title, body, msg_type) VALUES (?, ?, ?, ?)'
      ).run(userId, title, body, msgType);
      return raw.prepare('SELECT * FROM user_messages WHERE id = ?').get(info.lastInsertRowid);
    },

    async getUserMessages(userId) {
      return raw.prepare(
        'SELECT * FROM user_messages WHERE user_id = ? ORDER BY id DESC LIMIT 30'
      ).all(userId);
    },

    async markUserMessagesRead(userId) {
      raw.prepare('UPDATE user_messages SET is_read = 1 WHERE user_id = ?').run(userId);
    },

    async getAllRoutes() {
      const rows = raw.prepare(`${routeSelectSql} WHERE r.is_active = 1 ORDER BY r.id ASC`).all();
      return rows.map(formatRouteRow);
    },

    async getRouteByOwner(userId) {
      const row = raw.prepare(
        `${routeSelectSql} WHERE r.owner_user_id = ? AND r.is_active = 1 LIMIT 1`
      ).get(userId);
      return formatRouteRow(row);
    },

    async routeExists(id) {
      return Boolean(raw.prepare('SELECT id FROM routes WHERE id = ? AND is_active = 1').get(id));
    },

    async createRoute(data) {
      const info = raw.prepare(`
        INSERT INTO routes (
          name, cities, route_color, bus_color_desc, specifications,
          cost_estimated, cost_student, cost_senior, points, stops, route_type, owner_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        JSON.stringify(data.stops || []),
        data.route_type || 'bus',
        data.owner_user_id ?? null
      );
      const row = raw.prepare(`${routeSelectSql} WHERE r.id = ?`).get(info.lastInsertRowid);
      return formatRouteRow(row);
    },

    async updateRoute(id, data) {
      const existing = await this.routeExists(id);
      if (!existing) return null;
      raw.prepare(`
        UPDATE routes SET
          name = ?, cities = ?, route_color = ?, bus_color_desc = ?,
          specifications = ?, cost_estimated = ?, cost_student = ?,
          cost_senior = ?, points = ?, stops = ?, updated_at = datetime('now')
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
        JSON.stringify(data.stops || []),
        id
      );
      const row = raw.prepare(`${routeSelectSql} WHERE r.id = ?`).get(id);
      return formatRouteRow(row);
    },

    async updateRouteColor(id, color) {
      const existing = await this.routeExists(id);
      if (!existing) return null;
      raw.prepare("UPDATE routes SET route_color = ?, updated_at = datetime('now') WHERE id = ?").run(color, id);
      const row = raw.prepare(`${routeSelectSql} WHERE r.id = ?`).get(id);
      return formatRouteRow(row);
    },

    async deleteRoute(id) {
      const existing = await this.routeExists(id);
      if (!existing) return false;
      raw.prepare('DELETE FROM routes WHERE id = ?').run(id);
      return true;
    },

    async deleteRouteByOwner(userId) {
      const info = raw.prepare("DELETE FROM routes WHERE owner_user_id = ? AND route_type = 'carpool'").run(userId);
      return info.changes > 0;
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
      phone TEXT NOT NULL DEFAULT '',
      university TEXT NOT NULL DEFAULT '',
      driver_status TEXT NOT NULL DEFAULT 'none',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS university TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS driver_status TEXT NOT NULL DEFAULT 'none';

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
      stops TEXT NOT NULL DEFAULT '[]',
      route_type TEXT NOT NULL DEFAULT 'bus',
      owner_user_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE routes ADD COLUMN IF NOT EXISTS stops TEXT NOT NULL DEFAULT '[]';
    ALTER TABLE routes ADD COLUMN IF NOT EXISTS route_type TEXT NOT NULL DEFAULT 'bus';
    ALTER TABLE routes ADD COLUMN IF NOT EXISTS owner_user_id INTEGER;

    CREATE TABLE IF NOT EXISTS driver_applications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL UNIQUE,
      credential_data TEXT NOT NULL,
      kardex_data TEXT NOT NULL,
      transcript_data TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS user_messages (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      msg_type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const routeSelectSql = `
    SELECT r.*, u.display_name AS driver_name, u.university AS driver_university, u.phone AS driver_phone
    FROM routes r
    LEFT JOIN users u ON r.owner_user_id = u.id
  `;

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
      if (role === 'user') {
        const r = await pool.query(
          'SELECT id, username, email, display_name, phone, university, driver_status FROM users WHERE id = $1',
          [id]
        );
        return r.rows[0] || null;
      }
      const r = await pool.query(
        'SELECT id, username, email, display_name FROM admins WHERE id = $1',
        [id]
      );
      return r.rows[0] || null;
    },

    async getAccountWithHashById(role, id) {
      const table = role === 'user' ? 'users' : 'admins';
      const r = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
      return r.rows[0] || null;
    },

    async accountExists(username, email, excludeUserId = null) {
      const a = await pool.query(
        'SELECT id FROM admins WHERE lower(username) = lower($1) OR lower(email) = lower($2) LIMIT 1',
        [username, email]
      );
      if (a.rows.length > 0) return true;
      const u = excludeUserId
        ? await pool.query(
            'SELECT id FROM users WHERE (lower(username) = lower($1) OR lower(email) = lower($2)) AND id != $3 LIMIT 1',
            [username, email, excludeUserId]
          )
        : await pool.query(
            'SELECT id FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2) LIMIT 1',
            [username, email]
          );
      return u.rows.length > 0;
    },

    async createUser({ username, email, passwordHash, displayName }) {
      const r = await pool.query(
        'INSERT INTO users (username, email, password_hash, display_name) VALUES ($1, $2, $3, $4) RETURNING id, username, email, display_name, phone, university, driver_status',
        [username, email, passwordHash, displayName]
      );
      return r.rows[0];
    },

    async updateUserProfile(userId, { displayName, email, phone, university }) {
      const r = await pool.query(
        'UPDATE users SET display_name = $1, email = $2, phone = $3, university = $4 WHERE id = $5 RETURNING id, username, email, display_name, phone, university, driver_status',
        [displayName, email, phone, university, userId]
      );
      return r.rows[0] || null;
    },

    async updatePassword(role, id, passwordHash) {
      const table = role === 'user' ? 'users' : 'admins';
      await pool.query(`UPDATE ${table} SET password_hash = $1 WHERE id = $2`, [passwordHash, id]);
    },

    async upsertDriverApplication(userId, { credentialData, kardexData, transcriptData }) {
      const r = await pool.query(`
        INSERT INTO driver_applications (user_id, credential_data, kardex_data, transcript_data, status, admin_note, created_at, reviewed_at)
        VALUES ($1, $2, $3, $4, 'pending', '', NOW(), NULL)
        ON CONFLICT (user_id) DO UPDATE SET
          credential_data = EXCLUDED.credential_data,
          kardex_data = EXCLUDED.kardex_data,
          transcript_data = EXCLUDED.transcript_data,
          status = 'pending',
          admin_note = '',
          created_at = NOW(),
          reviewed_at = NULL
        RETURNING id, user_id, status, admin_note, created_at, reviewed_at
      `, [userId, credentialData, kardexData, transcriptData]);
      await pool.query("UPDATE users SET driver_status = 'pending' WHERE id = $1", [userId]);
      return r.rows[0];
    },

    async getDriverApplicationMetaByUser(userId) {
      const r = await pool.query(
        'SELECT id, user_id, status, admin_note, created_at, reviewed_at FROM driver_applications WHERE user_id = $1',
        [userId]
      );
      return r.rows[0] || null;
    },

    async listDriverApplications() {
      const r = await pool.query(`
        SELECT a.id, a.user_id, a.status, a.admin_note, a.created_at, a.reviewed_at,
               u.username, u.email, u.display_name, u.phone, u.university
        FROM driver_applications a
        JOIN users u ON a.user_id = u.id
        ORDER BY CASE a.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, a.created_at DESC
      `);
      return r.rows;
    },

    async getDriverApplicationById(appId) {
      const r = await pool.query(`
        SELECT a.*, u.username, u.email, u.display_name, u.phone, u.university
        FROM driver_applications a
        JOIN users u ON a.user_id = u.id
        WHERE a.id = $1
      `, [appId]);
      return r.rows[0] || null;
    },

    async reviewDriverApplication(appId, { status, adminNote }) {
      const r = await pool.query(
        'UPDATE driver_applications SET status = $1, admin_note = $2, reviewed_at = NOW() WHERE id = $3 RETURNING id, user_id, status, admin_note, created_at, reviewed_at',
        [status, adminNote, appId]
      );
      if (r.rows.length === 0) return null;
      await pool.query('UPDATE users SET driver_status = $1 WHERE id = $2', [status, r.rows[0].user_id]);
      return r.rows[0];
    },

    async addUserMessage(userId, { title, body, msgType = 'info' }) {
      const r = await pool.query(
        'INSERT INTO user_messages (user_id, title, body, msg_type) VALUES ($1, $2, $3, $4) RETURNING *',
        [userId, title, body, msgType]
      );
      return r.rows[0];
    },

    async getUserMessages(userId) {
      const r = await pool.query(
        'SELECT * FROM user_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 30',
        [userId]
      );
      return r.rows;
    },

    async markUserMessagesRead(userId) {
      await pool.query('UPDATE user_messages SET is_read = 1 WHERE user_id = $1', [userId]);
    },

    async getAllRoutes() {
      const r = await pool.query(`${routeSelectSql} WHERE r.is_active = 1 ORDER BY r.id ASC`);
      return r.rows.map(formatRouteRow);
    },

    async getRouteByOwner(userId) {
      const r = await pool.query(
        `${routeSelectSql} WHERE r.owner_user_id = $1 AND r.is_active = 1 LIMIT 1`,
        [userId]
      );
      return formatRouteRow(r.rows[0] || null);
    },

    async routeExists(id) {
      const r = await pool.query('SELECT id FROM routes WHERE id = $1 AND is_active = 1', [id]);
      return r.rows.length > 0;
    },

    async createRoute(data) {
      const r = await pool.query(
        `INSERT INTO routes (
          name, cities, route_color, bus_color_desc, specifications,
          cost_estimated, cost_student, cost_senior, points, stops, route_type, owner_user_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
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
          JSON.stringify(data.stops || []),
          data.route_type || 'bus',
          data.owner_user_id ?? null
        ]
      );
      const full = await pool.query(`${routeSelectSql} WHERE r.id = $1`, [r.rows[0].id]);
      return formatRouteRow(full.rows[0]);
    },

    async updateRoute(id, data) {
      const r = await pool.query(
        `UPDATE routes SET
          name = $1, cities = $2, route_color = $3, bus_color_desc = $4,
          specifications = $5, cost_estimated = $6, cost_student = $7,
          cost_senior = $8, points = $9, stops = $10, updated_at = NOW()
        WHERE id = $11 AND is_active = 1 RETURNING id`,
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
          JSON.stringify(data.stops || []),
          id
        ]
      );
      if (r.rows.length === 0) return null;
      const full = await pool.query(`${routeSelectSql} WHERE r.id = $1`, [id]);
      return formatRouteRow(full.rows[0]);
    },

    async updateRouteColor(id, color) {
      const r = await pool.query(
        'UPDATE routes SET route_color = $1, updated_at = NOW() WHERE id = $2 AND is_active = 1 RETURNING id',
        [color, id]
      );
      if (r.rows.length === 0) return null;
      const full = await pool.query(`${routeSelectSql} WHERE r.id = $1`, [id]);
      return formatRouteRow(full.rows[0]);
    },

    async deleteRoute(id) {
      const r = await pool.query('DELETE FROM routes WHERE id = $1 AND is_active = 1', [id]);
      return r.rowCount > 0;
    },

    async deleteRouteByOwner(userId) {
      const r = await pool.query("DELETE FROM routes WHERE owner_user_id = $1 AND route_type = 'carpool'", [userId]);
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
