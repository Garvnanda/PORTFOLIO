import { createHash } from 'node:crypto';
import { createClient, type Client } from '@libsql/client';
import { z } from 'zod';

/**
 * The optional logbook: one table of landings, no users, no PII. Files beginning with
 * an underscore are not routes on Vercel.
 *
 * Nothing in the client depends on this. With no database configured the routes answer
 * 503 and the site carries on exactly as it does with no API at all.
 */

const PADS = 4;

/** Bounds, not opinions: what the flight model can physically produce, plus margin. */
export const FlightReport = z.strictObject({
  pad: z.int().min(0).max(PADS - 1),
  score: z.int().min(0).max(100),
  fpm: z.number().min(0).max(5000),
  offset: z.number().min(0).max(100_000), // m
  drift: z.number().min(0).max(200), // m/s
  durationMs: z.int().min(0).max(86_400_000),
});
export type FlightReport = z.infer<typeof FlightReport>;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS flights (
    id INTEGER PRIMARY KEY,
    pad INTEGER NOT NULL,
    score INTEGER NOT NULL,
    fpm REAL NOT NULL,
    "offset" REAL NOT NULL,
    drift REAL,
    duration_ms INTEGER,
    created_at INTEGER NOT NULL
  )`,
  // Counters only, and only for the current window. See `allow`.
  `CREATE TABLE IF NOT EXISTS rate (key TEXT PRIMARY KEY, window INTEGER NOT NULL, hits INTEGER NOT NULL)`,
];

let ready: Promise<Client> | null = null;

/** Null when no database is configured, which is a supported way to run the site. */
export function database(): Promise<Client> | null {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) return null;
  ready ??= open(url, process.env.TURSO_AUTH_TOKEN).catch((error: unknown) => {
    ready = null; // Try again on the next request rather than staying broken.
    throw error;
  });
  return ready;
}

export async function open(url: string, authToken?: string): Promise<Client> {
  const db = createClient({ url, authToken });
  await db.batch(SCHEMA, 'write');
  return db;
}

const WINDOW = 60_000; // ms
const MAX_HITS = 12; // landings a minute — several times faster than anyone can fly

/**
 * True if this caller may write. The address is only ever stored as a salted hash that
 * changes every window, and old windows are deleted, so nothing here identifies anyone.
 */
export async function allow(db: Client, address: string, now = Date.now()): Promise<boolean> {
  const window = Math.floor(now / WINDOW);
  const salt = process.env.RATE_SALT ?? process.env.TURSO_AUTH_TOKEN ?? '';
  const key = createHash('sha256').update(`${salt}:${window}:${address}`).digest('hex');
  const results = await db.batch(
    [
      { sql: 'DELETE FROM rate WHERE window < ?', args: [window] },
      {
        sql: `INSERT INTO rate (key, window, hits) VALUES (?, ?, 1)
              ON CONFLICT (key) DO UPDATE SET hits = hits + 1 RETURNING hits`,
        args: [key, window],
      },
    ],
    'write',
  );
  return Number(results[1].rows[0].hits) <= MAX_HITS;
}

export async function addFlight(db: Client, f: FlightReport, now = Date.now()): Promise<void> {
  await db.execute({
    sql: `INSERT INTO flights (pad, score, fpm, "offset", drift, duration_ms, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [f.pad, f.score, f.fpm, f.offset, f.drift, f.durationMs, now],
  });
}

export async function readLogbook(db: Client) {
  const [totals, top] = await db.batch(
    [
      'SELECT COUNT(*) AS landings, COALESCE(MAX(score), 0) AS best, COALESCE(AVG(score), 0) AS average FROM flights',
      'SELECT pad, score, fpm FROM flights ORDER BY score DESC, fpm ASC LIMIT 10',
    ],
    'read',
  );
  const t = totals.rows[0];
  return {
    landings: Number(t.landings),
    best: Number(t.best),
    average: Number(t.average),
    top: top.rows.map((r) => ({ pad: Number(r.pad), score: Number(r.score), fpm: Number(r.fpm) })),
  };
}
