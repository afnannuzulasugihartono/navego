// decisions.json -> hosted-request-body-01
// decisions.json -> hosted-paypal-revenue-01




































import "@supabase/edge-runtime";
import { createEdgeLog } from "../_shared/edge-log.ts";
import { requiredEnv } from "../_shared/required-env.ts";
import { CORS_DEFAULT_ORIGINS, resolveAllowedOrigin } from "../_shared/cors.ts";
import { sha256 } from "../_shared/sha256.ts";
import { invoicePage } from "../_shared/invoice-page.ts";
import {
  amountFor,
  invoiceToken,
  isSettled,
  linesFromDeliveries,
  manualSettlement,
  needsClosing,
  notificationAcknowledged,
  notificationSignatureValid,
  paidAmountCents,
  providerAmount,
  providerOrderId,
  providerSaysMissing,
  providerSettlement,
  snapChargeRequest,
  snapPaymentMethods,
  snapRedirect,
  secretShape,
  snapExpireRequest,
  snapStatusRequest,
  verifyInvoiceToken,
  PAY_LINK_EXPIRY,
  payLinkDeadline,
  payLinkState
} from "../_shared/billing.ts";
import { DEPOSIT_KIND } from "../_shared/wallet.ts";
import { handleWalletAction, isWalletAction, type ReserveOutcome, type SettleOutcome } from "../_shared/wallet-api.ts";
import { toDynamicQris } from "../_shared/qris.ts";
import { FEED_URL, TOKEN_URL, detectorPlan, feedHeaders, feedQuery, matchOpenInvoices, parseFeed, refreshBody, sessionHeaders } from "../_shared/qris-detector.ts";
import { paypalEnvironment, createPaypalOrder, verifyPaypalWebhook, readPaypalOrder, capturePaypalOrder, planFromCustomId, settlementFromPaypalOrder } from "../_shared/paypal.ts";
import { planPriceCents } from "../_shared/plans.ts";
import { readJsonObject } from "../_shared/request-body.ts";

type PriceRow = { kind: string; unit: string; amount_cents: number; currency: string; active: boolean };
type Line = { kind: string; unit?: string; description?: string | null; quantity: number; amountCents?: number; reason?: string };
type InvoiceRow = {
  id: string;
  customer_id: string;
  period: string;
  status: string;
  amount_cents: number;
  currency: string;
  lines: { priced: Line[]; unpriced: Line[]; manual?: { note: string; at: string } };
  pay_url?: string | null;
  pay_url_expires_at?: string | null;
  provider?: string | null;
  provider_ref?: string | null;
  provider_order_id?: string | null;
  provider_order_ids?: string[] | null;
  paid_at?: string | null;
  paid_method?: string | null;
  provider_transaction_id?: string | null;
};
type Link = {
  pay_url: string | null;
  pay_url_expires_at: string | null;
  provider: string | null;
  provider_ref: string | null;
  provider_order_id: string | null;
  provider_order_ids: string[];
};
type AttemptClose =
  | { state: "none" }
  | { state: "paid"; status: string; grossAmount: string; paymentType: string; transactionId: string }
  | { state: "closed"; status: string }
  | { state: "refused"; why: string };
type BillingClient = Awaited<ReturnType<typeof db>>;

const SUPABASE_URL = requiredEnv("SUPABASE_URL");
const SERVICE_ROLE_KEY = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
const BILLING_SECRET = requiredEnv("BILLING_SECRET");
const BILLING_TOKEN = Deno.env.get("NAVEGO_BILLING_TOKEN") || "";






const BILLING_PAGE_URL = (() => {
  let value = (Deno.env.get("BILLING_PAGE_URL") || "");
  while (value.endsWith("/")) value = value.slice(0, -1);
  return value;
})();





const MIDTRANS_SERVER_KEY = Deno.env.get("MIDTRANS_SERVER_KEY") || "";
const KEY_SHAPE = secretShape(MIDTRANS_SERVER_KEY);
const MIDTRANS_ENVIRONMENT = Deno.env.get("MIDTRANS_ENVIRONMENT") || "production";





const BILLING_RAIL = (Deno.env.get("BILLING_RAIL") || "midtrans").trim().toLowerCase();





const QRIS_STATIC_PAYLOAD = Deno.env.get("QRIS_STATIC_PAYLOAD") || "";





const QRIS_DETECTOR_MODE = (Deno.env.get("QRIS_DETECTOR_MODE") || "dry").trim().toLowerCase();
const GOBIZ_ACCESS_TOKEN = Deno.env.get("GOBIZ_ACCESS_TOKEN") || "";
const GOBIZ_REFRESH_TOKEN = Deno.env.get("GOBIZ_REFRESH_TOKEN") || "";
const GOBIZ_DEVICE_ID = Deno.env.get("GOBIZ_DEVICE_ID") || "";
const GOBIZ_MERCHANT_ID = Deno.env.get("GOBIZ_MERCHANT_ID") || "";



const BILLING_BANK = Deno.env.get("BILLING_BANK") || "";
const log = createEdgeLog({});

let clientPromise: Promise<import("@supabase/supabase-js").SupabaseClient> | null = null;
function db() {
  if (!clientPromise) {
    clientPromise = import("@supabase/supabase-js").then(({ createClient }) => createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    }));
  }
  return clientPromise;
}





let tokenPublished = false;
function publishOperatorToken(): void {
  if (!BILLING_TOKEN || tokenPublished) return;
  tokenPublished = true;
  db().then((client) => client.rpc("opera_vault_put", {
    p_name: "opera_billing_token",
    p_secret: BILLING_TOKEN,
    p_description: "Operator token for the billing function and its scheduled detector"
  })).then((out: { error?: { message?: string } | null }) => {
    if (out?.error) log.error("VAULT_PUBLISH_FAILED", String(out.error.message || "the token was not published"));
  }).catch((error: unknown) => {
    log.error("VAULT_PUBLISH_FAILED", (error as Error).message);
  });
}








async function readBody(req: Request): Promise<Record<string, unknown>> {
  const type = (req.headers.get("content-type") || "").toLowerCase();
  if (type.includes("application/x-www-form-urlencoded")) {
    const form = await req.formData().catch(() => null);
    if (!form) return {};
    const body: Record<string, unknown> = {};
    for (const [name, value] of form.entries()) {
      if (typeof value === "string") body[name] = value;
    }
    return body;
  }
  const parsed = await readJsonObject(req);
  return parsed.ok ? parsed.body : {};
}






const PAGE_POLICY = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

function pageHeaders(cors: Record<string, string>): Record<string, string> {
  return {
    ...cors,
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
    "content-security-policy": PAGE_POLICY
  };
}

async function priceList(supabase: BillingClient): Promise<PriceRow[]> {
  const { data, error } = await supabase.from("opera_price_list").select("kind, unit, amount_cents, currency, active");
  if (error) throw new Error(`price list unreadable: ${error.message}`);
  return data || [];
}

