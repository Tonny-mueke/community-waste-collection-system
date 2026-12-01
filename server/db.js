const mysql = require("mysql2/promise");
require("dotenv").config();

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  // Many hosted databases require an encrypted connection: set DB_SSL=true.
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  // Return DATE columns as plain text so dates do not shift by time zone.
  dateStrings: ["DATE"],
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

module.exports = db;