
const express = require("express");
const cors = require("cors");
const db = require("./db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = 5000;

// Allow the Vite frontend to communicate with this backend
app.use(cors({ origin: "http://localhost:5173" }));

// Allow the server to read JSON data
app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.json({
    message: "WasteSmart backend is running successfully!",
  });
});


app.post("/api/admin/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const [admins] = await db.execute(
      "SELECT id, email, password_hash FROM admins WHERE email = ?",
      [cleanEmail]
    );

    if (admins.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const admin = admins[0];
    const passwordMatches = await bcrypt.compare(
      password,
      admin.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured.");
      return res.status(500).json({
        message: "Server authentication is not configured.",
      });
    }

    const token = jwt.sign(
      { adminId: admin.id, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.json({
      message: "Login successful.",
      token,
      admin: {
        id: admin.id,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error("Admin login error:", error.message);

    return res.status(500).json({
      message: "Unable to log in. Please try again.",
    });
  }
});


// Receive and save a collection request
app.post("/api/requests", async (req, res) => {
  try {
    const {
      name,
      phone,
      location,
      waste_type,
      collection_date,
    } = req.body;

    // Check that all required fields are provided
    if (
      !name?.trim() ||
      !phone?.trim() ||
      !location?.trim() ||
      !waste_type?.trim() ||
      !collection_date
    ) {
      return res.status(400).json({
        message: "Please provide all required fields.",
      });
    }

    // Save the request in MySQL
    const sql = `
      INSERT INTO collection_requests
      (name, phone, location, waste_type, collection_date)
      VALUES (?, ?, ?, ?, ?)
    `;

    const [result] = await db.execute(sql, [
      name.trim(),
      phone.trim(),
      location.trim(),
      waste_type.trim(),
      collection_date,
    ]);

    res.status(201).json({
      message: "Collection request saved successfully!",
      requestId: result.insertId,
    });
  } catch (error) {
    console.error("Error saving collection request:", error.message);

    res.status(500).json({
      message: "Unable to save your request. Please try again.",
    });
  }
});


function verifyAdminToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Access denied. Please log in.",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired login token. Please log in again.",
    });
  }
}

app.get("/api/admin/requests", verifyAdminToken, async (req, res) => {
  try {
    const [requests] = await db.execute(
      `SELECT id, name, phone, location, waste_type,
              collection_date, status, created_at
       FROM collection_requests
       ORDER BY created_at DESC`
    );

    return res.json({ requests });
  } catch (error) {
    console.error("Fetch requests error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve collection requests.",
    });
  }
});


app.patch("/api/admin/requests/:id/status", verifyAdminToken, async (req, res) => {
  try {
    const requestId = Number(req.params.id);
    const { status } = req.body;

    const allowedStatuses = ["Pending", "Scheduled", "Completed"];

    if (!Number.isInteger(requestId) || requestId < 1) {
      return res.status(400).json({
        message: "Invalid collection request ID.",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status. Choose Pending, Scheduled, or Completed.",
      });
    }

    const [result] = await db.execute(
      "UPDATE collection_requests SET status = ? WHERE id = ?",
      [status, requestId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Collection request not found.",
      });
    }

    return res.json({
      message: "Collection request status updated successfully.",
      id: requestId,
      status,
    });
  } catch (error) {
    console.error("Update request status error:", error.message);

    return res.status(500).json({
      message: "Unable to update the request status.",
    });
  }
});


// Start the server
app.listen(PORT, () => {
  console.log(`WasteSmart server running at http://localhost:${PORT}`);
});

// Update the collection date for a request
app.patch(
  "/api/admin/requests/:id/date",
  verifyAdminToken,
  async (req, res) => {
    try {
      const requestId = Number(req.params.id);
      const { collection_date } = req.body;

      // Validate the request ID
      if (!Number.isInteger(requestId) || requestId < 1) {
        return res.status(400).json({
          message: "Invalid collection request ID.",
        });
      }

      const parsedDate = new Date(`${collection_date}T00:00:00.000Z`);

      if (
        typeof collection_date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(collection_date) ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== collection_date
      ) {
        return res.status(400).json({
          message: "Please provide a valid collection date in YYYY-MM-DD format.",
        });
      }

      // Update the collection date in MySQL
      const [result] = await db.execute(
        "UPDATE collection_requests SET collection_date = ? WHERE id = ?",
        [collection_date, requestId]
      );

      // Check whether the request exists, including when the date is unchanged
      if (result.affectedRows === 0) {
        const [existingRequests] = await db.execute(
          "SELECT id FROM collection_requests WHERE id = ?",
          [requestId]
        );

        if (existingRequests.length === 0) {
          return res.status(404).json({
            message: "Collection request not found.",
          });
        }
      }

      return res.json({
        message: "Collection date updated successfully.",
        id: requestId,
        collection_date,
      });
    } catch (error) {
      console.error("Update collection date error:", error.message);

      return res.status(500).json({
        message: "Unable to update the collection date.",
      });
    }
  }
);
