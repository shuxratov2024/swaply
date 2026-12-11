import fs from 'fs'
import path from 'path'

export type SqlParam = string | number | null | Uint8Array

export interface SqlStatement {
  bind(params?: SqlParam[] | Record<string, SqlParam>): boolean
  step(): boolean
  getAsObject(): Record<string, unknown>
  free(): void
}

export interface SqlDatabase {
  run(sql: string, params?: SqlParam[]): SqlDatabase
  exec(sql: string, params?: SqlParam[]): Array<{ columns: string[]; values: unknown[][] }>
  prepare(sql: string): SqlStatement
  export(): Uint8Array
  close(): void
}

type SqlJsModule = {
  Database: new (data?: ArrayLike<number> | Buffer | null) => SqlDatabase
}

export const DATA_DIR = process.env.SWAPLY_DATA_DIR
  ? path.resolve(process.env.SWAPLY_DATA_DIR)
  : path.join(process.cwd(), 'data')

export const SQLITE_FILE = process.env.SWAPLY_DB_PATH
  ? path.resolve(process.env.SWAPLY_DB_PATH)
  : path.join(DATA_DIR, 'swaply.sqlite')

export const LEGACY_JSON_FILE = path.join(DATA_DIR, 'swaply.json')

const SCHEMA_VERSION = 4

const globalForSql = globalThis as unknown as {
  __swaplySqlDb?: SqlDatabase
  __swaplySqlPromise?: Promise<SqlDatabase>
  __swaplySqlSchemaReady?: boolean
  __swaplySqlSchemaVersion?: number
  __swaplyMigratedFromJson?: boolean
  __swaplySqlFileMtimeMs?: number
  __swaplySqlGeneration?: number
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  avatar TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  gender TEXT DEFAULT 'other',
  role TEXT DEFAULT 'user',
  verified INTEGER DEFAULT 0,
  banned INTEGER DEFAULT 0,
  coins INTEGER DEFAULT 5,
  phone TEXT DEFAULT '',
  telegram TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  unlocked_offer_ids TEXT DEFAULT '[]',
  favorite_offer_ids TEXT DEFAULT '[]',
  hide_external_contacts INTEGER DEFAULT 0,
  google_id TEXT DEFAULT '',
  telegram_id TEXT DEFAULT '',
  auth_provider TEXT DEFAULT 'email',
  last_claim_date TEXT DEFAULT NULL,
  ban_reason TEXT DEFAULT '',
  banned_until TEXT DEFAULT NULL,
  admin_note TEXT DEFAULT '',
  last_login_at TEXT DEFAULT NULL,
  sessions_revoked_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_username_lower ON users(LOWER(username));
CREATE INDEX IF NOT EXISTS idx_users_role_banned ON users(role, banned);

CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
  name TEXT NOT NULL,
  username TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  language TEXT DEFAULT 'UZ',
  rating TEXT DEFAULT '5.0',
  reviews_count INTEGER DEFAULT 0,
  verified INTEGER DEFAULT 0,
  can_teach TEXT NOT NULL,
  wants_to_learn TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT DEFAULT 'Toshkent',
  gender TEXT DEFAULT 'other',
  contact TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  telegram TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  paused INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT DEFAULT NULL
);
CREATE INDEX IF NOT EXISTS idx_offers_user_id ON offers(user_id);
CREATE INDEX IF NOT EXISTS idx_offers_category ON offers(category);
CREATE INDEX IF NOT EXISTS idx_offers_paused ON offers(paused);
CREATE INDEX IF NOT EXISTS idx_offers_created_at ON offers(created_at DESC);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  user_name TEXT NOT NULL,
  user_username TEXT NOT NULL,
  type TEXT NOT NULL,
  pack_id TEXT DEFAULT NULL,
  pack_title TEXT DEFAULT NULL,
  coins_delta INTEGER NOT NULL,
  amount_uzs INTEGER DEFAULT 0,
  provider TEXT DEFAULT NULL,
  payment_ref TEXT DEFAULT NULL,
  promo_code TEXT DEFAULT NULL,
  status TEXT NOT NULL,
  note TEXT DEFAULT NULL,
  reviewed_by TEXT DEFAULT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_user_id ON coin_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_tx_status ON coin_transactions(status);

CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY,
  bonus_coins INTEGER DEFAULT 0,
  bonus_percent INTEGER DEFAULT 0,
  max_uses INTEGER DEFAULT 100,
  used_count INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1,
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_logs (
  id TEXT PRIMARY KEY,
  actor_id INTEGER NOT NULL,
  actor_username TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON admin_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id INTEGER DEFAULT NULL,
  reporter_name TEXT DEFAULT '',
  reporter_username TEXT DEFAULT '',
  target_type TEXT NOT NULL,
  target_id TEXT DEFAULT '',
  target_name TEXT DEFAULT '',
  target_username TEXT DEFAULT '',
  reason TEXT NOT NULL,
  reason_title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  resolution_note TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_challenges(LOWER(email), purpose);

CREATE TABLE IF NOT EXISTS smtp_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  host TEXT DEFAULT 'smtp.gmail.com',
  port INTEGER DEFAULT 465,
  secure INTEGER DEFAULT 1,
  user TEXT DEFAULT '',
  pass TEXT DEFAULT '',
  from_addr TEXT DEFAULT '',
  enabled INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS oauth_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  google_enabled INTEGER DEFAULT 0,
  google_client_id TEXT DEFAULT '',
  google_client_secret TEXT DEFAULT '',
  telegram_enabled INTEGER DEFAULT 0,
  telegram_bot_username TEXT DEFAULT '',
  telegram_bot_token TEXT DEFAULT '',
  updated_at TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS platform_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  announcement_enabled INTEGER DEFAULT 0,
  announcement_text TEXT DEFAULT '',
  maintenance_mode INTEGER DEFAULT 0,
  signup_bonus_coins INTEGER DEFAULT 5,
  daily_claim_coins INTEGER DEFAULT 1,
  allow_registrations INTEGER DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  target_user_id INTEGER DEFAULT NULL,
  target_username TEXT NOT NULL,
  reviewer_id INTEGER NOT NULL,
  reviewer_name TEXT NOT NULL,
  reviewer_username TEXT NOT NULL,
  reviewer_avatar TEXT DEFAULT '',
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_target ON reviews(target_user_id, LOWER(target_username));

CREATE TABLE IF NOT EXISTS swaps (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL,
  offer_can_teach TEXT NOT NULL,
  offer_wants_to_learn TEXT NOT NULL,
  sender_id INTEGER NOT NULL,
  sender_name TEXT NOT NULL,
  sender_username TEXT NOT NULL,
  receiver_id INTEGER DEFAULT NULL,
  receiver_name TEXT NOT NULL,
  receiver_username TEXT NOT NULL,
  proposed_skill TEXT NOT NULL,
  message TEXT DEFAULT '',
  format TEXT DEFAULT 'online',
  schedule_note TEXT DEFAULT '',
  status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_swaps_participants ON swaps(sender_id, receiver_id);
CREATE INDEX IF NOT EXISTS idx_swaps_status ON swaps(status);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read, created_at DESC);

CREATE TABLE IF NOT EXISTS chat_conversations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  participants TEXT DEFAULT '[]',
  last_message TEXT DEFAULT '',
  last_message_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender_id INTEGER NOT NULL,
  sender_name TEXT NOT NULL,
  sender_username TEXT NOT NULL,
  sender_avatar TEXT DEFAULT '',
  sender_role TEXT DEFAULT 'user',
  sender_verified INTEGER DEFAULT 0,
  text TEXT NOT NULL,
  read_by TEXT DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_msg_conv ON chat_messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS assistant_messages (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  text TEXT NOT NULL,
  locale TEXT DEFAULT 'UZ',
  source TEXT DEFAULT 'rule',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assistant_user ON assistant_messages(user_id, created_at);
`

export function ensureDataDirectory() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

function initSchema(db: SqlDatabase) {
  db.run('PRAGMA foreign_keys = OFF;')
  const statements = SCHEMA_SQL.split(';')
    .map((s) => s.trim())
    .filter(Boolean)
  for (const stmt of statements) {
    db.run(`${stmt};`)
  }
  // Safe column migrations for older SQLite files
  const safeAlters = [
    "ALTER TABLE reports ADD COLUMN resolution_note TEXT DEFAULT ''",
    "ALTER TABLE offers ADD COLUMN paused INTEGER DEFAULT 0",
    "ALTER TABLE offers ADD COLUMN updated_at TEXT DEFAULT NULL",
    "ALTER TABLE users ADD COLUMN favorite_offer_ids TEXT DEFAULT '[]'",
    "ALTER TABLE users ADD COLUMN hide_external_contacts INTEGER DEFAULT 0",
    "ALTER TABLE users ADD COLUMN google_id TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN telegram_id TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'email'",
    "ALTER TABLE users ADD COLUMN ban_reason TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN banned_until TEXT DEFAULT NULL",
    "ALTER TABLE users ADD COLUMN admin_note TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN last_login_at TEXT DEFAULT NULL",
    "ALTER TABLE users ADD COLUMN sessions_revoked_at TEXT DEFAULT NULL",
    "CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id)",
    "CREATE INDEX IF NOT EXISTS idx_users_telegram_id ON users(telegram_id)",
  ]
  for (const alter of safeAlters) {
    try {
      db.run(alter)
    } catch {
      // Column already exists
    }
  }
}

function readSqliteMtimeMs(): number {
  try {
    return fs.existsSync(SQLITE_FILE) ? fs.statSync(SQLITE_FILE).mtimeMs : 0
  } catch {
    return 0
  }
}

function clearGlobalQueryCache(): void {
  const g = globalThis as { __swaplyCacheStore?: Map<string, unknown> }
  g.__swaplyCacheStore?.clear()
}

export async function initSqlEngine(): Promise<SqlDatabase> {
  if (globalForSql.__swaplySqlDb) {
    const diskMtime = readSqliteMtimeMs()
    const knownMtime = globalForSql.__swaplySqlFileMtimeMs ?? 0
    if (diskMtime > 0 && diskMtime > knownMtime + 20) {
      try {
        globalForSql.__swaplySqlDb.close()
      } catch {}
      globalForSql.__swaplySqlDb = undefined
      globalForSql.__swaplySqlPromise = undefined
      globalForSql.__swaplySqlSchemaReady = false
      clearGlobalQueryCache()
    } else {
      if (globalForSql.__swaplySqlSchemaVersion !== SCHEMA_VERSION) {
        initSchema(globalForSql.__swaplySqlDb)
        globalForSql.__swaplySqlSchemaVersion = SCHEMA_VERSION
      }
      return globalForSql.__swaplySqlDb
    }
  }
  if (globalForSql.__swaplySqlPromise) {
    return globalForSql.__swaplySqlPromise
  }

  globalForSql.__swaplySqlPromise = (async () => {
    ensureDataDirectory()
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const initSqlJs = require('sql.js/dist/sql-wasm-inline.js') as () => Promise<SqlJsModule>
    const SQL = await initSqlJs()

    let db: SqlDatabase
    if (fs.existsSync(SQLITE_FILE)) {
      const fileBuffer = fs.readFileSync(SQLITE_FILE)
      db = new SQL.Database(fileBuffer)
    } else {
      db = new SQL.Database()
    }

    initSchema(db)
    globalForSql.__swaplySqlDb = db
    globalForSql.__swaplySqlGeneration = (globalForSql.__swaplySqlGeneration ?? 0) + 1
    globalForSql.__swaplySqlSchemaReady = true
    globalForSql.__swaplySqlSchemaVersion = SCHEMA_VERSION
    globalForSql.__swaplySqlFileMtimeMs = readSqliteMtimeMs()
    return db
  })()

  return globalForSql.__swaplySqlPromise
}

export function getSqlDb(): SqlDatabase {
  if (!globalForSql.__swaplySqlDb) {
    throw new Error('SQLite database hali ishga tushmagan. Avval await ensureDbReady() chaqiring.')
  }
  return globalForSql.__swaplySqlDb
}

/**
 * Har safar baza diskdan qayta yuklanganda (masalan, boshqa jarayon yozganda) oshadi.
 * Yuqori qatlamdagi keshlar shu raqam o'zgarsa eski nusxani tashlab yuborishi kerak.
 */
export function getSqlGeneration(): number {
  return globalForSql.__swaplySqlGeneration ?? 0
}

export function isSqlDbReady(): boolean {
  return Boolean(globalForSql.__swaplySqlDb)
}

export function persistSqlDb(): void {
  const db = getSqlDb()
  ensureDataDirectory()
  const binary = Buffer.from(db.export())
  const tempPath = `${SQLITE_FILE}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tempPath, binary)
  try {
    fs.renameSync(tempPath, SQLITE_FILE)
  } catch {
    fs.copyFileSync(tempPath, SQLITE_FILE)
    try {
      fs.unlinkSync(tempPath)
    } catch {}
  }
  globalForSql.__swaplySqlFileMtimeMs = readSqliteMtimeMs()
}

