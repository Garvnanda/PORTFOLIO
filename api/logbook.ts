import { database, readLogbook } from './_store.js';

export async function GET(): Promise<Response> {
  const pending = database();
  if (!pending) return new Response(null, { status: 503 });
  try {
    const book = await readLogbook(await pending);
    // A minute stale is fine, and it keeps the database out of most requests.
    return Response.json(book, {
      headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=600' },
    });
  } catch (error) {
    console.error('logbook', error);
    return new Response(null, { status: 503 });
  }
}
