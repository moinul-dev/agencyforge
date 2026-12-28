// AgencyForge worker: bundle claim intake + owner admin, static assets otherwise.
// Claims are stored in KV (AF_KV). Activation stays manual (no unified login).
const METHODS = ["binance-usdt", "payoneer", "bkash", "nagad", "rocket", "upay"];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
function clean(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}
function isAdmin(request, env) {
  const key = request.headers.get("x-admin-key") || "";
  if (!env.ADMIN_KEY || key.length !== env.ADMIN_KEY.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ env.ADMIN_KEY.charCodeAt(i);
  return diff === 0;
}
async function rateLimit(kv, bucket, request, max) {
  // Per-IP daily cap (KV, best-effort). IP comes from Cloudflare, never stored raw in claims.
  if (!kv) return false;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const key = `rl:${bucket}:${day}:${ip}`;
  const count = parseInt((await kv.get(key)) || "0", 10);
  if (count >= max) return true;
  await kv.put(key, String(count + 1), { expirationTtl: 90000 });
  return false;
}


async function handleClaim(request, env) {
  if (request.headers.get("x-af-claim") !== "1") return json({ error: "Bad request." }, 400);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad request." }, 400); }
  if (clean(body.website, 50)) return json({ message: "Claim received." }); // honeypot
  const name = clean(body.name, 80);
  const email = clean(body.email, 120).toLowerCase();
  const method = clean(body.method, 30);
  const reference = clean(body.reference, 160);
  const note = clean(body.note, 500);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !reference || !METHODS.includes(method)) {
    return json({ error: "Please fill in your name, a valid email, payment method and transaction ID." }, 400);
  }
  if (!env.AF_KV) return json({ error: "Claim storage is not ready yet. Please email us your payment details instead." }, 503);

  if (await rateLimit(env.AF_KV, "claim", request, 10)) {
    return json({ error: "Too many claims from this connection today. Please email us instead." }, 429);
  }
  // Simple abuse guard: max 5 claims per email per day.
  const day = new Date().toISOString().slice(0, 10);
  const rateKey = `rate:${day}:${email}`;
  const count = parseInt((await env.AF_KV.get(rateKey)) || "0", 10);
  if (count >= 5) return json({ error: "Too many claims from this email today. Please email us instead." }, 429);
  await env.AF_KV.put(rateKey, String(count + 1), { expirationTtl: 90000 });

  const id = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  const claim = {
    id, name, email, method, reference, note,
    status: "pending", createdAt: new Date().toISOString(),
  };
  await env.AF_KV.put(`claim:${id}`, JSON.stringify(claim));
  return json({
    message: "Claim received ✓ We will check your payment manually and activate TrioForge Pro + MintCrawl Pro and deliver ClientForge Pro — usually within 24 hours. Watch your email.",
    id,
  });
}

async function listClaims(env) {
  if (!env.AF_KV) return json({ error: "Claim storage is not ready." }, 503);
  const listed = await env.AF_KV.list({ prefix: "claim:", limit: 200 });
  const claims = [];
  for (const k of listed.keys) {
    const raw = await env.AF_KV.get(k.name);
    if (raw) { try { claims.push(JSON.parse(raw)); } catch { /* skip */ } }
  }
  claims.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return json({ claims });
}

async function setStatus(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad request." }, 400); }
  const id = clean(body.id, 60);
  const status = clean(body.status, 20);
  if (!id || !["pending", "activated", "rejected"].includes(status)) {
    return json({ error: "Bad request." }, 400);
  }
  const raw = await env.AF_KV.get(`claim:${id}`);
  if (!raw) return json({ error: "Claim not found." }, 404);
  const claim = JSON.parse(raw);
  claim.status = status;
  claim.updatedAt = new Date().toISOString();
  await env.AF_KV.put(`claim:${id}`, JSON.stringify(claim));
  return json({ ok: true, claim });
}

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "content-security-policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "script-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self' https://fonts.gstatic.com; " +
    "base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/claim" && request.method === "POST") return handleClaim(request, env);
    if (url.pathname === "/api/admin/claims" && request.method === "GET") {
      if (await rateLimit(env.AF_KV, "admin", request, 60)) return json({ error: "Too many attempts. Try again later." }, 429);
      if (!isAdmin(request, env)) return json({ error: "Wrong admin key." }, 401);
      return listClaims(env);
    }
    if (url.pathname === "/api/admin/claims/status" && request.method === "POST") {
      if (await rateLimit(env.AF_KV, "admin", request, 60)) return json({ error: "Too many attempts. Try again later." }, 429);
      if (!isAdmin(request, env)) return json({ error: "Wrong admin key." }, 401);
      return setStatus(request, env);
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
    return out;
  },
};