async function readInvoice(invoiceId: string, token: string): Promise<InvoiceRow> {
  if (!verifyInvoiceToken(invoiceId, token, BILLING_SECRET)) throw new HttpError(401, "that link does not open that invoice.");
  const supabase = await db();
  const { data, error } = await supabase.from("opera_invoices").select("*").eq("id", invoiceId).single();
  if (error || !data) throw new HttpError(404, "no such invoice.");
  return data;
}









async function closeAttempt(orderId: string | null | undefined): Promise<AttemptClose> {
  if (!orderId) return { state: "none" };
  const request = snapStatusRequest({ orderId, serverKey: MIDTRANS_SERVER_KEY, environment: MIDTRANS_ENVIRONMENT });
  if (!request) return { state: "none" };
  let response: Response;
  let payload: Record<string, unknown> | null;
  try {
    response = await fetch(request.url, { method: request.method, headers: request.headers });
    payload = await response.json().catch(() => null);
  } catch (error) {
    return { state: "refused", why: `the provider could not be asked: ${(error as Error).message}` };
  }
  if (!response.ok) {
    if (response.status === 404) return { state: "closed", status: "not found" };
    return { state: "refused", why: `the provider answered ${response.status} when asked about that order` };
  }
  if (!payload) return { state: "refused", why: "the provider answered with a body that is not JSON" };
  if (providerSaysMissing(payload)) return { state: "closed", status: "not found" };
  const answer = providerSettlement(payload);
  if (answer.settled) {
    return { state: "paid", status: answer.status, grossAmount: answer.grossAmount, paymentType: answer.paymentType, transactionId: answer.transactionId };
  }
  const status = String(answer.status || "").toLowerCase();
  if (["expire", "deny", "cancel", "failure"].includes(status)) return { state: "closed", status };
  if (status !== "pending") {
    const code = String(payload.status_code || "");
    const message = String(payload.status_message || "");
    return { state: "refused", why: `the provider reports ${answer.status || "nothing"} for that order${code ? ` (status_code ${code}${message ? `: ${message}` : ""})` : ""}` };
  }
  const expire = snapExpireRequest({ orderId, serverKey: MIDTRANS_SERVER_KEY, environment: MIDTRANS_ENVIRONMENT });
  if (!expire) return { state: "refused", why: "the expire request could not be built" };
  try {
    const closed = await fetch(expire.url, { method: expire.method, headers: expire.headers });
    const body = await closed.json().catch(() => null) as Record<string, unknown> | null;
    if (closed.ok && String(body?.status_code || "") !== "412") return { state: "closed", status: "expired" };
    return { state: "refused", why: `the provider answered ${closed.status} to the expire request${body ? `: ${JSON.stringify(body).slice(0, 200)}` : ""}` };
  } catch (error) {
    return { state: "refused", why: `the expire request failed: ${(error as Error).message}` };
  }
}





function nextAttempt(invoice: InvoiceRow): number {
  const opened = Array.isArray(invoice.provider_order_ids)
    ? invoice.provider_order_ids.filter((id) => typeof id === "string" && id)
    : [];
  return Math.max(opened.length, invoice.provider_order_id ? 1 : 0) + 1;
}












async function openNewAttempt(invoice: InvoiceRow, { customerId, amountCents = Number(invoice.amount_cents), currency = invoice.currency, rail }: { customerId: string; amountCents?: number; currency?: string; rail?: string }): Promise<Link | null> {
  const previous = invoice.provider_order_id || null;
  if (previous) {
    const closed = await closeAttempt(previous);
    if (closed.state === "paid") {
      const settled = await markPaid({
        order_id: previous,
        gross_amount: closed.grossAmount,
        transaction_status: closed.status,
        payment_type: closed.paymentType,
        transaction_id: closed.transactionId
      });
      throw new HttpError(409, `${invoice.id} has just been paid${settled.ok ? "" : `, and the record could not be closed: ${settled.why}`}; no second charge was opened.`);
    }
    if (closed.state === "refused") {
      throw new HttpError(409, `the previous payment link could not be closed: ${closed.why}`);
    }
  }
  const attempt = nextAttempt(invoice);
  const orderId = providerOrderId(invoice.id, amountCents, currency, attempt);
  const payment = snapPaymentMethods(amountCents, currency, rail);
  const charge = snapChargeRequest({
    orderId,
    amountCents,
    currency,
    customerId: customerId,
    enabled: payment.enabled,
    serverKey: MIDTRANS_SERVER_KEY,
    environment: MIDTRANS_ENVIRONMENT,
    expiry: PAY_LINK_EXPIRY
  });
  if (!charge) return null;
  const response = await fetch(charge.url, { method: charge.method, headers: charge.headers, body: charge.body });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  const redirect = response.ok ? snapRedirect(body) : null;
  if (!redirect) {
    log.warn("SNAP_CHARGE_REFUSED", JSON.stringify({
      orderId,
      attempt,
      status: response.status,
      environment: charge.url.includes("sandbox") ? "sandbox" : "production",
      why: JSON.stringify(body).slice(0, 300)
    }));
    return null;
  }
  const history = Array.isArray(invoice.provider_order_ids) ? invoice.provider_order_ids.filter((id) => typeof id === "string" && id) : [];
  return {
    pay_url: redirect.payUrl,
    pay_url_expires_at: payLinkDeadline(),
    provider: "midtrans",
    provider_ref: redirect.token || orderId,
    provider_order_id: orderId,
    provider_order_ids: [...history, orderId]
  };
}







async function invoiceRow(id: string): Promise<InvoiceRow | null> {
  const supabase = await db();
  const { data } = await supabase.from("opera_invoices").select("*").eq("id", id).maybeSingle();
  return data || null;
}






async function abandonOrphan(opened: unknown, fresh: InvoiceRow | null): Promise<void> {
  const orderId = typeof opened === "string" ? opened : "";
  if (!orderId || !fresh) return;
  const recorded = new Set([fresh.provider_order_id, ...(fresh.provider_order_ids || [])].filter(Boolean));
  if (recorded.has(orderId)) return;
  const closed = await closeAttempt(orderId);
  if (closed.state === "refused") {
    log.warn("PAYMENT_ATTEMPT_ORPHANED", JSON.stringify({ orderId, why: closed.why }));
  } else if (closed.state === "paid") {
    log.error("PAYMENT_ATTEMPT_PAID_UNRECORDED", JSON.stringify({ orderId, grossAmount: closed.grossAmount, status: closed.status }));
  }
}

