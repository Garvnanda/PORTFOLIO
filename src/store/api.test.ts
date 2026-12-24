import { afterAll, beforeAll, expect, it } from 'vitest';

// The routes run against a real SQLite file, not a mock: the SQL is most of what they do.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { database } from '../../api/_store';
import { POST } from '../../api/flights';
import { GET } from '../../api/logbook';

const GOOD = { pad: 2, score: 90, fpm: 120.5, offset: 1.2, drift: 0.3, durationMs: 60000 };
const post = (body: unknown, ip: string) =>
  POST(
    new Request('http://x/api/flights', {
      method: 'POST',
      headers: { 'x-real-ip': ip },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  ).then((r) => r.status);

const dir = mkdtempSync(join(tmpdir(), 'logbook-'));
beforeAll(() => {
  delete process.env.TURSO_DATABASE_URL;
});
afterAll(async () => {
  (await database())?.close();
  delete process.env.TURSO_DATABASE_URL;
  // Windows can hold the file a moment longer; a leftover temp file is not a failure.
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignored */
  }
});

it('answers 503 with no database, then records, validates, limits and totals with one', async () => {
  expect(await post(GOOD, 'a')).toBe(503);
  expect((await GET()).status).toBe(503);

  process.env.TURSO_DATABASE_URL = `file:${join(dir, 'log.db').replaceAll('\\', '/')}`;
  expect(await (await GET()).json()).toMatchObject({ landings: 0, best: 0 });

  expect(await post(GOOD, 'a')).toBe(204);
  expect(await post({ ...GOOD, score: 50 }, 'a')).toBe(204);
  for (const bad of ['nope', { ...GOOD, score: 101 }, { ...GOOD, pad: 4 }, { ...GOOD, name: 'x' }, 'x'.repeat(2000)]) {
    expect(await post(bad, 'b')).toBeGreaterThanOrEqual(400);
  }
  expect(await (await GET()).json()).toMatchObject({ landings: 2, best: 90, average: 70 });

  const burst: number[] = [];
  for (let i = 0; i < 26; i++) burst.push(await post(GOOD, 'c'));
  expect(burst).toContain(429);
  expect(await post(GOOD, 'd')).toBe(204);
});
