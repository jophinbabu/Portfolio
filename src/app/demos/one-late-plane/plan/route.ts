import { answer, check } from "./check.ts";

/** The same planner as a small REST service. It stores nothing. */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 20_000) return Response.json({ error: "The body is too large." }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(text); } catch { return Response.json({ error: "The body is not valid JSON." }, { status: 400 }); }
  const c = check(body);
  return c.ok ? Response.json(answer(c.value)) : Response.json({ error: c.error }, { status: 422 });
}