async function writeInvoice(row: Record<string, unknown>, existing: InvoiceRow | null): Promise<InvoiceRow> {
  const supabase = await db();
  if (!existing) {
    const { data, error } = await supabase.from("opera_invoices").insert(row).select().single();
    if (!error) return data;
    if (error.code !== "23505") throw new Error(`invoice not written: ${error.message}`);
    const fresh = await invoiceRow(String(row.id));
    if (!fresh) throw new Error(`invoice not written: ${error.message}`);
    if (fresh.status === "paid") throw new HttpError(409, `${fresh.id} was paid while its payment link was being opened; nothing was written over it.`);
    await abandonOrphan(row.provider_order_id, fresh);
    return fresh;
  }
  const { id, ...fields } = row;
  const expected = existing.provider_order_id || null;
  let query = supabase.from("opera_invoices")
    .update(fields)
    .eq("id", String(id))
    .is("paid_at", null);
  query = expected ? query.eq("provider_order_id", expected) : query.is("provider_order_id", null);
  const { data, error } = await query.select().maybeSingle();
  if (error) throw new Error(`invoice not written: ${error.message}`);
  if (data) return data;
  const fresh = await invoiceRow(String(id));
  if (!fresh) throw new HttpError(409, `${String(id)} changed while its payment link was being opened; nothing was written over it.`);
  if (fresh.status === "paid") throw new HttpError(409, `${String(id)} was paid while its payment link was being opened; nothing was written over it.`);
  await abandonOrphan(row.provider_order_id, fresh);
  return fresh;
}

async function createInvoice({ customer_id, period, lines, rail = "midtrans" }: { customer_id: string; period: string; lines: Line[]; rail?: string }): Promise<{ invoice: InvoiceRow; token: string }> {
  if (!BILLING_SECRET) throw new HttpError(500, "BILLING_SECRET is not set; invoices cannot be signed.");
  const supabase = await db();
  const prices = await priceList(supabase);
  const out = amountFor(lines, prices);

  if (out.unpriced.length && lines.some((line) => String(line.kind).startsWith("plan."))) {
    throw new HttpError(409, `the plan cannot be priced: ${out.unpriced.map((line) => line.kind).join(", ")}`);
  }
  const id = `${customer_id}:${period}`;
  const token = invoiceToken(id, BILLING_SECRET);





  const { data: existing } = await supabase.from("opera_invoices").select("*").eq("id", id).maybeSingle();
  if (existing?.status === "paid") {
    throw new HttpError(409, `${id} is paid; a later call does not reopen an invoice that has been paid.`);
  }






  const payment = snapPaymentMethods(out.amountCents, out.currency);
  const unchanged = Boolean(existing)
    && Number(existing.amount_cents) === out.amountCents
    && existing.currency === out.currency;
  const state = existing ? payLinkState(existing) : "none";




  const history = Array.isArray(existing?.provider_order_ids) && existing.provider_order_ids.length
    ? existing.provider_order_ids.filter((orderId: unknown) => typeof orderId === "string" && orderId)
    : existing?.provider_order_id ? [existing.provider_order_id] : [];
  let link: Link = {
    pay_url: null,
    pay_url_expires_at: null,
    provider: existing?.provider || null,
    provider_ref: existing?.provider_ref || null,
    provider_order_id: existing?.provider_order_id || null,
    provider_order_ids: history
  };
  if (unchanged && (state === "live" || state === "unknown")) {
    link = {
      ...link,
      pay_url: existing?.pay_url || null,
      pay_url_expires_at: existing?.pay_url_expires_at || null
    };
  } else if (rail === "qris-self") {



    const orderId = `qris-${id}-1`;
    link = { ...link, provider: "qris-self", provider_ref: orderId, provider_order_id: orderId, provider_order_ids: [...history, orderId] };
  } else if (MIDTRANS_SERVER_KEY && payment.chargeable) {
    const opened = await openNewAttempt(existing ?? {
      id,
      customer_id,
      period,
      status: "open",
      amount_cents: out.amountCents,
      currency: out.currency,
      lines: { priced: out.priced, unpriced: out.unpriced }
    }, { customerId: customer_id, amountCents: out.amountCents, currency: out.currency, rail });
    if (opened) link = opened;
  }

  const data = await writeInvoice({
    id,
    customer_id,
    period,
    status: "open",
    amount_cents: out.amountCents,
    currency: out.currency,
    lines: { priced: out.priced, unpriced: out.unpriced },
    ...link
  }, existing ?? null);
  return { invoice: data, token };
}





async function settleManual({ invoice_id, amount_cents, note }: { invoice_id: string; amount_cents?: unknown; note?: unknown }): Promise<InvoiceRow> {
  const supabase = await db();
  const { data: invoice, error } = await supabase.from("opera_invoices").select("*").eq("id", invoice_id).maybeSingle();
  if (error) throw new Error(`invoice unreadable: ${error.message}`);
  const check = manualSettlement(invoice, {
    amountCents: amount_cents === undefined || amount_cents === null || amount_cents === "" ? null : Number(amount_cents),
    note: note === undefined || note === null ? undefined : String(note)
  });
  if (!check.ok) throw new HttpError(409, check.why ?? "the settlement is refused");
  const text = String(note || "").trim();
  const at = new Date().toISOString();
  const { data, error: updateError } = await supabase.from("opera_invoices")
    .update({
      status: "paid",
      paid_at: at,
      provider: invoice.provider || "manual",
      lines: { ...(invoice.lines || {}), manual: { note: text, at } }
    })
    .eq("id", invoice.id)
    .eq("status", "open")
    .select()
    .maybeSingle();
  if (updateError) throw new Error(`invoice not closed: ${updateError.message}`);
  if (!data) throw new HttpError(409, "the invoice changed while it was being settled; check it and try again");
  return data;
}







async function noteNotification(
  notification: Record<string, unknown>,
  signatureField: string | null,
  accepted: boolean,
  why: string,
  req: Request
): Promise<void> {
  try {
    const supabase = await db();
    await supabase.from("opera_notification_log").insert({
      order_id: String(notification.order_id || ""),
      transaction_status: String(notification.transaction_status || ""),
      status_code: String(notification.status_code || ""),
      gross_amount: String(notification.gross_amount || ""),
      signature_field: signatureField,
      accepted,
      why: String(why || "").slice(0, 300),
      environment: MIDTRANS_ENVIRONMENT,
      user_agent: (req.headers.get("user-agent") || "").slice(0, 200)
    });
  } catch {
    return;
  }
}








async function providerSaysSettled(orderId: string): Promise<{ settled: boolean; status: string; grossAmount: string; paymentType: string; transactionId: string; why: string }> {
  const empty = { settled: false, status: "", grossAmount: "", paymentType: "", transactionId: "" };
  const request = snapStatusRequest({ orderId, serverKey: MIDTRANS_SERVER_KEY, environment: MIDTRANS_ENVIRONMENT });
  if (!request) return { ...empty, why: "there is no order id to ask about" };
  try {
    const response = await fetch(request.url, { method: request.method, headers: request.headers });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return { ...empty, why: `the provider answered ${response.status} when asked about that order` };
    }
    const answer = providerSettlement(payload);
    return { ...answer, why: `the provider reports ${answer.status || "nothing"} for that order` };
  } catch (error) {
    return { ...empty, why: `the provider could not be asked: ${(error as Error).message}` };
  }
}















