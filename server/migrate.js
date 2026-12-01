// Adds the new tables and columns. Safe to run more than once.
// Back up your database first, then run:  node migrate.js
const db = require("./db");

const TABLES = [
  `CREATE TABLE IF NOT EXISTS counties (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
  )`,
  `CREATE TABLE IF NOT EXISTS zones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    county_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    UNIQUE KEY uq_zone (county_id, name)
  )`,
  `CREATE TABLE IF NOT EXISTS estates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    zone_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    UNIQUE KEY uq_estate (zone_id, name)
  )`,
  `CREATE TABLE IF NOT EXISTS waste_prices (
    waste_type VARCHAR(50) PRIMARY KEY,
    amount DECIMAL(10,2) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS dumping_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tracking_code CHAR(10) NOT NULL UNIQUE,
    county_id INT NULL,
    zone_id INT NULL,
    location VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    latitude DECIMAL(10,7) NULL,
    longitude DECIMAL(10,7) NULL,
    photo MEDIUMTEXT NULL,
    reporter_name VARCHAR(100) NULL,
    reporter_phone VARCHAR(20) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Reported',
    admin_note VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL
  )`,
  `CREATE TABLE IF NOT EXISTS collection_rounds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    zone_id INT NOT NULL,
    round_date DATE NOT NULL,
    driver_id INT NOT NULL,
    picker_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_round (zone_id, round_date)
  )`,
  `CREATE TABLE IF NOT EXISTS zone_schedules (
    zone_id INT PRIMARY KEY,
    weekday TINYINT NOT NULL,
    driver_id INT NOT NULL,
    picker_id INT NULL
  )`,
];

const COLUMNS = [
  ["collection_requests", "zone_id", "INT NULL"],
  ["collection_requests", "price_kes", "DECIMAL(10,2) NULL"],
  ["staff", "zone_id", "INT NULL"],
  ["staff", "county_id", "INT NULL"],
  ["admins", "county_id", "INT NULL"],
  ["collection_requests", "round_id", "INT NULL"],
  ["collection_requests", "stop_order", "INT NULL"],
  ["notifications", "county_id", "INT NULL"],
  ["notifications", "dispatched_at", "DATETIME NULL"],
  ["payments", "checkout_request_id", "VARCHAR(100) NULL"],
];

// Status columns become plain text so values such as 'Cancelled' are accepted.
const STATUS_COLUMNS = [
  ["status", "Pending"],
  ["driver_status", "Unassigned"],
  ["picker_status", "Unassigned"],
];

const MOMBASA_ZONES = ["Changamwe", "Jomvu", "Kisauni", "Likoni", "Mvita", "Nyali"];

async function columnInfo(table, column) {
  const [rows] = await db.query(
    `SELECT DATA_TYPE AS type FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows[0];
}

async function migrate() {
  for (const sql of TABLES) await db.query(sql);

  for (const [table, column, definition] of COLUMNS) {
    if (!(await columnInfo(table, column))) {
      await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      console.log(`Added ${table}.${column}`);
    }
  }

  for (const [column, fallback] of STATUS_COLUMNS) {
    const info = await columnInfo("collection_requests", column);
    if (info && info.type === "enum") {
      await db.query(
        `ALTER TABLE collection_requests MODIFY ${column} VARCHAR(30) DEFAULT '${fallback}'`
      );
      console.log(`Converted collection_requests.${column} to text`);
    }
  }

  // Dumping notifications are not linked to a collection request.
  const [requestId] = await db.query(
    `SELECT IS_NULLABLE AS nullable, COLUMN_TYPE AS type FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND COLUMN_NAME = 'request_id'`
  );
  if (requestId[0] && requestId[0].nullable === "NO") {
    await db.query(`ALTER TABLE notifications MODIFY request_id ${requestId[0].type} NULL`);
    console.log("Allowed notifications without a request");
  }

  // Mombasa County and its six sub-counties as starting zones.
  await db.query("INSERT IGNORE INTO counties (name) VALUES ('Mombasa')");
  const [[mombasa]] = await db.query("SELECT id FROM counties WHERE name = 'Mombasa'");
  for (const zone of MOMBASA_ZONES) {
    await db.query("INSERT IGNORE INTO zones (county_id, name) VALUES (?, ?)", [mombasa.id, zone]);
  }

  // Staff who already have a zone belong to that zone's county.
  await db.query(
    `UPDATE staff s JOIN zones z ON z.id = s.zone_id
     SET s.county_id = z.county_id WHERE s.county_id IS NULL`
  );
}

migrate()
  .then(() => console.log("Database is up to date."))
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
