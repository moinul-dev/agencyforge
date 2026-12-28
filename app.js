"use strict";
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- payment methods (values come from config.js, same as TrioForge) ---------- */
const PAY = window.AF_PAYMENT || {};
const ready = (v) => v && !String(v).startsWith("PLACEHOLDER");
function mfs(name, num) {
  return ready(num)
    ? `<b>${name} Personal</b> (Bangladesh) — email <b>${esc(PAY.supportEmail)}</b> first to confirm the exact ৳ amount for the $49 bundle, then <b>Send Money</b> to <code>${esc(num)}</code> and paste the transaction ID (TrxID) below.`
    : `${name} details are being set up — email ${esc(PAY.supportEmail)} and we will send them.`;
}
const METHODS = [
  ["binance-usdt", "Binance USDT — BNB Smart Chain (BEP20)", () =>
    ready(PAY.binanceUsdtAddress)
      ? `Send <b>49 USDT</b> to this Binance address — network <b>BNB Smart Chain (BEP20) only</b>:<br><code>${esc(PAY.binanceUsdtAddress)}</code><br>⚠️ Wrong network (TRC20/ERC20/etc.) = funds lost forever. Double-check the network before sending. Then paste the transaction ID (TxID) below.`
      : "Binance USDT details are being set up — email " + esc(PAY.supportEmail) + " and we will send them."],
  ["payoneer", "Payoneer USD (international) — contact first", () =>
    `Payoneer payment details are shared privately, not published here. Email <b>${esc(PAY.supportEmail)}</b> first and we will send you the Payoneer USD payment details for the $49 bundle. After paying, come back and paste the payment reference below.`],
  ["bkash", "bKash Personal (Bangladesh)", () => mfs("bKash", PAY.bkashNumber)],
  ["nagad", "Nagad Personal (Bangladesh)", () => mfs("Nagad", PAY.nagadNumber)],
  ["rocket", "Rocket Personal (Bangladesh)", () => mfs("Rocket", PAY.rocketNumber)],
  ["upay", "Upay Personal (Bangladesh)", () => mfs("Upay", PAY.upayNumber)],
];
const payMethod = $("#payMethod");
function renderMethod() {
  const m = METHODS.find((x) => x[0] === payMethod.value) || METHODS[0];
  $("#payInstructions").innerHTML = m[2]();
}
if (payMethod) {
  payMethod.innerHTML = METHODS.map((m) => `<option value="${m[0]}">${esc(m[1])}</option>`).join("");
  payMethod.addEventListener("change", renderMethod);
  renderMethod();
}

/* ---------- claim form ---------- */
const form = $("#claimForm");
if (form) form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const st = $("#claimStatus");
  const btn = $("#claimBtn");
  const data = Object.fromEntries(new FormData(form).entries());
  if (!data.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || !data.reference.trim()) {
    st.textContent = "Please fill in your name, a valid email, and the transaction ID after paying.";
    st.className = "status err";
    return;
  }
  btn.disabled = true;
  st.textContent = "Sending your claim for manual checking…";
  st.className = "status";
  try {
    const r = await fetch("/api/claim", {
      method: "POST",
      headers: { "content-type": "application/json", "x-af-claim": "1" },
      body: JSON.stringify(data),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Something went wrong. Please email us instead.");
    st.textContent = d.message;
    st.className = "status ok";
    form.reset();
    renderMethod();
  } catch (err) {
    st.textContent = err.message + (PAY.supportEmail ? ` You can also email ${PAY.supportEmail}.` : "");
    st.className = "status err";
  } finally {
    btn.disabled = false;
  }
});

/* ---------- owner admin (unlinked #owner route; server requires the key) ---------- */
function mountAdmin() {
  if ($("#admin")) return;
  const sec = document.createElement("section");
  sec.className = "slide-claim";
  sec.id = "admin";
  sec.innerHTML = `
    <h2>Owner admin — bundle claims</h2>
    <p class="lede-sm">Enter the AgencyForge admin key to load claims. The key is never stored in this browser.</p>
    <form id="adminForm" class="claim" style="max-width:40rem">
      <label>Admin key <input id="adminKey" type="password" autocomplete="off"></label>
      <button class="btn" type="submit">Load claims</button>
      <p id="adminStatus" class="status" role="status"></p>
    </form>
    <div id="adminOut"></div>`;
  document.querySelector("main").appendChild(sec);
  sec.scrollIntoView();
  $("#adminForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = $("#adminKey").value.trim();
    const st = $("#adminStatus");
    st.textContent = "Loading…"; st.className = "status";
    try {
      const r = await fetch("/api/admin/claims", { headers: { "x-admin-key": key } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Failed to load claims.");
      st.textContent = d.claims.length + " claim(s) found.";
      st.className = "status ok";
      $("#adminOut").innerHTML = d.claims.map((c) => `
        <article class="price-card" style="margin-top:1rem">
          <p><b>${esc(c.name)}</b> · ${esc(c.email)} · <b>${esc(c.status)}</b></p>
          <p class="fine">${esc(c.createdAt)} · method: ${esc(c.method)} · ref: ${esc(c.reference)}</p>
          ${c.note ? `<p>${esc(c.note)}</p>` : ""}
          <p>
            <button class="btn btn-small" data-act="activated" data-id="${esc(c.id)}">Mark activated</button>
            <button class="btn btn-small btn-ghost" data-act="rejected" data-id="${esc(c.id)}">Mark rejected</button>
          </p>
        </article>`).join("") || "<p>No claims yet.</p>";
      $("#adminOut").querySelectorAll("[data-act]").forEach((b) =>
        b.addEventListener("click", async () => {
          const r2 = await fetch("/api/admin/claims/status", {
            method: "POST",
            headers: { "content-type": "application/json", "x-admin-key": key },
            body: JSON.stringify({ id: b.dataset.id, status: b.dataset.act }),
          });
          if (r2.ok) { b.textContent = "Saved ✓"; }
          else { b.textContent = "Failed — retry"; }
        }));
    } catch (err) {
      st.textContent = err.message; st.className = "status err";
    }
  });
}
if (location.hash === "#owner" || new URLSearchParams(location.search).get("owner") === "1") mountAdmin();
