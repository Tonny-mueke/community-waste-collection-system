// ============================================================
// WASTESMART - PLATFORM ROUTES
// Counties | Zones | Estates | Prices | Dumping | Analytics
// ============================================================
const express = require("express");
const crypto = require("crypto");
const rateLimit = require("./rateLimit");

const WASTE_TYPES = ["General Waste", "Recyclable Waste", "Organic Waste", "Bulky Waste"];
const REPORT_STATUSES = ["Reported", "In Progress", "Cleared", "Rejected"];
const PHOTO_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_PHOTO_CHARS = 700000;
const PHONE_PATTERN = /^(?:\+254|254|0)?[17]\d{8}$/;

const toId = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
};
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

module.exports = function createPlatformRoutes({ pool, verifyAdminToken }) {
  const router = express.Router();

  // Wraps a handler so every route reports errors the same way.
  const handle = (handler) => async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "That record already exists." });
      }
      console.error(`${req.method} ${req.path} failed:`, error);
      return res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  };
  const bad = (res, message, code = 400) => res.status(code).json({ message });

  // ---------------- PUBLIC AREAS AND PRICES ----------------
  router.get("/areas", handle(async (req, res) => {
    const [counties] = await pool.query("SELECT id, name FROM counties ORDER BY name");
    const [zones] = await pool.query("SELECT id, county_id, name FROM zones ORDER BY name");
    const [estates] = await pool.query("SELECT id, zone_id, name FROM estates ORDER BY name");
    res.json({ counties, zones, estates });
  }));

  router.get("/prices", handle(async (req, res) => {
    const [rows] = await pool.query("SELECT waste_type, amount FROM waste_prices");
    res.json(rows);
  }));

  // ---------------- ADMIN: MANAGE AREAS AND PRICES ----------------
  router.post("/admin/counties", verifyAdminToken, handle(async (req, res) => {
    const name = text(req.body?.name, 100);
    if (name.length < 2) return bad(res, "Enter a county name.");
    await pool.query("INSERT INTO counties (name) VALUES (?)", [name]);
    res.status(201).json({ message: "County added." });
  }));

  router.post("/admin/zones", verifyAdminToken, handle(async (req, res) => {
    const name = text(req.body?.name, 150);
    const countyId = toId(req.body?.county_id);
    if (name.length < 2 || !countyId) return bad(res, "Choose a county and enter a zone name.");
    const [county] = await pool.query("SELECT id FROM counties WHERE id = ?", [countyId]);
    if (!county.length) return bad(res, "County not found.", 404);
    await pool.query("INSERT INTO zones (county_id, name) VALUES (?, ?)", [countyId, name]);
    res.status(201).json({ message: "Zone added." });
  }));

  router.post("/admin/estates", verifyAdminToken, handle(async (req, res) => {
    const name = text(req.body?.name, 150);
    const zoneId = toId(req.body?.zone_id);
    if (name.length < 2 || !zoneId) return bad(res, "Choose a zone and enter an estate name.");
    const [zone] = await pool.query("SELECT id FROM zones WHERE id = ?", [zoneId]);
    if (!zone.length) return bad(res, "Zone not found.", 404);
    await pool.query("INSERT INTO estates (zone_id, name) VALUES (?, ?)", [zoneId, name]);
    res.status(201).json({ message: "Estate added." });
  }));

  router.put("/admin/prices", verifyAdminToken, handle(async (req, res) => {
    const wasteType = req.body?.waste_type;
    const amount = Number(req.body?.amount);
    if (!WASTE_TYPES.includes(wasteType) || !Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return bad(res, "Choose a waste type and enter a valid price.");
    }
    await pool.query(
      `INSERT INTO waste_prices (waste_type, amount) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE amount = VALUES(amount)`,
      [wasteType, amount]
    );
    res.json({ message: "Price saved. It applies to new requests." });
  }));

  // ---------------- ADMIN: STAFF CONTROLS ----------------
  router.patch("/admin/staff/:id/zone", verifyAdminToken, handle(async (req, res) => {
    const staffId = toId(req.params.id);
    const empty = req.body?.zone_id === null || req.body?.zone_id === "";
    const zoneId = empty ? null : toId(req.body?.zone_id);
    if (!staffId || (!empty && !zoneId)) return bad(res, "Invalid staff member or zone.");
    if (zoneId) {
      const [zone] = await pool.query("SELECT id FROM zones WHERE id = ?", [zoneId]);
      if (!zone.length) return bad(res, "Zone not found.", 404);
    }
    const [result] = await pool.query(
      `UPDATE staff SET zone_id = ?,
         county_id = COALESCE((SELECT county_id FROM zones WHERE id = ?), county_id)
       WHERE id = ?`,
      [zoneId, zoneId, staffId]);
    if (!result.affectedRows) return bad(res, "Staff member not found.", 404);
    res.json({ message: "Staff zone updated." });
  }));

  router.patch("/admin/staff/:id/active", verifyAdminToken, handle(async (req, res) => {
    const staffId = toId(req.params.id);
    const active = req.body?.is_active;
    if (!staffId || typeof active !== "boolean") return bad(res, "Invalid staff update.");

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [staff] = await connection.query("SELECT id FROM staff WHERE id = ? FOR UPDATE", [staffId]);
      if (!staff.length) {
        await connection.rollback();
        return bad(res, "Staff member not found.", 404);
      }
      if (!active) {
        const [jobs] = await connection.query(
          `SELECT id FROM collection_requests
           WHERE (driver_id = ? OR picker_id = ?)
           AND status NOT IN ('Completed', 'Cancelled') LIMIT 1`,
          [staffId, staffId]
        );
        if (jobs.length) {
          await connection.rollback();
          return bad(res, `Reassign or cancel request #${jobs[0].id} before deactivating this account.`, 409);
        }
        await connection.query("UPDATE driver_locations SET is_on_duty = 0 WHERE driver_id = ?", [staffId]);
      }
      await connection.query("UPDATE staff SET is_active = ? WHERE id = ?", [active ? 1 : 0, staffId]);
      await connection.commit();
      res.json({ message: active ? "Staff account activated." : "Staff account deactivated." });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }));

  // ---------------- ILLEGAL DUMPING: PUBLIC ----------------
  const reportLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: "Report limit reached. Please try again later." });

  router.post("/dumping-reports", reportLimit, handle(async (req, res) => {
    const body = req.body || {};
    const location = text(body.location, 255);
    const description = text(body.description, 2000);
    const reporterName = text(body.reporter_name, 100);
    const reporterPhone = text(body.reporter_phone, 20).replace(/[\s-]/g, "");
    const zoneId = body.zone_id ? toId(body.zone_id) : null;
    const hasLat = body.latitude !== null && body.latitude !== undefined && body.latitude !== "";
    const hasLng = body.longitude !== null && body.longitude !== undefined && body.longitude !== "";
    const latitude = hasLat ? Number(body.latitude) : null;
    const longitude = hasLng ? Number(body.longitude) : null;
    const photo = body.photo || null;

    if (location.length < 2) return bad(res, "Describe where the waste is.");
    if (description.length < 10) return bad(res, "Describe the dumping in at least 10 characters.");
    if (reporterPhone && !PHONE_PATTERN.test(reporterPhone)) return bad(res, "Enter a valid Kenyan phone number or leave it empty.");
    if (hasLat !== hasLng || (hasLat && !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180))) {
      return bad(res, "Invalid GPS position.");
    }
    if (photo && (typeof photo !== "string" || photo.length > MAX_PHOTO_CHARS || !PHOTO_PATTERN.test(photo))) {
      return bad(res, "Attach a JPG, PNG or WebP photo under 500 KB.");
    }

    let countyId = null;
    if (body.zone_id) {
      const [zone] = zoneId ? await pool.query("SELECT county_id FROM zones WHERE id = ?", [zoneId]) : [[]];
      if (!zone.length) return bad(res, "Choose a valid zone.");
      countyId = zone[0].county_id;
    }

    const trackingCode = crypto.randomBytes(5).toString("hex").toUpperCase();
    const [result] = await pool.query(
      `INSERT INTO dumping_reports
       (tracking_code, county_id, zone_id, location, description, latitude, longitude,
        photo, reporter_name, reporter_phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [trackingCode, countyId, zoneId, location, description, latitude, longitude,
        photo, reporterName || null, reporterPhone || null]
    );
    await pool.query(
      `INSERT INTO notifications (recipient_role, recipient_id, request_id, county_id, title, message)
       VALUES ('admin', 0, NULL, ?, 'Illegal dumping reported', ?)`,
      [countyId, `Dumping report #${result.insertId} was submitted.`]
    );
    res.status(201).json({ message: "Report received. Thank you.", trackingCode });
  }));

  router.get("/dumping-reports/track/:code", handle(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT tracking_code, location, status, created_at, resolved_at
       FROM dumping_reports WHERE tracking_code = ?`,
      [String(req.params.code).trim().toUpperCase()]
    );
    if (!rows.length) return bad(res, "No report found with that code.", 404);
    res.json(rows[0]);
  }));

  // ---------------- ILLEGAL DUMPING: ADMIN ----------------
  router.get("/admin/dumping-reports", verifyAdminToken, handle(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT r.id, r.tracking_code, r.location, r.description, r.latitude, r.longitude,
              r.reporter_name, r.reporter_phone, r.status, r.admin_note,
              r.created_at, r.resolved_at, z.name AS zone_name, c.name AS county_name,
              (r.photo IS NOT NULL) AS has_photo
       FROM dumping_reports r
       LEFT JOIN zones z ON z.id = r.zone_id
       LEFT JOIN counties c ON c.id = r.county_id
       WHERE (? IS NULL OR r.county_id = ?)
       ORDER BY r.created_at DESC LIMIT 200`,
      [req.admin.county_id, req.admin.county_id]
    );
    res.json(rows);
  }));

  router.get("/admin/dumping-reports/:id/photo", verifyAdminToken, handle(async (req, res) => {
    const [rows] = await pool.query("SELECT photo FROM dumping_reports WHERE id = ?", [toId(req.params.id)]);
    if (!rows.length || !rows[0].photo) return bad(res, "Photo not found.", 404);
    res.json({ photo: rows[0].photo });
  }));

  router.patch("/admin/dumping-reports/:id", verifyAdminToken, handle(async (req, res) => {
    const id = toId(req.params.id);
    const status = req.body?.status;
    if (!id || !REPORT_STATUSES.includes(status)) return bad(res, "Choose a valid report status.");
    const [result] = await pool.query(
      `UPDATE dumping_reports
       SET status = ?, admin_note = COALESCE(?, admin_note),
           resolved_at = CASE WHEN ? IN ('Cleared', 'Rejected') THEN NOW() ELSE NULL END
       WHERE id = ?`,
      [status, text(req.body?.admin_note, 500) || null, status, id]
    );
    if (!result.affectedRows) return bad(res, "Report not found.", 404);
    res.json({ message: "Report updated." });
  }));

  // ---------------- OPERATIONS ANALYTICS ----------------
  router.get("/admin/analytics", verifyAdminToken, handle(async (req, res) => {
    const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    // A county administrator always sees their own county.
    const countyId = req.admin.county_id || toId(req.query.county_id);
    const countyFilter = countyId ? "AND z.county_id = ?" : "";
    const params = countyId ? [days, countyId] : [days];
    const requestSource = `FROM collection_requests cr
      LEFT JOIN zones z ON z.id = cr.zone_id
      WHERE cr.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${countyFilter}`;

    const [totals] = await pool.query(
      `SELECT COUNT(*) AS total,
              SUM(cr.status = 'Completed') AS completed,
              SUM(cr.status = 'Cancelled') AS cancelled,
              AVG(CASE WHEN cr.status = 'Completed'
                  THEN TIMESTAMPDIFF(MINUTE, cr.created_at, cr.completed_at) END) / 60 AS avg_hours
       ${requestSource}`, params);
    const [byZone] = await pool.query(
      `SELECT COALESCE(z.name, 'No zone') AS zone_name, COUNT(*) AS total,
              SUM(cr.status = 'Completed') AS completed,
              AVG(CASE WHEN cr.status = 'Completed'
                  THEN TIMESTAMPDIFF(MINUTE, cr.created_at, cr.completed_at) END) / 60 AS avg_hours
       ${requestSource}
       GROUP BY z.id, z.name ORDER BY total DESC`, params);
    const [byWasteType] = await pool.query(
      `SELECT cr.waste_type, COUNT(*) AS total, SUM(cr.status = 'Completed') AS completed
       ${requestSource}
       GROUP BY cr.waste_type ORDER BY total DESC`, params);
    const [dumping] = await pool.query(
      `SELECT r.status, COUNT(*) AS total FROM dumping_reports r
       WHERE r.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ${countyId ? "AND r.county_id = ?" : ""}
       GROUP BY r.status`, params);

    res.json({ days, totals: totals[0], byZone, byWasteType, dumping });
  }));

  return router;
};
