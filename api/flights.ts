import { addFlight, allow, database, FlightReport } from './_store.js';

const MAX_BODY = 1024; // characters; a real report is about 120

export async function POST(request: Request): Promise<Response> {
  const pending = database();
  if (!pending) return new Response(null, { status: 503 });

  const text = await request.text();
  if (text.length > MAX_BODY) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const report = FlightReport.safeParse(body);
  if (!report.success) return new Response(null, { status: 400 });

  try {
    const db = await pending;
    // Set by the platform, not the caller: Vercel overwrites whatever was sent.
    const address = request.headers.get('x-real-ip') ?? 'unknown';
    if (!(await allow(db, address))) return new Response(null, { status: 429 });
    await addFlight(db, report.data);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error('flights', error);
    return new Response(null, { status: 503 });
  }
}