export function sqlAll<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): T[] {
  const db = getSqlDb()
  const stmt = db.prepare(sql)
  try {
    if (params.length > 0) {
      stmt.bind(params)
    }
    const rows: T[] = []
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T)
    }
    return rows
  } finally {
    stmt.free()
  }
}

export function sqlOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): T | null {
  const rows = sqlAll<T>(sql, params)
  return rows[0] ?? null
}

export function sqlScalar<T = number | string | null>(sql: string, params: SqlParam[] = []): T | null {
  const row = sqlOne<Record<string, unknown>>(sql, params)
  if (!row) return null
  const keys = Object.keys(row)
  if (keys.length === 0) return null
  return row[keys[0]] as T
}

export function sqlExec(sql: string, params: SqlParam[] = []): void {
  const db = getSqlDb()
  db.run(sql, params)
}

export function sqlTransaction(work: (db: SqlDatabase) => void): void {
  const db = getSqlDb()
  db.run('BEGIN TRANSACTION;')
  try {
    work(db)
    db.run('COMMIT;')
  } catch (error) {
    try {
      db.run('ROLLBACK;')
    } catch {}
    throw error
  }
}

export function getSqlStorageMetrics() {
  const ready = isSqlDbReady()
  let sizeBytes = 0
  try {
    if (fs.existsSync(SQLITE_FILE)) {
      sizeBytes = fs.statSync(SQLITE_FILE).size
    }
  } catch {}

  if (!ready) {
    return {
      engine: 'sqlite',
      file: path.basename(SQLITE_FILE),
      sizeBytes,
      ready: false,
      tables: {},
    }
  }

  return {
    engine: 'sqlite',
    file: path.basename(SQLITE_FILE),
    sizeBytes,
    ready: true,
    tables: {
      users: Number(sqlScalar<number>('SELECT COUNT(*) FROM users') || 0),
      offers: Number(sqlScalar<number>('SELECT COUNT(*) FROM offers') || 0),
      swaps: Number(sqlScalar<number>('SELECT COUNT(*) FROM swaps') || 0),
      reviews: Number(sqlScalar<number>('SELECT COUNT(*) FROM reviews') || 0),
      reports: Number(sqlScalar<number>('SELECT COUNT(*) FROM reports') || 0),
      transactions: Number(sqlScalar<number>('SELECT COUNT(*) FROM coin_transactions') || 0),
      notifications: Number(sqlScalar<number>('SELECT COUNT(*) FROM notifications') || 0),
      chatMessages: Number(sqlScalar<number>('SELECT COUNT(*) FROM chat_messages') || 0),
      adminLogs: Number(sqlScalar<number>('SELECT COUNT(*) FROM admin_logs') || 0),
    },
  }
}