async function invoiceForOrder(orderId: string): Promise<InvoiceRow | null> {
  const supabase = await db();
  const byAttempt = await supabase.from("opera_invoices").select("*").contains("provider_order_ids", [orderId]).maybeSingle();
  if (byAttempt.data) return byAttempt.data;
  const byId = await supabase.from("opera_invoices").select("*").eq("id", orderId).maybeSingle();
  return byId.data || null;
}










async function creditTopUp(invoice: InvoiceRow): Promise<string | null> {
  const priced = Array.isArray(invoice.lines?.priced) ? invoice.lines.priced : [];
  if (!priced.some((line) => line.kind === DEPOSIT_KIND)) return null;
  if (!UUID_SHAPE.test(String(invoice.customer_id || ""))) {
    log.error("WALLET_TOPUP_UNOWNED", invoice.id);
    return "the top-up names no wallet owner";
  }
  const out = await walletRpc("opera_wallet_credit", {
    p_owner: invoice.customer_id,
    p_amount_cents: Number(invoice.amount_cents),
    p_ref: invoice.id,
    p_note: "QRIS top-up"
  });
  return out.credited ? "the wallet was credited" : "the wallet was already credited";
}

async function markPaid(notification: Record<string, unknown>): Promise<{ ok: boolean; why?: string; invoice?: string; retry?: boolean; wallet?: string | null }> {
  const supabase = await db();
  const orderId = String(notification.order_id || "");
  const invoice = await invoiceForOrder(orderId);
  if (!invoice) return { ok: false, why: "no invoice with that order id" };

  if (!isSettled(notification)) {
    const status = String(notification.transaction_status || notification.status || "").toLowerCase();
    const terminal = ["expire", "deny", "cancel", "failure"].includes(status);
    const current = String(invoice.provider_order_id || "") === orderId;
    if (terminal && current) {
      const { error } = await supabase.from("opera_invoices")
        .update({ pay_url: null, pay_url_expires_at: null })
        .eq("id", invoice.id)
        .eq("status", "open");
      if (error) throw new Error(`the payment link was not cleared: ${error.message}`);
      return { ok: false, why: "the transaction is not settled; the provider closed the current payment link", retry: false };
    }
    return { ok: false, why: "the transaction is not settled", retry: false };
  }

  const paidCents = paidAmountCents(notification.gross_amount, invoice.currency);
  if (paidCents === null || paidCents !== Number(invoice.amount_cents)) {
    return { ok: false, why: `the paid amount (${String(notification.gross_amount)}) is not the invoice amount (${invoice.amount_cents} cents)` };
  }
  if (!needsClosing(invoice)) {
    const wallet = await creditTopUp(invoice);
    await activatePlanFromInvoice(invoice);
    return { ok: true, invoice: invoice.id, wallet, why: `the invoice was already paid at ${invoice.paid_at}` };
  }
  const wallet = await creditTopUp(invoice);
  await activatePlanFromInvoice(invoice);
  const paidMethod = String(notification.payment_type || "").trim();
  const transactionId = String(notification.transaction_id || "").trim();
  const { data: closed, error: updateError } = await supabase.from("opera_invoices")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      paid_method: paidMethod || null,
      provider_transaction_id: transactionId || null
    })
    .eq("id", invoice.id)
    .is("paid_at", null)
    .select("id");
  if (updateError) throw new Error(`invoice not closed: ${updateError.message}`);
  if (!closed || closed.length === 0) return { ok: true, invoice: invoice.id, wallet, why: "another notification closed the invoice first" };
  return { ok: true, invoice: invoice.id, wallet };
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", ...headers }
});






const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function walletOwner(req: Request, body: Record<string, unknown>): Promise<string | null> {
  const header = req.headers.get("authorization") || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (bearer && bearer !== BILLING_TOKEN) {
    const supabase = await db();
    const { data } = await supabase.auth.getUser(bearer);
    if (data?.user?.id) return data.user.id;
  }
  const deviceName = String(body.device_name || body.deviceName || "").trim();
  const deviceToken = String(body.device_token || body.deviceToken || "").trim();
  if (!deviceName || !deviceToken) return null;
  const supabase = await db();
  const { data } = await supabase.from("opera_devices")
    .select("user_id")
    .eq("device_name", deviceName)
    .eq("token_hash", await sha256(deviceToken.toLowerCase()))
    .maybeSingle();
  const owner = (data as { user_id?: string | null } | null)?.user_id;
  return owner && UUID_SHAPE.test(owner) ? owner : null;
}





async function sessionOrNull(req: Request): Promise<string | null> {
  const header = req.headers.get("authorization") || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!bearer || bearer === BILLING_TOKEN) return null;
  const supabase = await db();
  const { data } = await supabase.auth.getUser(bearer);
  const id = data?.user?.id;
  return id && UUID_SHAPE.test(id) ? id : null;
}





async function activatePlanFromInvoice(invoice: InvoiceRow): Promise<void> {
  const lines = Array.isArray(invoice.lines?.priced) ? invoice.lines.priced : [];
  const purchased = lines.map((line) => line?.kind).filter((kind): kind is string => typeof kind === "string" && kind.startsWith("plan."));
  if (!purchased.length) return;
  const supabase = await db();
  for (const kind of purchased.slice(0, 1)) {
    const { error } = await supabase.rpc("opera_plan_activate_purchase", { p_owner: invoice.customer_id, p_kind: kind });
    if (error) log.error("PLAN_ACTIVATE_FAILED", `invoice ${invoice.id} -> ${kind}: ${error.message}`);
  }
}





async function walletRpc<T extends Record<string, unknown> = Record<string, unknown>>(name: string, args: Record<string, unknown>): Promise<T> {
  const supabase = await db();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name} refused: ${error.message}`);
  return (data || {}) as T;
}

async function walletNumber(name: string, args: Record<string, unknown>): Promise<number> {
  const supabase = await db();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name} refused: ${error.message}`);
  return Number(data || 0);
}





async function openTopUp(owner: string): Promise<{ url: string; amountCents: number }> {
  const out = await createInvoice({
    customer_id: owner,
    period: `wallet-${Date.now().toString(36)}`,
    lines: [{ kind: DEPOSIT_KIND, quantity: 1 }],
    rail: BILLING_RAIL
  });
  const base = BILLING_PAGE_URL || `${SUPABASE_URL}/functions/v1/navego-billing`;
  return {
    url: `${base}?invoice_id=${encodeURIComponent(out.invoice.id)}&token=${out.token}`,
    amountCents: Number(out.invoice.amount_cents)
  };
}

