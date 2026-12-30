import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public fields?: Record<string, string>,
  ) {
    super(code);
  }
}

export function fieldsFromZod(err: ZodError) {
  const fields: Record<string, string> = {};
  for (const i of err.issues) {
    const key = i.path.join(".") || "_";
    if (!fields[key]) fields[key] = i.message;
  }
  return fields;
}

type Ctx = { params: Promise<Record<string, string>> };

/** Wraps a route handler: JSON in/out, consistent error shape `{ error, fields? }`. */
export function handler<C extends Ctx = Ctx>(fn: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.code, fields: e.fields }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: "validation", fields: fieldsFromZod(e) }, { status: 400 });
      console.error("[api]", e);
      return NextResponse.json({ error: "server_error" }, { status: 500 });
    }
  };
}

export async function readJson(req: Request) {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "invalid_json");
  }
}

export function baseUrl(req: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
