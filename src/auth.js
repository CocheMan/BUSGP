const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DATA_DIR } = require('./db');

const COOKIE_NAME = 'busgp_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const secretFile = path.join(DATA_DIR, '.session_secret');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(secretFile)) {
    return fs.readFileSync(secretFile, 'utf8').trim();
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretFile, secret, { mode: 0o600 });
  return secret;
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function createAuth(db) {
  const secret = getSessionSecret();

  function signToken(account, role = 'admin') {
    const payload = {
      sub: account.id,
      username: account.username,
      role,
      exp: Date.now() + TOKEN_TTL_MS
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  function verifyToken(token) {
    if (!token || typeof token !== 'string') return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx === -1) return null;
    const encoded = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    try {
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      if (!payload || !payload.sub || typeof payload.exp !== 'number') return null;
      if (Date.now() > payload.exp) return null;
      return payload;
    } catch {
      return null;
    }
  }

  async function getAccountFromRequest(req) {
    const cookies = parseCookies(req);
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : null;
    const token = cookies[COOKIE_NAME] || bearer;
    const payload = verifyToken(token);
    if (!payload) return null;

    const role = payload.role === 'user' ? 'user' : 'admin';
    const account = await db.getAccountById(role, payload.sub);
    if (!account) return null;
    return { ...account, role };
  }

  async function requireAuth(req, res, next) {
    try {
      const account = await getAccountFromRequest(req);
      if (!account) {
        return res.status(401).json({ error: 'Debes iniciar sesión primero.' });
      }
      req.account = account;
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireUser(req, res, next) {
    try {
      const account = await getAccountFromRequest(req);
      if (!account) {
        return res.status(401).json({ error: 'Debes iniciar sesión primero.' });
      }
      if (account.role !== 'user') {
        return res.status(403).json({ error: 'Esta sección es para cuentas de usuario.' });
      }
      req.account = account;
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireApprovedDriver(req, res, next) {
    try {
      const account = await getAccountFromRequest(req);
      if (!account) {
        return res.status(401).json({ error: 'Debes iniciar sesión primero.' });
      }
      if (account.role !== 'user' || account.driver_status !== 'approved') {
        return res.status(403).json({
          error: 'Necesitas aprobación del administrador en "Asocia tu ruta" para crear o editar tu ruta.'
        });
      }
      req.account = account;
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireAdmin(req, res, next) {
    try {
      const account = await getAccountFromRequest(req);
      if (!account) {
        return res.status(401).json({ error: 'Acceso restringido solo para administradores.' });
      }
      if (account.role !== 'admin') {
        return res.status(403).json({ error: 'Solo el administrador puede trazar o modificar rutas.' });
      }
      req.admin = account;
      next();
    } catch (err) {
      next(err);
    }
  }

  function setSessionCookie(res, token) {
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: TOKEN_TTL_MS
    });
  }

  function clearSessionCookie(res) {
    res.clearCookie(COOKIE_NAME, { path: '/' });
  }

  return {
    signToken,
    getAccountFromRequest,
    requireAuth,
    requireUser,
    requireApprovedDriver,
    requireAdmin,
    setSessionCookie,
    clearSessionCookie
  };
}

module.exports = { createAuth };
