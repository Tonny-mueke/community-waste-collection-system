// Limits a county administrator to their own county.
// An administrator with no county (national) has full access.
// Anything not listed in RULES is refused to county administrators.

async function column(pool, sql, params) {
  const [rows] = await pool.query(sql, params);
  return new Set(rows.map((row) => Number(row.id)));
}

const sets = {
  requests: (pool, county) => column(pool,
    `SELECT cr.id FROM collection_requests cr
     JOIN zones z ON z.id = cr.zone_id WHERE z.county_id = ?`, [county]),
  staff: (pool, county) => column(pool, "SELECT id FROM staff WHERE county_id = ?", [county]),
  zones: (pool, county) => column(pool, "SELECT id FROM zones WHERE county_id = ?", [county]),
  residents: (pool, county) => column(pool,
    `SELECT DISTINCT cr.resident_id AS id FROM collection_requests cr
     JOIN zones z ON z.id = cr.zone_id WHERE z.county_id = ?`, [county]),
  payments: (pool, county) => column(pool,
    `SELECT p.id FROM payments p
     JOIN collection_requests cr ON cr.id = p.request_id
     JOIN zones z ON z.id = cr.zone_id WHERE z.county_id = ?`, [county]),
  reports: (pool, county) => column(pool, "SELECT id FROM dumping_reports WHERE county_id = ?", [county]),
  rounds: (pool, county) => column(pool,
    `SELECT r.id FROM collection_rounds r
     JOIN zones z ON z.id = r.zone_id WHERE z.county_id = ?`, [county]),
  notifications: (pool, county) => column(pool,
    `SELECT n.id FROM notifications n
     LEFT JOIN collection_requests cr ON cr.id = n.request_id
     LEFT JOIN zones z ON z.id = cr.zone_id
     WHERE n.recipient_role = 'admin' AND (z.county_id = ? OR n.county_id = ?)`, [county, county]),
};

const empty = (value) => value === undefined || value === null || value === "";

// A rule returns false to refuse, or a function that filters the reply, or true.
const keep = (setName, key = "id") => async ({ load }) => {
  const allowed = await load(setName);
  return (list) => list.filter((item) => allowed.has(Number(item[key])));
};
const owns = (setName) => async ({ load, match }) => (await load(setName)).has(Number(match[1]));
const zoneAllowed = async (load, zoneId) => (await load("zones")).has(Number(zoneId));
const teamAllowed = async (load, body) => {
  const staff = await load("staff");
  return [body.driver_id, body.picker_id].every((id) => empty(id) || staff.has(Number(id)));
};

const RULES = [
  ["GET", /^\/api\/admin\/me$/, async () => true],
  ["GET", /^\/api\/admin\/requests$/, keep("requests")],
  ["GET", /^\/api\/admin\/residents$/, keep("residents")],
  ["GET", /^\/api\/admin\/staff$/, keep("staff")],
  ["POST", /^\/api\/admin\/staff$/, async () => true],
  ["GET", /^\/api\/admin\/payments$/, keep("payments")],
  ["PATCH", /^\/api\/admin\/payments\/(\d+)$/, owns("payments")],
  ["PATCH", /^\/api\/admin\/requests\/(\d+)\/(?:status|date)$/, owns("requests")],
  ["PATCH", /^\/api\/admin\/staff\/(\d+)\/active$/, owns("staff")],
  ["PATCH", /^\/api\/admin\/staff\/(\d+)\/zone$/, async (ctx) =>
    (await owns("staff")(ctx)) &&
    (empty(ctx.body.zone_id) || zoneAllowed(ctx.load, ctx.body.zone_id))],
  ["POST", /^\/api\/admin\/zones$/, async ({ body, county }) => Number(body.county_id) === county],
  ["POST", /^\/api\/admin\/estates$/, async ({ load, body }) => zoneAllowed(load, body.zone_id)],
  ["GET", /^\/api\/admin\/dumping-reports$/, keep("reports")],
  ["GET", /^\/api\/admin\/dumping-reports\/(\d+)\/photo$/, owns("reports")],
  ["PATCH", /^\/api\/admin\/dumping-reports\/(\d+)$/, owns("reports")],
  // The analytics route applies the county itself.
  ["GET", /^\/api\/admin\/analytics$/, async () => true],
  ["GET", /^\/api\/dispatch\/admin\/overview$/, async ({ load }) => {
    const requests = await load("requests");
    const staff = await load("staff");
    return (data) => ({
      requests: data.requests.filter((item) => requests.has(Number(item.id))),
      drivers: data.drivers.filter((item) => staff.has(Number(item.id))),
      pickers: data.pickers.filter((item) => staff.has(Number(item.id))),
    });
  }],
  ["PATCH", /^\/api\/dispatch\/admin\/requests\/(\d+)\/assign$/, async (ctx) =>
    (await owns("requests")(ctx)) && teamAllowed(ctx.load, ctx.body)],
  ["PATCH", /^\/api\/dispatch\/admin\/requests\/(\d+)\/(?:unassign|cancel)$/, owns("requests")],
  ["GET", /^\/api\/dispatch\/admin\/notifications$/, keep("notifications")],
  ["PATCH", /^\/api\/dispatch\/admin\/notifications\/(\d+)\/read$/, owns("notifications")],
  ["GET", /^\/api\/admin\/rounds$/, async ({ load }) => {
    const zones = await load("zones");
    return (data) => ({
      rounds: data.rounds.filter((item) => zones.has(Number(item.zone_id))),
      schedules: data.schedules.filter((item) => zones.has(Number(item.zone_id))),
    });
  }],
  ["POST", /^\/api\/admin\/rounds$/, async ({ load, body }) =>
    (await zoneAllowed(load, body.zone_id)) && teamAllowed(load, body)],
  ["PUT", /^\/api\/admin\/schedules$/, async ({ load, body }) =>
    (await zoneAllowed(load, body.zone_id)) && teamAllowed(load, body)],
  ["DELETE", /^\/api\/admin\/schedules\/(\d+)$/, owns("zones")],
];

module.exports = async function countyAccess(pool, req, res, next) {
  try {
    const [admins] = await pool.query("SELECT county_id FROM admins WHERE id = ?", [req.admin.id]);
    if (!admins.length) {
      return res.status(403).json({ message: "This administrator account no longer exists." });
    }

    const county = admins[0].county_id === null ? null : Number(admins[0].county_id);
    req.admin.county_id = county;
    if (county === null) return next();

    const path = req.originalUrl.split("?")[0];
    for (const [method, pattern, rule] of RULES) {
      const match = method === req.method && path.match(pattern);
      if (!match) continue;

      const load = (name) => sets[name](pool, county);
      const result = await rule({ load, match, county, body: req.body || {} });
      if (!result) break;

      if (typeof result === "function") {
        const send = res.json.bind(res);
        res.json = (data) => send(res.statusCode < 400 ? result(data) : data);
      }
      return next();
    }

    return res.status(403).json({ message: "Your county account does not have access to this." });
  } catch (error) {
    console.error("County access check failed:", error);
    return res.status(500).json({ message: "Unable to check your access." });
  }
};