function walletDeps(req: Request) {
  return {
    owner: (body: Record<string, unknown>) => walletOwner(req, body),
    prices: async () => await priceList(await db()),
    balance: async (owner: string) => walletNumber("opera_wallet_balance", { p_owner: owner }),
    available: async (owner: string) => walletNumber("opera_wallet_available", { p_owner: owner }),
    history: async (owner: string) => {
      const supabase = await db();
      const [ledger, reservations] = await Promise.all([
        supabase.from("opera_ledger")
          .select("kind, amount_cents, note, ref, created_at, reservation_id")
          .eq("owner_id", owner)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase.from("opera_reservations")
          .select("id, kind, amount_cents, status, actions_planned, actions_actual, created_at, expires_at, closed_at")
          .eq("owner_id", owner)
          .order("created_at", { ascending: false })
          .limit(50)
      ]);
      if (ledger.error) throw new Error(`the ledger could not be read: ${ledger.error.message}`);
      if (reservations.error) throw new Error(`the reservations could not be read: ${reservations.error.message}`);



      const entries = [
        ...(ledger.data || []).map((row) => ({
          at: row.created_at,
          kind: row.kind,
          amountCents: Number(row.amount_cents),
          note: row.note || null,
          reservationId: row.reservation_id || null
        })),
        ...(reservations.data || []).map((row) => ({
          at: row.created_at,
          kind: `reservation.${row.status}`,
          amountCents: Number(row.amount_cents),
          note: row.kind,
          reservationId: row.id,
          actionsPlanned: row.actions_planned,
          actionsActual: row.actions_actual,
          closedAt: row.closed_at
        }))
      ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 50);
      return entries;
    },
    reserve: (args: { owner: string; kind: string; amountCents: number; actionsPlanned: number }) => walletRpc<ReserveOutcome>("opera_wallet_reserve", {
      p_owner: args.owner,
      p_kind: args.kind,
      p_amount_cents: args.amountCents,
      p_actions_planned: args.actionsPlanned
    }),
    settle: (args: { owner: string; reservationId: string; artifactHash: string; actionsActual: number | null }) => walletRpc<SettleOutcome>("opera_wallet_settle", {
      p_reservation: args.reservationId,
      p_owner: args.owner,
      p_artifact_hash: args.artifactHash,
      p_actions_actual: args.actionsActual
    }),
    refund: (args: { owner: string; reservationId: string; reason: string | null }) => walletRpc<SettleOutcome>("opera_wallet_refund", {
      p_reservation: args.reservationId,
      p_owner: args.owner,
      p_reason: args.reason
    }),
    depositTopUp: (owner: string) => openTopUp(owner)
  };
}





async function qrisSvgFor(payload: string): Promise<string | null> {
  try {
    const { default: QRCode } = await import("qrcode");
    return await QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  } catch (error) {
    log.error("QRIS_SVG_FAILED", error instanceof Error ? error.message : String(error));
    return null;
  }
}





async function qrisSvgForInvoice(invoice: InvoiceRow): Promise<string | null> {
  if (BILLING_RAIL !== "qris-self") return null;
  if (String(invoice.currency || "").toUpperCase() !== "IDR") return null;
  if (String(invoice.status || "") !== "open") return null;
  if (!QRIS_STATIC_PAYLOAD) return null;
  const amount = providerAmount(Number(invoice.amount_cents), invoice.currency);
  if (!amount) return null;
  const dynamic = toDynamicQris(QRIS_STATIC_PAYLOAD, amount);
  if (!dynamic) return null;
  return qrisSvgFor(dynamic);
}




async function fetchFeedOnce(accessToken: string, startTime: string): Promise<{ status: number; body: unknown }> {
  const now = new Date();
  const query = feedQuery({
    merchantId: GOBIZ_MERCHANT_ID,
    from: 0,
    size: 100,
    startTime,
    endTime: now.toISOString()
  });
  if (!query) return { status: 400, body: { error: "the feed query could not be built" } };
  const headers = feedHeaders({ accessToken, uniqueId: GOBIZ_DEVICE_ID });
  if (!headers) return { status: 400, body: { error: "the GoBiz session is not configured" } };
  const response = await fetch(`${FEED_URL}?${query}`, { headers });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

async function refreshGoBizToken(): Promise<string | null> {
  const body = refreshBody(GOBIZ_REFRESH_TOKEN);
  const headers = sessionHeaders({ accessToken: GOBIZ_ACCESS_TOKEN, uniqueId: GOBIZ_DEVICE_ID });
  if (!body || !headers) return null;
  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({})) as Record<string, unknown>;
    const inner = (data.data || {}) as Record<string, unknown>;
    const token = typeof data.access_token === "string" ? data.access_token : typeof inner.access_token === "string" ? inner.access_token : null;
    return response.ok ? token : null;
  } catch {
    return null;
  }
}




async function closeFromFeed(match: { invoiceId: string; transactionId: string; method: string }): Promise<boolean> {
  const supabase = await db();
  const { data: closed, error } = await supabase.from("opera_invoices")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      paid_method: match.method || "qris",
      provider_transaction_id: match.transactionId
    })
    .eq("id", match.invoiceId)
    .eq("status", "open")
    .is("paid_at", null)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`the feed-paid invoice could not be closed: ${error.message}`);
  if (!closed) return false;
  await creditTopUp(closed);
  await activatePlanFromInvoice(closed);
  return true;
}

async function runQrisDetect(): Promise<Record<string, unknown>> {
  if (!GOBIZ_ACCESS_TOKEN || !GOBIZ_MERCHANT_ID || !GOBIZ_DEVICE_ID) {
    return { ok: false, why: "the GoBiz session is not configured on this function" };
  }



  const supabase = await db();
  const { data: openInvoices, error } = await supabase.from("opera_invoices")
    .select("*").eq("status", "open").eq("provider", "qris-self").order("created_at", { ascending: true });
  if (error) throw new Error(`open invoices unreadable: ${error.message}`);



  const oldest = (openInvoices || []).map((invoice) => Date.parse(String(invoice.created_at || ""))).filter((ms) => Number.isFinite(ms)).sort((a, b) => a - b)[0];
  const startTime = new Date(Math.max(oldest || Date.now() - 24 * 3600 * 1000, Date.now() - 7 * 86400000)).toISOString();




  const { data: usedRows, error: usedError } = await supabase.from("opera_invoices")
    .select("provider_transaction_id").not("provider_transaction_id", "is", null);
  if (usedError) throw new Error(`spent transactions unreadable: ${usedError.message}`);
  const spent = new Set((usedRows || []).map((row) => String(row.provider_transaction_id || "")).filter(Boolean));

  let feed = await fetchFeedOnce(GOBIZ_ACCESS_TOKEN, startTime);
  if (feed.status === 401) {
    const renewed = await refreshGoBizToken();
    if (renewed) feed = await fetchFeedOnce(renewed, startTime);
  }
  if (feed.status !== 200) return { ok: false, why: `the feed answered ${feed.status}` };

  const seen = parseFeed(feed.body);
  const transactions = seen.filter((tx) => !spent.has(tx.id));
  const byUnit = {
    rupiah: matchOpenInvoices(openInvoices || [], transactions, "rupiah"),
    minor: matchOpenInvoices(openInvoices || [], transactions, "minor")
  };
  const plan = detectorPlan(QRIS_DETECTOR_MODE, byUnit);
  if (plan.mode === "live") {
    const closed = [];
    for (const match of plan.closes) {
      if (await closeFromFeed(match)) closed.push(match.invoiceId);
    }
    return { ok: true, mode: "live", closed, transactions: transactions.length };
  }
  log.warn("QRIS_DETECT_DRY", JSON.stringify({ wouldClose: plan.wouldClose, rupiah: plan.rupiahMatches.length, minor: plan.minorMatches.length, transactions: transactions.length, seen: seen.length, spent: spent.size }));
  return { ok: true, mode: "dry", wouldClose: plan.wouldClose, transactions: transactions.length, seen: seen.length, spent: spent.size };
}








