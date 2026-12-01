// Outside services. Each stays switched off until its settings are in .env.
const env = (name) => String(process.env[name] || "").trim();
const has = (...names) => names.every((name) => env(name));

const enabled = {
  sms: () => has("AT_USERNAME", "AT_API_KEY"),
  email: () => has("BREVO_API_KEY", "EMAIL_FROM"),
  mpesa: () => has("MPESA_CONSUMER_KEY", "MPESA_CONSUMER_SECRET", "MPESA_SHORTCODE",
    "MPESA_PASSKEY", "MPESA_CALLBACK_URL", "MPESA_CALLBACK_SECRET"),
};

async function send(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${new URL(url).host} replied ${response.status}: ${data.errorMessage || data.message || ""}`);
  }
  return data;
}

const toKenyanNumber = (phone) => `+254${String(phone).replace(/\D/g, "").replace(/^(254|0)/, "")}`;

// ---------------- SMS (Africa's Talking) ----------------
async function sendSms(phone, message) {
  const username = env("AT_USERNAME");
  const host = username === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com";
  const body = new URLSearchParams({ username, to: toKenyanNumber(phone), message });
  if (env("AT_SENDER_ID")) body.set("from", env("AT_SENDER_ID"));
  const data = await send(`https://${host}/version1/messaging`, {
    method: "POST",
    headers: { apiKey: env("AT_API_KEY"), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const result = data.SMSMessageData?.Recipients?.[0];
  if (!result || result.status !== "Success") {
    throw new Error(`SMS not accepted: ${result?.status || data.SMSMessageData?.Message || "unknown reply"}`);
  }
}

// ---------------- EMAIL (Brevo) ----------------
const escapeHtml = (value) => String(value).replace(/[&<>"]/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function sendEmail(address, subject, message) {
  await send("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env("BREVO_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { email: env("EMAIL_FROM"), name: "WasteSmart" },
      to: [{ email: address }],
      subject,
      htmlContent: `<p>${escapeHtml(message)}</p>`,
    }),
  });
}

// Sends recent notifications by SMS and email. Each is attempted once.
async function deliverNotifications(pool) {
  if (!enabled.sms() && !enabled.email()) return;
  const [rows] = await pool.query(
    `SELECT id, recipient_role, recipient_id, title, message FROM notifications
     WHERE dispatched_at IS NULL AND recipient_role <> 'admin'
       AND created_at >= DATE_SUB(NOW(), INTERVAL 60 MINUTE)
     ORDER BY id LIMIT 20`);

  for (const note of rows) {
    // Claim the row first so it cannot be sent twice.
    const [claim] = await pool.query(
      "UPDATE notifications SET dispatched_at = NOW() WHERE id = ? AND dispatched_at IS NULL", [note.id]);
    if (!claim.affectedRows) continue;

    const table = note.recipient_role === "resident" ? "residents" : "staff";
    const [people] = await pool.query(`SELECT email, phone FROM ${table} WHERE id = ?`, [note.recipient_id]);
    if (!people.length) continue;

    const jobs = [];
    if (enabled.sms()) jobs.push(sendSms(people[0].phone, `WasteSmart: ${note.message}`));
    if (enabled.email()) jobs.push(sendEmail(people[0].email, `WasteSmart: ${note.title}`, note.message));
    for (const result of await Promise.allSettled(jobs)) {
      if (result.status === "rejected") console.error(`Notification ${note.id}:`, result.reason.message);
    }
  }
}

// ---------------- M-PESA (Daraja STK Push) ----------------
const mpesaHost = () =>
  env("MPESA_ENV") === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

async function mpesaPost(path, payload) {
  const basic = Buffer.from(`${env("MPESA_CONSUMER_KEY")}:${env("MPESA_CONSUMER_SECRET")}`).toString("base64");
  const auth = await send(`${mpesaHost()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
  });
  // Timestamp in Kenyan time: YYYYMMDDHHMMSS
  const timestamp = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().replace(/\D/g, "").slice(0, 14);
  const shortcode = env("MPESA_SHORTCODE");
  return send(`${mpesaHost()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${auth.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: Buffer.from(`${shortcode}${env("MPESA_PASSKEY")}${timestamp}`).toString("base64"),
      Timestamp: timestamp,
      ...payload,
    }),
  });
}

function stkPush({ phone, amount, requestId }) {
  const msisdn = toKenyanNumber(phone).slice(1);
  const type = env("MPESA_TRANSACTION_TYPE") || "CustomerPayBillOnline";
  const callback = `${env("MPESA_CALLBACK_URL").replace(/\/$/, "")}/api/mpesa/callback/${env("MPESA_CALLBACK_SECRET")}`;
  return mpesaPost("/mpesa/stkpush/v1/processrequest", {
    TransactionType: type,
    Amount: amount,
    PartyA: msisdn,
    PartyB: env("MPESA_TILL_NUMBER") || env("MPESA_SHORTCODE"),
    PhoneNumber: msisdn,
    CallBackURL: callback,
    AccountReference: `REQ${requestId}`,
    TransactionDesc: "Waste pickup",
  });
}

const stkQuery = (checkoutRequestId) =>
  mpesaPost("/mpesa/stkpushquery/v1/query", { CheckoutRequestID: checkoutRequestId });

module.exports = { enabled, sendSms, sendEmail, deliverNotifications, stkPush, stkQuery };
