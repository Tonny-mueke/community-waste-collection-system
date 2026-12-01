// ============================================================
// WASTESMART - M-PESA PAYMENT PROMPTS
// ============================================================
const express = require("express");
const crypto = require("crypto");
const services = require("./integrations");
const rateLimit = require("./rateLimit");

// Result codes that mean the resident did not pay.
const FAILED_CODES = ["1", "1032", "1037", "2001"];

const same = (a, b) => {
  const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))];
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = function createMpesaRoutes({ pool, optionalResidentToken }) {
  const router = express.Router();

  async function settle(payment, status, note, receipt = null) {
    const [result] = await pool.query(
      `UPDATE payments SET status = ?, admin_note = ?,
         transaction_reference = COALESCE(?, transaction_reference),
         verified_at = CASE WHEN ? = 'Pending' THEN NULL ELSE NOW() END
       WHERE id = ? AND status = 'Pending'`,
      [status, note, receipt, status, payment.id]);
    if (result.affectedRows && status !== "Pending") {
      await pool.query(
        `INSERT INTO notifications (recipient_role, recipient_id, request_id, title, message)
         VALUES ('resident', ?, ?, 'Payment update', ?)`,
        [payment.resident_id, payment.request_id,
          `Your payment for request #${payment.request_id} was ${status === "Paid" ? "received" : "not completed"}.`]);
    }
  }

  router.get("/integrations", (req, res) => {
    res.json({
      mpesa: services.enabled.mpesa(),
      sms: services.enabled.sms(),
      email: services.enabled.email(),
    });
  });

  const promptLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: "Too many payment prompts. Please wait." });

  router.post("/payments/mpesa", optionalResidentToken, promptLimit, async (req, res) => {
    try {
      if (!req.resident) return res.status(401).json({ message: "Please log in to pay." });
      if (!services.enabled.mpesa()) return res.status(503).json({ message: "M-Pesa prompts are not set up yet." });

      const requestId = Number(req.body?.request_id);
      const phone = String(req.body?.phone || "").replace(/[\s-]/g, "");
      if (!Number.isSafeInteger(requestId) || requestId <= 0 || !/^(?:\+254|254|0)?[17]\d{8}$/.test(phone)) {
        return res.status(400).json({ message: "Choose a request and enter a valid M-Pesa number." });
      }

      const [requests] = await pool.query(
        `SELECT cr.id, COALESCE(cr.price_kes, wp.amount) AS amount
         FROM collection_requests cr
         LEFT JOIN waste_prices wp ON wp.waste_type = cr.waste_type
         WHERE cr.id = ? AND cr.resident_id = ? AND cr.status <> 'Cancelled'`,
        [requestId, req.resident.residentId]);
      if (!requests.length) return res.status(404).json({ message: "Request not found." });
      const amount = Math.ceil(Number(requests[0].amount));
      if (!amount) return res.status(409).json({ message: "The price for this waste type has not been set yet." });

      const [open] = await pool.query(
        "SELECT id FROM payments WHERE request_id = ? AND status IN ('Pending', 'Paid') LIMIT 1", [requestId]);
      if (open.length) return res.status(409).json({ message: "This request already has a pending or verified payment." });

      const [created] = await pool.query(
        `INSERT INTO payments (request_id, resident_id, amount, payment_method, status)
         VALUES (?, ?, ?, 'M-Pesa', 'Pending')`,
        [requestId, req.resident.residentId, amount]);

      try {
        const reply = await services.stkPush({ phone, amount, requestId });
        if (String(reply.ResponseCode) !== "0" || !reply.CheckoutRequestID) {
          throw new Error(reply.ResponseDescription || "Prompt refused.");
        }
        await pool.query("UPDATE payments SET checkout_request_id = ? WHERE id = ?",
          [reply.CheckoutRequestID, created.insertId]);
      } catch (error) {
        await pool.query(
          "UPDATE payments SET status = 'Rejected', admin_note = 'The M-Pesa prompt could not be sent.' WHERE id = ?",
          [created.insertId]);
        console.error("STK push failed:", error.message);
        return res.status(502).json({ message: "M-Pesa could not send the prompt. Please try again." });
      }

      return res.status(201).json({ message: "Check your phone and enter your M-Pesa PIN." });
    } catch (error) {
      console.error("M-Pesa payment error:", error);
      return res.status(500).json({ message: "Unable to start the payment." });
    }
  });

  // Asks M-Pesa about a payment whose result has not arrived.
  router.post("/payments/:id/check", optionalResidentToken, promptLimit, async (req, res) => {
    try {
      if (!req.resident) return res.status(401).json({ message: "Please log in." });
      const [rows] = await pool.query(
        `SELECT id, request_id, resident_id, checkout_request_id, transaction_reference FROM payments
         WHERE id = ? AND resident_id = ? AND status = 'Pending'`,
        [Number(req.params.id) || 0, req.resident.residentId]);
      const payment = rows[0];
      if (!payment?.checkout_request_id || !services.enabled.mpesa()) {
        return res.status(404).json({ message: "There is no M-Pesa prompt to check." });
      }
      let code = "";
      try {
        code = String((await services.stkQuery(payment.checkout_request_id)).ResultCode);
      } catch (error) {
        console.error("STK query failed:", error.message);
      }
      if (code === "0") await settle(payment, "Paid", "Confirmed by M-Pesa status check.");
      // A receipt means money may have moved, so a person must decide.
      else if (FAILED_CODES.includes(code) && !payment.transaction_reference) {
        await settle(payment, "Rejected", "M-Pesa reported that the payment was not completed.");
      } else return res.json({ message: "Not confirmed yet. Try again shortly." });
      return res.json({ message: "Payment status updated." });
    } catch (error) {
      console.error("Payment check error:", error);
      return res.status(500).json({ message: "Unable to check the payment." });
    }
  });

  // Safaricom calls this address. It is protected by the secret in the address.
  router.post("/mpesa/callback/:secret", async (req, res) => {
    if (!services.enabled.mpesa() || !same(req.params.secret, process.env.MPESA_CALLBACK_SECRET)) {
      return res.status(404).json({ message: "Route not found." });
    }
    try {
      const callback = req.body?.Body?.stkCallback;
      const [rows] = await pool.query(
        `SELECT id, request_id, resident_id, amount, checkout_request_id FROM payments
         WHERE checkout_request_id = ? AND status = 'Pending'`,
        [String(callback?.CheckoutRequestID || "")]);
      const payment = rows[0];

      if (payment && Number(callback.ResultCode) !== 0) {
        await settle(payment, "Rejected", String(callback.ResultDesc || "Payment not completed.").slice(0, 500));
      } else if (payment) {
        const items = Object.fromEntries(
          (callback.CallbackMetadata?.Item || []).map((item) => [item.Name, item.Value]));
        const receipt = String(items.MpesaReceiptNumber || "").slice(0, 15) || null;

        // Mark as paid only when the amount matches and M-Pesa confirms it.
        let confirmed = false;
        if (receipt && Number(items.Amount) === Number(payment.amount)) {
          try {
            confirmed = String((await services.stkQuery(payment.checkout_request_id)).ResultCode) === "0";
          } catch (error) {
            console.error("STK confirmation failed:", error.message);
          }
        }
        await settle(payment, confirmed ? "Paid" : "Pending",
          confirmed ? "Confirmed by M-Pesa." : "Callback received. Check the M-Pesa statement before verifying.",
          receipt);
      }
    } catch (error) {
      console.error("M-Pesa callback error:", error);
      return res.status(500).json({ ResultCode: 1, ResultDesc: "Error" });
    }
    return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  });

  return router;
};