Deno.serve(async (req: Request) => {

publishOperatorToken();




const cors = {
  "access-control-allow-origin": resolveAllowedOrigin(req, CORS_DEFAULT_ORIGINS) || "",
  "access-control-allow-headers": "authorization, content-type, apikey",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "cache-control": "no-store"
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(req.url);
  try {
    if (req.method === "GET") {



      if (url.searchParams.get("prices") === "1") {
        const supabase = await db();
        const { data, error } = await supabase.from("opera_price_list")
          .select("kind, unit, amount_cents, currency")
          .eq("active", true)
          .or("kind.eq.wallet.deposit,kind.like.task.%")
          .order("amount_cents", { ascending: true });
        if (error) throw new Error(`the price list is unreadable: ${error.message}`);
        return json({ ok: true, prices: data || [] }, 200, cors);
      }
      const invoiceId = url.searchParams.get("invoice_id") || "";
      const token = url.searchParams.get("token") || "";
      if (!invoiceId || !token) return json({ error: "invoice_id and token are required" }, 400, cors);
      const invoice = await readInvoice(invoiceId, token);
      if (url.searchParams.get("format") === "json") return json({ invoice }, 200, cors);
      const canRefresh = Boolean(MIDTRANS_SERVER_KEY)
        && snapPaymentMethods(invoice.amount_cents, invoice.currency).chargeable;
      return new Response(invoicePage(invoice, {
        token,
        bank: BILLING_BANK,
        canRefresh,
        refreshFailed: url.searchParams.get("refresh") === "failed",
        qrisSvg: await qrisSvgForInvoice(invoice)
      }), { headers: pageHeaders(cors) });
    }
    if (req.method === "POST") {
      const body = await readBody(req);



      const USD_PLANS = ["plan.usd-1", "plan.usd-3", "plan.usd-5", "plan.usd-7", "plan.usd-9", "plan.usd-17", "plan.usd-33"];

const looksLikePaypalWebhook = body.event_type != null && typeof body.event_type === "string" && Boolean(req.headers.get("paypal-transmission-id"));
      if (looksLikePaypalWebhook) {
        const headers = {
          'paypal-transmission-id': req.headers.get("paypal-transmission-id") || undefined,
          'paypal-transmission-sig': req.headers.get("paypal-transmission-sig") || undefined,
          'paypal-transmission-time': req.headers.get("paypal-transmission-time") || undefined,
          'paypal-cert-url': req.headers.get("paypal-cert-url") || undefined,
          'paypal-auth-algo': req.headers.get("paypal-auth-algo") || undefined
        };
        const eventBody = body as Record<string, unknown>;
        const env = paypalEnvironment();
        const ok = await verifyPaypalWebhook(env, headers, eventBody).catch(() => false);
        if (!ok) return json({ ok: false, error: "the paypal webhook signature was not recognised" }, 400, cors);
        const type = String(eventBody.event_type ?? "");
        if (type === "PAYMENT.CAPTURE.COMPLETED" || type === "PAYMENT.SALE.COMPLETED") {
          const event = eventBody as { resource?: { supplementary_data?: { related_ids?: { order_id?: string } }; id?: string } };
          const related = event.resource?.supplementary_data?.related_ids?.order_id || event.resource?.id;
          const orderId = String(related || "");
          const order = orderId ? await readPaypalOrder(env, orderId) : null;
          if (!order) return json({ ok: false, error: 'the PayPal order could not be read' }, 400, cors);
          const settlement = settlementFromPaypalOrder(orderId, order);
          if (!settlement) return json({ ok: false, error: 'the PayPal order is not a completed USD sale' }, 422, cors);
          const supabase = await db();
          const settled = await supabase.rpc("opera_paypal_settle_order", {
            p_environment: env.environment,
            p_order_id: settlement.orderId,
            p_actual_owner_id: settlement.owner,
            p_actual_plan: settlement.plan,
            p_actual_amount_cents: settlement.amountCents,
            p_actual_currency: settlement.currency,
            p_source: 'paypal-verified-webhook'
          });
          if (settled.error) return json({ error: `PayPal settlement failed: ${settled.error.message}` }, 502, cors);
          const state = settled.data as { ok?: boolean; status?: string; reason?: string; error?: string } | null;
          if (!state?.ok) return json({ error: state?.error || 'PayPal settlement was refused' }, 502, cors);
          if (state.status === 'review') return json({ ok: true, status: 'review', orderId, error: state.reason || 'the PayPal order needs review' }, 200, cors);
          if (state.status === 'activated') return json({ ok: true, status: 'activated', orderId }, 200, cors);
          if (state.status !== 'settled') return json({ error: `PayPal settlement is ${state.status || 'unreadable'}` }, 502, cors);
          const activation = await supabase.rpc("opera_paypal_activate_order", { p_environment: env.environment, p_order_id: orderId });
          if (activation.error) return json({ error: `plan activation failed: ${activation.error.message}` }, 502, cors);
          const activationState = activation.data as { ok?: boolean; status?: string; error?: string } | null;
          if (!activationState?.ok) return json({ error: activationState?.error || 'plan activation failed' }, 502, cors);
          return json({ ok: true, status: 'activated', orderId }, 200, cors);
        }
        return json({ ok: true }, 200, cors);
      }

      const looksLikeNotification = body.action === "notify"
        || (!body.action && Boolean(body.order_id) && Boolean(body.status_code));
      if (looksLikeNotification) {
        const notification = body as Record<string, unknown>;
        const signatureField = notification.signature_key != null
          ? "signature_key"
          : notification.signature != null ? "signature" : null;
        const signed = notificationSignatureValid(notification, MIDTRANS_SERVER_KEY);
        let judged = notification;
        let source = "the provider signed it";
        if (!signed) {
          const provider = await providerSaysSettled(String(notification.order_id || ""));
          if (!provider.settled) {
            await noteNotification(notification, signatureField, false, `the signature did not match (${KEY_SHAPE}) and ${provider.why}`, req);
            return json({ ok: false, error: "the notification was not signed by the provider" }, 400, cors);
          }
          judged = {
            order_id: notification.order_id,
            gross_amount: provider.grossAmount,
            transaction_status: provider.status,
            payment_type: provider.paymentType,
            transaction_id: provider.transactionId
          };
          source = `the signature did not match (${KEY_SHAPE}) and ${provider.why}`;
        }
        const out = await markPaid(judged);
        await noteNotification(notification, signatureField, out.ok, `${source}; ${out.why || "the invoice is closed"}`, req);

        return json(out, notificationAcknowledged(out) ? 200 : 400, cors);
      }





      if (body.action === "paypal-capture") {
        const owner = await sessionOrNull(req);
        if (!owner) return json({ error: "masuk dulu untuk menyelesaikan pembayaran" }, 401, cors);
        const orderId = String(body.orderId || "").trim();
        if (!orderId) return json({ error: "order id is required" }, 400, cors);
        const env = paypalEnvironment();
        try {
          const order = await readPaypalOrder(env, orderId);
          const units = (order as { purchase_units?: Array<{ custom_id?: string }> }).purchase_units ?? [];
          const parsed = planFromCustomId(String(units[0]?.custom_id ?? ""));
          const isGuest = parsed?.owner === 'guest';
          if (!parsed || (parsed.owner !== owner && !(isGuest && parsed.owner === 'guest'))) return json({ error: "this PayPal order belongs to another account" }, 403, cors);
          if (!USD_PLANS.includes(parsed.plan)) return json({ error: "plan USD tidak dikenal" }, 400, cors);
          let claimedByOwner = false;
          if (isGuest) {


            const quoteDb = await db();
            const { data: quoteRow } = await quoteDb.from("opera_paypal_orders")
              .select("owner_id, claimed_at, plan")
              .eq("environment", env.environment)
              .eq("order_id", orderId)
              .maybeSingle();
            if (!quoteRow?.claimed_at || quoteRow.owner_id !== owner || quoteRow.plan !== parsed.plan) {
              return json({ error: "this PayPal order belongs to another account" }, 403, cors);
            }
            claimedByOwner = true;
          }
          const alreadyCompleted = String((order as { status?: string }).status ?? "").toUpperCase() === "COMPLETED";
          if (!alreadyCompleted) await capturePaypalOrder(env, orderId);
          const completedOrder = await readPaypalOrder(env, orderId);
          const settlement = settlementFromPaypalOrder(orderId, completedOrder);
          if (!settlement) throw new Error('the completed PayPal order could not be read as a USD sale');
          const ownerMatches = settlement.owner === owner
            || (isGuest && claimedByOwner && settlement.owner === 'guest');
          if (!ownerMatches || settlement.plan !== parsed.plan) throw new Error('the completed PayPal order does not belong to this purchase');
          const supabase = await db();
          const settled = await supabase.rpc("opera_paypal_settle_order", {
            p_environment: env.environment,
            p_order_id: settlement.orderId,
            p_actual_owner_id: settlement.owner,
            p_actual_plan: settlement.plan,
            p_actual_amount_cents: settlement.amountCents,
            p_actual_currency: settlement.currency,
            p_source: 'paypal-api-capture'
          });
          if (settled.error) return json({ error: `PayPal settlement failed: ${settled.error.message}` }, 502, cors);
          const state = settled.data as { ok?: boolean; status?: string; reason?: string; error?: string } | null;
          if (!state?.ok) return json({ error: state?.error || 'PayPal settlement was refused' }, 502, cors);
          if (state.status === 'review') return json({ error: state.reason || 'the PayPal order needs review', orderId, status: 'review' }, 409, cors);
          if (state.status === 'activated') return json({ ok: true, plan: parsed.plan, status: "active", orderId }, 200, cors);
          if (state.status !== 'settled') return json({ error: `PayPal settlement is ${state.status || 'unreadable'}` }, 502, cors);
          const activation = await supabase.rpc("opera_paypal_activate_order", { p_environment: env.environment, p_order_id: orderId });
          if (activation.error) return json({ error: `plan activation failed: ${activation.error.message}` }, 502, cors);
          const activationState = activation.data as { ok?: boolean; status?: string; error?: string } | null;
          if (!activationState?.ok) return json({ error: activationState?.error || 'plan activation failed' }, 502, cors);
          return json({ ok: true, plan: parsed.plan, status: "active", orderId }, 200, cors);
        } catch (error) {
          return json({ error: error instanceof Error ? error.message : String(error) }, 502, cors);
        }
      }

      if (body.action === "paypal-buy") {
        const owner = await sessionOrNull(req);

        const guest = !owner && body.guest === true;
        if (!owner && !guest) return json({ error: "masuk dulu sebelum membeli plan USD" }, 401, cors);
        const plan = String(body.plan || "");
        if (!USD_PLANS.includes(plan)) return json({ error: "plan USD tidak dikenal" }, 400, cors);
        const supabase = await db();
        const { data: row, error: priceError } = await supabase.from("opera_price_list")
          .select("amount_cents, currency, unit")
          .eq("kind", plan)
          .eq("active", true)
          .maybeSingle();
        if (priceError || !row) return json({ error: "harga plan USD belum ada di daftar" }, 500, cors);
        const expectedAmount = planPriceCents(plan);
        if (Number(row.amount_cents) !== expectedAmount || String(row.currency).toUpperCase() !== 'USD') {
          return json({ error: "harga plan USD tidak cocok dengan harga resmi" }, 500, cors);
        }
        const env = paypalEnvironment();
        try {
          const order = await createPaypalOrder(env, {
            amountCents: expectedAmount,
            currency: String(row.currency),
            description: `Navego ${plan}`,
            customId: `${plan}:${guest ? 'guest' : owner}`
          });
          if (guest) {

            const guestToken = crypto.randomUUID();
            const quote = await supabase.rpc("opera_paypal_create_guest_order", {
              p_environment: env.environment,
              p_order_id: order.id,
              p_guest_token: guestToken,
              p_plan: plan,
              p_amount_cents: expectedAmount,
              p_currency: 'USD'
            });
            if (quote.error) return json({ error: `PayPal quote was not stored: ${quote.error.message}` }, 502, cors);
            const quoteState = quote.data as { ok?: boolean; error?: string } | null;
            if (!quoteState?.ok) return json({ error: quoteState?.error || 'PayPal guest quote was refused' }, 502, cors);
            return json({ ok: true, plan, orderId: order.id, approvalUrl: order.approvalUrl, guestToken, amountCents: expectedAmount, currency: 'USD' }, 200, cors);
          }
          const quote = await supabase.rpc("opera_paypal_create_order", {
            p_environment: env.environment,
            p_order_id: order.id,
            p_owner_id: owner,
            p_plan: plan,
            p_amount_cents: expectedAmount,
            p_currency: 'USD'
          });
          if (quote.error) return json({ error: `PayPal quote was not stored: ${quote.error.message}` }, 502, cors);
          const quoteState = quote.data as { ok?: boolean; error?: string } | null;
          if (!quoteState?.ok) return json({ error: quoteState?.error || 'PayPal quote was refused' }, 502, cors);
          return json({ ok: true, plan, orderId: order.id, approvalUrl: order.approvalUrl }, 200, cors);
        } catch (err) {
          return json({ error: err instanceof Error ? err.message : String(err) }, 502, cors);
        }
      }

      if (isWalletAction(String(body.action || ""))) {
        const out = await handleWalletAction(String(body.action), body, walletDeps(req));
        return json(out.body, out.status, cors);
      }



      if (body.action === "plan-subscribe") {
        const owner = await sessionOrNull(req);
        if (!owner) return json({ error: "masuk dulu untuk berlangganan" }, 401, cors);
        const plan = String(body.plan || "plan.usd-17");
        const allowed = ["plan.usd-17", "plan.usd-1", "plan.usd-3", "plan.usd-5", "plan.usd-7", "plan.usd-9", "plan.usd-17", "plan.usd-33"];
        if (!allowed.includes(plan)) return json({ error: "plan tidak dikenal" }, 400, cors);
        const supabase = await db();
        const { data: openRows } = await supabase.from("opera_invoices")
          .select("id, lines, status")
          .eq("customer_id", owner)
          .eq("status", "open")
          .order("created_at", { ascending: false })
          .limit(5);
        const reusable = (openRows || []).find((row) => {
          const lines = Array.isArray(row?.lines?.priced) ? row.lines.priced : [];
          return lines.some((line: Record<string, unknown> | null | undefined) => line?.kind === "plan.usd-17");
        });
        if (reusable) {
          const token = invoiceToken(String(reusable.id), BILLING_SECRET);
          const base = BILLING_PAGE_URL || `${SUPABASE_URL}/functions/v1/navego-billing`;
          const link = `${base}?invoice_id=${encodeURIComponent(String(reusable.id))}&token=${token}`;
          return json({ ok: true, url: link, invoice: reusable, reused: true }, 200, cors);
        }
        const date = new Date().toISOString().slice(0, 10);
        const out = await createInvoice({
          customer_id: owner,
          period: `plan-${date}-${Date.now().toString(36)}`,
          lines: [{ kind: "plan.usd-17", quantity: 1, description: "Plan Firm - 30 hari, kuota 5000 perintah per hari" }]
        });
        const base = BILLING_PAGE_URL || `${SUPABASE_URL}/functions/v1/navego-billing`;
        const link = `${base}?invoice_id=${encodeURIComponent(out.invoice.id)}&token=${out.token}`;
        return json({ ok: true, url: link, invoice: out.invoice }, 200, cors);
      }





      if (body.action === "wallet-sweep") {
        const token = req.headers.get("authorization") || "";
        if (!BILLING_TOKEN || token !== `Bearer ${BILLING_TOKEN}`) {
          return json({ error: "the operator token is missing or wrong" }, 401, cors);
        }
        const out = await walletRpc("opera_wallet_expire", { p_owner: null });
        return json({ ok: true, ...out }, 200, cors);
      }




      if (body.action === "qris-detect") {
        const token = req.headers.get("authorization") || "";
        if (!BILLING_TOKEN || token !== `Bearer ${BILLING_TOKEN}`) {
          return json({ error: "the operator token is missing or wrong" }, 401, cors);
        }
        return json(await runQrisDetect(), 200, cors);
      }






      if (body.action === "refresh-payment") {
        const invoiceId = String(body.invoice_id || "");
        const token = String(body.token || "");
        const page = new URL(req.url);
        page.search = new URLSearchParams({ invoice_id: invoiceId, token }).toString();
        const invoice = await readInvoice(invoiceId, token);
        const status = String(invoice.status || "");
        let failed = false;
        if (status !== "paid" && status !== "void" && payLinkState(invoice) !== "live") {
          if (MIDTRANS_SERVER_KEY && snapPaymentMethods(invoice.amount_cents, invoice.currency).chargeable) {
            try {
              const opened = await openNewAttempt(invoice, { customerId: invoice.customer_id });
              if (opened) {
                await writeInvoice({ id: invoice.id, ...opened }, invoice);
              } else {
                failed = true;
              }
            } catch (error) {
              const why = error instanceof Error ? error.message : String(error);
              if (error instanceof HttpError && error.status === 409) log.warn("PAYMENT_REFRESH_REFUSED", why);
              else log.error("PAYMENT_REFRESH_FAILED", why);
              failed = true;
            }
          } else {
            failed = true;
          }
        }
        if (failed) page.searchParams.set("refresh", "failed");
        return new Response(null, { status: 303, headers: { location: `${page.pathname}${page.search}`, ...cors } });
      }
      if (body.action === "settle-manual") {
        const token = req.headers.get("authorization") || "";
        if (!BILLING_TOKEN || token !== `Bearer ${BILLING_TOKEN}`) {
          return json({ error: "the operator token is missing or wrong" }, 401, cors);
        }
        const invoiceId = String(body.invoice_id || "");
        if (!invoiceId) return json({ error: "invoice_id is required" }, 400, cors);
        const invoice = await settleManual({ invoice_id: invoiceId, amount_cents: body.amount_cents, note: body.note });
        return json({ ok: true, invoice }, 200, cors);
      }
      if (body.action === "invoice") {
        const token = req.headers.get("authorization") || "";
        if (!BILLING_TOKEN || token !== `Bearer ${BILLING_TOKEN}`) {
          return json({ error: "the operator token is missing or wrong" }, 401, cors);
        }
        const customerId = String(body.customer_id || "");
        const period = String(body.period || "");
        if (!customerId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
          return json({ error: "customer_id and a YYYY-MM period are required" }, 400, cors);
        }
        const typed = Array.isArray(body.lines) ? body.lines as Line[] : [];
        const deliveries = Array.isArray(body.deliveries) ? body.deliveries as Record<string, unknown>[] : [];
        if (typed.length && deliveries.length) {
          return json({ error: "send either the manifest rows or the lines, not both: the amount has one source" }, 400, cors);
        }
        let lines = typed;
        if (deliveries.length) {
          const derived = linesFromDeliveries(deliveries);
          if (derived.refused.length) {
            return json({ error: "some deliveries cannot be billed", refused: derived.refused.map((row) => row.reason) }, 400, cors);
          }
          lines = derived.lines as Line[];
        }
        if (!lines.length) return json({ error: "no deliveries to charge for" }, 400, cors);
        const out = await createInvoice({ customer_id: customerId, period, lines });
        const base = BILLING_PAGE_URL || `${SUPABASE_URL}/functions/v1/navego-billing`;
        const link = `${base}?invoice_id=${encodeURIComponent(out.invoice.id)}&token=${out.token}`;
        return json({ invoice: out.invoice, url: link }, 200, cors);
      }
      return json({ error: "unknown action" }, 400, cors);
    }
    return json({ error: "method not allowed" }, 405, cors);
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    const status = error instanceof HttpError ? error.status : 500;
    log.error("BILLING_FAILED", why);
    return json({ error: why }, status, cors);
  }
});
