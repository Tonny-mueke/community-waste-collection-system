// ============================================================
// WASTESMART - ZONE ROUNDS AND COUNTY ADMINISTRATORS
// ============================================================
const express = require("express");
const bcrypt = require("bcrypt");
const { planRoute } = require("./routePlanner");

const MAX_STOPS = 25;
const toId = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
};
// Today's date in Kenya, as YYYY-MM-DD.
const kenyaNow = () => new Date(Date.now() + 3 * 60 * 60 * 1000);
const today = () => kenyaNow().toISOString().slice(0, 10);

class Refused extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}

async function checkTeam(db, driverId, pickerId) {
  const [drivers] = await db.query(
    "SELECT id FROM staff WHERE id = ? AND role = 'driver' AND is_active = 1 FOR UPDATE", [driverId]);
  if (!drivers.length) throw new Refused("Choose an active driver.", 400);
  if (pickerId) {
    const [pickers] = await db.query(
      "SELECT id FROM staff WHERE id = ? AND role = 'picker' AND is_active = 1 FOR UPDATE", [pickerId]);
    if (!pickers.length) throw new Refused("Choose an active picker.", 400);
  }
}

// Puts a zone's waiting requests, due on or before the date, into one ordered round.
async function createRound(pool, { zoneId, date, driverId, pickerId }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await checkTeam(connection, driverId, pickerId);

    const [busy] = await connection.query(
      `SELECT id FROM collection_requests
       WHERE (driver_id = ? OR picker_id = ?) AND status NOT IN ('Completed', 'Cancelled') LIMIT 1`,
      [driverId, pickerId || 0]);
    if (busy.length) throw new Refused("The driver or picker still has open jobs.");

    const [waiting] = await connection.query(
      `SELECT id, resident_id, latitude, longitude FROM collection_requests
       WHERE zone_id = ? AND status = 'Pending' AND driver_id IS NULL AND collection_date <= ?
       ORDER BY collection_date, id LIMIT ${MAX_STOPS} FOR UPDATE`,
      [zoneId, date]);
    if (!waiting.length) throw new Refused("No waiting requests are due in this zone.");

    const [locations] = await connection.query(
      "SELECT latitude, longitude FROM driver_locations WHERE driver_id = ?", [driverId]);
    const plan = planRoute(waiting, locations[0]);

    const [round] = await connection.query(
      "INSERT INTO collection_rounds (zone_id, round_date, driver_id, picker_id) VALUES (?, ?, ?, ?)",
      [zoneId, date, driverId, pickerId || null]);

    for (const [index, stop] of plan.stops.entries()) {
      await connection.query(
        `UPDATE collection_requests
         SET driver_id = ?, picker_id = ?, driver_status = 'Assigned', picker_status = ?,
             status = 'Scheduled', round_id = ?, stop_order = ?
         WHERE id = ?`,
        [driverId, pickerId || null, pickerId ? "Assigned" : "Unassigned", round.insertId, index + 1, stop.id]);
      if (stop.resident_id) {
        await connection.query(
          `INSERT INTO notifications (recipient_role, recipient_id, request_id, title, message)
           VALUES ('resident', ?, ?, 'Collection scheduled', ?)`,
          [stop.resident_id, stop.id, `Request #${stop.id} is on the collection round for ${date}.`]);
      }
    }

    for (const [role, id] of [["driver", driverId], ["picker", pickerId]]) {
      if (!id) continue;
      await connection.query(
        `INSERT INTO notifications (recipient_role, recipient_id, request_id, title, message)
         VALUES (?, ?, ?, 'New collection round', ?)`,
        [role, id, plan.stops[0].id, `You have ${plan.stops.length} stops on ${date}.`]);
    }

    await connection.commit();
    return { roundId: round.insertId, stops: plan.stops.length, distanceKm: plan.distanceKm };
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") throw new Refused("This zone already has a round on that date.");
    throw error;
  } finally {
    connection.release();
  }
}

// Creates today's rounds for zones whose weekly collection day is today.
async function runSchedules(pool) {
  const [due] = await pool.query(
    "SELECT zone_id, driver_id, picker_id FROM zone_schedules WHERE weekday = ?",
    [kenyaNow().getUTCDay()]);
  for (const row of due) {
    try {
      await createRound(pool, {
        zoneId: row.zone_id, date: today(), driverId: row.driver_id, pickerId: row.picker_id,
      });
    } catch (error) {
      // "Nothing due" and "already created" are normal. The next check retries.
      if (!(error instanceof Refused)) console.error("Scheduled round failed:", error);
    }
  }
}

