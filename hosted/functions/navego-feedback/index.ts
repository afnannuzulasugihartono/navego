// decisions.json -> hosted-request-body-01



















import "@supabase/edge-runtime";
import { createClient } from "@supabase/supabase-js";
import { CORS_DEFAULT_ORIGINS, resolveAllowedOrigin } from "../_shared/cors.ts";
import { requiredEnv } from "../_shared/required-env.ts";
import { readJsonObject } from "../_shared/request-body.ts";

const SUPABASE_URL = requiredEnv("SUPABASE_URL");
const SERVICE_ROLE_KEY = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const MAX_BODY_BYTES = 8000;
const LIMITS = Object.freeze({ name: 120, contact: 160, firm: 120, portal: 160, clients: 40, pain: 600 });

function response(req: Request, body: unknown, status: number, headers: Record<string, string> = {}) {
  const origin = resolveAllowedOrigin(req, CORS_DEFAULT_ORIGINS);


  const empty = status === 204 || body === null;
  return new Response(empty ? null : JSON.stringify(body), {
    status,
    headers: {
      ...(empty ? {} : { "content-type": "application/json; charset=utf-8" }),
      ...(origin === null ? {} : { "access-control-allow-origin": origin, "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" }),
      "x-content-type-options": "nosniff",
      ...headers
    }
  });
}



function text(value: unknown, limit: number): string {
  return String(value ?? "").trim().slice(0, limit);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, null, 204);
  if (req.method !== "POST") return response(req, { ok: false, error: "This door takes a POST." }, 405);

  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return response(req, { ok: false, error: "That answer is longer than the door accepts." }, 413);


  const parsed = await readJsonObject(req);
  if (!parsed.ok) {
    if (parsed.reason === "invalid_json") {
      return response(req, { ok: false, error: "The body was not JSON." }, 400);
    }
    return response(req, { ok: false, error: "The body was not an object." }, 400);
  }
  const payload = parsed.body;

  const name = text(payload.name, LIMITS.name);
  const contact = text(payload.contact, LIMITS.contact);
  if (!name || !contact) return response(req, { ok: false, error: "A name and a way to reply are needed." }, 400);

  const row = {
    name,
    contact,
    firm: text(payload.firm, LIMITS.firm) || null,
    portal: text(payload.portal, LIMITS.portal) || null,
    clients: text(payload.clients, LIMITS.clients) || null,
    pain: text(payload.pain, LIMITS.pain) || null,
    wants_slot: payload.wantsSlot === true,
    source: text(payload.source, 40) || "pilot-page",
    user_agent: text(req.headers.get("user-agent"), 200) || null,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from("opera_feedback")
    .upsert(row, { onConflict: "contact" })
    .select("contact, updated_at")
    .single();

  if (error) return response(req, { ok: false, error: "The answer did not land." }, 500);
  return response(req, { ok: true, contact: data?.contact ?? contact, updatedAt: data?.updated_at ?? row.updated_at }, 201);
});
