import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import {
  AVATARS_DIR,
  CHUNKS_DIR,
  DATA_DIR,
  DB_PATH,
  ORIGINALS_DIR,
  PREVIEWS_DIR,
} from "./config";

type DbParameter = string | number | bigint | boolean | null | Date | Uint8Array;

interface DbRunResult {
  changes: number;
}

interface DbStatement {
  get(...params: DbParameter[]): Promise<Record<string, unknown> | undefined>;
  all(...params: DbParameter[]): Promise<Record<string, unknown>[]>;
  run(...params: DbParameter[]): Promise<DbRunResult>;
}

interface AppDatabase {
  prepare(query: string): DbStatement;
}

declare global {
  var __lwDbInstance: AppDatabase | undefined;
  var __lwPostgresClient: ReturnType<typeof postgres> | undefined;
}

function ensureStorageDirectories() {
  for (const dir of [
    DATA_DIR,
    ORIGINALS_DIR,
    PREVIEWS_DIR,
    CHUNKS_DIR,
    AVATARS_DIR,
  ]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS families (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
      bio TEXT NOT NULL DEFAULT '',
      favorite_destination TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
      token TEXT NOT NULL UNIQUE,
      invited_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      accepted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      accepted_at TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      destination TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      itinerary_json TEXT NOT NULL DEFAULT '[]',
      places_visited_json TEXT NOT NULL DEFAULT '[]',
      personal_notes TEXT NOT NULL DEFAULT '',
      participants_json TEXT NOT NULL DEFAULT '[]',
      cover_media_id TEXT,
      theme_color TEXT NOT NULL DEFAULT 'blush' CHECK (theme_color IN ('blush', 'sage', 'lavender', 'sky', 'cream')),
      is_favourite INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      deleted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
      uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
      original_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      original_storage_path TEXT NOT NULL,
      preview_storage_path TEXT,
      width INTEGER,
      height INTEGER,
      duration_seconds REAL,
      fps TEXT,
      codec TEXT,
      caption TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      location_name TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      taken_at TEXT,
      exif_json TEXT NOT NULL DEFAULT '{}',
      is_favourite INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      deleted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL REFERENCES media(id) ON DELETE CASCADE,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reactions (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL REFERENCES media(id) ON DELETE CASCADE,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      emoji TEXT NOT NULL CHECK (emoji IN ('❤️', '😂', '🥹', '😍')),
      created_at TEXT NOT NULL,
      UNIQUE (media_id, user_id, emoji)
    );

    CREATE TABLE IF NOT EXISTS upload_sessions (
      id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      original_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      total_size INTEGER NOT NULL,
      total_chunks INTEGER NOT NULL,
      received_chunks_json TEXT NOT NULL DEFAULT '[]',
      temp_dir TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_family ON users(family_id);
    CREATE INDEX IF NOT EXISTS idx_trips_family ON trips(family_id, deleted_at);
    CREATE INDEX IF NOT EXISTS idx_folders_trip ON folders(trip_id);
    CREATE INDEX IF NOT EXISTS idx_media_trip ON media(trip_id, deleted_at);
    CREATE INDEX IF NOT EXISTS idx_media_family_created ON media(family_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_media ON comments(media_id);
    CREATE INDEX IF NOT EXISTS idx_reactions_media ON reactions(media_id);
  `);
}

function getLocalDatabase(): AppDatabase {
  ensureStorageDirectories();
  const dbDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  initSchema(db);
  return {
    prepare(query) {
      const statement = db.prepare(query);
      return {
        async get(...params) {
          return toPlainRow(
            statement.get(...params) as Record<string, unknown> | undefined
          );
        },
        async all(...params) {
          return toPlainRows(
            statement.all(...params) as Record<string, unknown>[]
          );
        },
        async run(...params) {
          const result = statement.run(...params);
          return { changes: Number(result.changes) };
        },
      };
    },
  };
}

function getPostgresDatabase(): AppDatabase {
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) {
    throw new Error(
      "SUPABASE_DB_URL must be configured for Vercel deployments. Use the Supabase transaction-pooler connection string."
    );
  }

  if (!globalThis.__lwPostgresClient) {
    globalThis.__lwPostgresClient = postgres(connectionString, {
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
      ssl: "require",
    });
  }
  const sql = globalThis.__lwPostgresClient;

  return {
    prepare(query) {
      let index = 0;
      const postgresQuery = query.replace(/\?/g, () => `$${++index}`);
      return {
        async get(...params) {
          const rows = await sql.unsafe(postgresQuery, params);
          return toPlainRow(rows[0] as Record<string, unknown> | undefined);
        },
        async all(...params) {
          const rows = await sql.unsafe(postgresQuery, params);
          return toPlainRows(rows as Record<string, unknown>[]);
        },
        async run(...params) {
          const result = await sql.unsafe(postgresQuery, params);
          return { changes: result.count };
        },
      };
    },
  };
}

export function getDb(): AppDatabase {
  if (!globalThis.__lwDbInstance) {
    globalThis.__lwDbInstance =
      process.env.VERCEL || process.env.SUPABASE_DB_URL
        ? getPostgresDatabase()
        : getLocalDatabase();
  }
  return globalThis.__lwDbInstance;
}

export function toPlainRow<T extends object>(row: T | undefined): T | undefined {
  return row ? ({ ...row } as T) : undefined;
}

export function toPlainRows<T extends object>(rows: T[]): T[] {
  return rows.map((row) => ({ ...row } as T));
}