function routes({ pool, verifyAdminToken, verifyStaffToken }) {
  const router = express.Router();
  const handle = (handler) => async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof Refused) return res.status(error.status).json({ message: error.message });
      if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "That record already exists." });
      console.error(`${req.method} ${req.path} failed:`, error);
      return res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  };

  router.get("/admin/rounds", verifyAdminToken, handle(async (req, res) => {
    const [rounds] = await pool.query(
      `SELECT r.id, r.zone_id, r.round_date, z.name AS zone_name, d.full_name AS driver_name,
              COUNT(cr.id) AS stops, SUM(cr.status = 'Completed') AS completed
       FROM collection_rounds r
       JOIN zones z ON z.id = r.zone_id
       LEFT JOIN staff d ON d.id = r.driver_id
       LEFT JOIN collection_requests cr ON cr.round_id = r.id
       GROUP BY r.id, r.zone_id, r.round_date, z.name, d.full_name
       ORDER BY r.round_date DESC, r.id DESC LIMIT 100`);
    const [schedules] = await pool.query(
      `SELECT s.zone_id, s.weekday, s.driver_id, s.picker_id, z.name AS zone_name,
              d.full_name AS driver_name
       FROM zone_schedules s
       JOIN zones z ON z.id = s.zone_id
       LEFT JOIN staff d ON d.id = s.driver_id
       ORDER BY s.weekday, z.name`);
    res.json({ rounds, schedules });
  }));

  router.post("/admin/rounds", verifyAdminToken, handle(async (req, res) => {
    const zoneId = toId(req.body?.zone_id);
    const driverId = toId(req.body?.driver_id);
    const pickerId = toId(req.body?.picker_id);
    const date = String(req.body?.round_date || "");
    if (!zoneId || !driverId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today()) {
      throw new Refused("Choose a zone, a driver, and today or a later date.", 400);
    }
    const result = await createRound(pool, { zoneId, date, driverId, pickerId });
    res.status(201).json({
      message: `Round created with ${result.stops} stops (about ${result.distanceKm} km in a straight line).`,
      ...result,
    });
  }));

  router.put("/admin/schedules", verifyAdminToken, handle(async (req, res) => {
    const zoneId = toId(req.body?.zone_id);
    const driverId = toId(req.body?.driver_id);
    const pickerId = toId(req.body?.picker_id);
    const weekday = Number(req.body?.weekday);
    if (!zoneId || !driverId || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      throw new Refused("Choose a zone, a weekday and a driver.", 400);
    }
    await checkTeam(pool, driverId, pickerId);
    await pool.query("DELETE FROM zone_schedules WHERE zone_id = ?", [zoneId]);
    await pool.query(
      "INSERT INTO zone_schedules (zone_id, weekday, driver_id, picker_id) VALUES (?, ?, ?, ?)",
      [zoneId, weekday, driverId, pickerId]);
    res.json({ message: "Weekly schedule saved." });
  }));

  router.delete("/admin/schedules/:zoneId", verifyAdminToken, handle(async (req, res) => {
    await pool.query("DELETE FROM zone_schedules WHERE zone_id = ?", [toId(req.params.zoneId)]);
    res.json({ message: "Schedule removed." });
  }));

  // The driver's or picker's open round stops, in order.
  async function openStops(staff) {
    const column = staff.role === "driver" ? "driver_id" : "picker_id";
    const [stops] = await pool.query(
      `SELECT id, location, estate, latitude, longitude, status, stop_order
       FROM collection_requests
       WHERE ${column} = ? AND round_id IS NOT NULL AND status NOT IN ('Completed', 'Cancelled')
       ORDER BY stop_order, id`,
      [staff.staffId]);
    return stops;
  }

  router.get("/staff/round", verifyStaffToken, handle(async (req, res) => {
    res.json(await openStops(req.staff));
  }));

  router.post("/staff/round/optimise", verifyStaffToken, handle(async (req, res) => {
    if (req.staff.role !== "driver") throw new Refused("Only drivers can reorder a round.", 403);
    const [locations] = await pool.query(
      "SELECT latitude, longitude FROM driver_locations WHERE driver_id = ?", [req.staff.staffId]);
    const plan = planRoute(await openStops(req.staff), locations[0]);
    for (const [index, stop] of plan.stops.entries()) {
      await pool.query("UPDATE collection_requests SET stop_order = ? WHERE id = ?", [index + 1, stop.id]);
    }
    res.json({ message: "Stops reordered from your last shared location." });
  }));

  // ---------------- ADMINISTRATOR ACCOUNTS ----------------
  router.get("/admin/me", verifyAdminToken, handle(async (req, res) => {
    res.json({ county_id: req.admin.county_id });
  }));

  router.get("/admin/admins", verifyAdminToken, handle(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT a.id, a.email, c.name AS county_name
       FROM admins a LEFT JOIN counties c ON c.id = a.county_id ORDER BY a.email`);
    res.json(rows);
  }));

  router.post("/admin/admins", verifyAdminToken, handle(async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const countyId = toId(req.body?.county_id);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || !countyId) {
      throw new Refused("Enter an email, a password of at least 12 characters, and a county.", 400);
    }
    const [county] = await pool.query("SELECT id FROM counties WHERE id = ?", [countyId]);
    if (!county.length) throw new Refused("County not found.", 404);
    const [existing] = await pool.query("SELECT id FROM admins WHERE email = ?", [email]);
    if (existing.length) throw new Refused("An administrator with this email already exists.");
    await pool.query(
      "INSERT INTO admins (email, password_hash, county_id) VALUES (?, ?, ?)",
      [email, await bcrypt.hash(password, 12), countyId]);
    res.status(201).json({ message: "County administrator created." });
  }));

  return router;
}

module.exports = { routes, runSchedules };
