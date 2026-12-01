// decisions.json -> hosted-request-body-01











export type RequestBodyResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; reason: "invalid_json" | "not_object" };

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseJsonObject(raw: string): RequestBodyResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  if (!isJsonObject(value)) return { ok: false, reason: "not_object" };
  return { ok: true, body: value };
}

export async function readJsonObject(req: Request): Promise<RequestBodyResult> {
  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  return parseJsonObject(raw);
}
