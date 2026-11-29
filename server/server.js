// ============================================================

// WASTESMART - COMPLETE BACKEND SERVER

// Resident | Administrator | Driver | Waste Picker

// Location-Based Waste Collection Dispatch System

// ============================================================



const express = require("express");

const cors = require("cors");

const bcrypt = require("bcrypt");

const jwt = require("jsonwebtoken");

require("dotenv").config();



const pool = require("./db");



const app = express();



// ============================================================

// 1. GENERAL MIDDLEWARE

// ============================================================



app.use(

  cors({

    origin: "http://localhost:5173",

  })

);



app.use(express.json({ limit: "1mb" }));



// ============================================================

// 2. VALIDATION HELPERS

// ============================================================



const ALLOWED_WASTE_TYPES = [

  "General Waste",

  "Recyclable Waste",

  "Organic Waste",

  "Bulky Waste",

];



const KENYAN_PHONE_REGEX = /^(?:\+254|254|0)?[17]\d{8}$/;



function isValidEmail(email) {

  return (

    typeof email === "string" &&

    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  );

}



function isValidDate(date) {

  if (

    typeof date !== "string" ||

    !/^\d{4}-\d{2}-\d{2}$/.test(date)

  ) {

    return false;

  }



  const parsedDate = new Date(`${date}T00:00:00.000Z`);



  return (

    !Number.isNaN(parsedDate.getTime()) &&

    parsedDate.toISOString().slice(0, 10) === date

  );

}



function isValidId(value) {

  return (

    (typeof value === "number" || typeof value === "string") &&

    String(value).trim() !== "" &&

    Number.isSafeInteger(Number(value)) &&

    Number(value) > 0

  );

}



function validateCollectionRequest(body) {

  const errors = [];



  const name =

    typeof body?.name === "string" ? body.name.trim() : "";



  const phoneRaw =

    typeof body?.phone === "string" ? body.phone.trim() : "";



  const phone = phoneRaw.replace(/[\s-]/g, "");



  const location =

    typeof body?.location === "string" ? body.location.trim() : "";



  const wasteType =

    typeof body?.waste_type === "string"

      ? body.waste_type.trim()

      : "";



  const collectionDate =

    typeof body?.collection_date === "string"

      ? body.collection_date.trim()

      : "";



  const estate =

    typeof body?.estate === "string" ? body.estate.trim() : "";



  const buildingName =

    typeof body?.building_name === "string"

      ? body.building_name.trim()

      : "";



  const houseNumber =

    typeof body?.house_number === "string"

      ? body.house_number.trim()

      : "";



  const landmark =

    typeof body?.landmark === "string"

      ? body.landmark.trim()

      : "";



  const directions =

    typeof body?.directions === "string"

      ? body.directions.trim()

      : "";



  const latitude =

    body?.latitude === null ||

    body?.latitude === undefined ||

    body?.latitude === ""

      ? null

      : Number(body.latitude);



  const longitude =

    body?.longitude === null ||

    body?.longitude === undefined ||

    body?.longitude === ""

      ? null

      : Number(body.longitude);



  if (typeof body?.name !== "string") {

    errors.push("Name must be a string.");

  } else if (!name) {

    errors.push("Name is required.");

  } else if (name.length < 2 || name.length > 100) {

    errors.push("Name must be between 2 and 100 characters.");

  }



  if (typeof body?.phone !== "string") {

    errors.push("Phone number must be a string.");

  } else if (!phone) {

    errors.push("Phone number is required.");

  } else if (phone.length > 20) {

    errors.push("Phone number must be 20 characters or fewer.");

  } else if (!KENYAN_PHONE_REGEX.test(phone)) {

    errors.push("Please provide a valid Kenyan mobile number.");

  }



  if (typeof body?.location !== "string") {

    errors.push("Location must be a string.");

  } else if (!location) {

    errors.push("Collection location is required.");

  } else if (location.length < 2 || location.length > 255) {

    errors.push("Location must be between 2 and 255 characters.");

  }



  if (!ALLOWED_WASTE_TYPES.includes(wasteType)) {

    errors.push("Invalid waste type.");

  }



  if (!isValidDate(collectionDate)) {

    errors.push(

      "Collection date must be a valid date in YYYY-MM-DD format."

    );

  }



  const optionalFields = [

    ["estate", estate, 150],

    ["building name", buildingName, 150],

    ["house number", houseNumber, 100],

    ["landmark", landmark, 255],

  ];



  for (const [fieldName, value, maxLength] of optionalFields) {

    if (value.length > maxLength) {

      errors.push(

        `${fieldName} must be ${maxLength} characters or fewer.`

      );

    }

  }



  if (directions.length > 2000) {

    errors.push("Directions must be 2000 characters or fewer.");

  }



  const hasLatitude = latitude !== null;

  const hasLongitude = longitude !== null;



  if (hasLatitude !== hasLongitude) {

    errors.push(

      "Both GPS latitude and longitude are required together."

    );

  }



  if (

    hasLatitude &&

    (!Number.isFinite(latitude) ||

      latitude < -90 ||

      latitude > 90)

  ) {

    errors.push("Invalid GPS latitude.");

  }



  if (

    hasLongitude &&

    (!Number.isFinite(longitude) ||

      longitude < -180 ||

      longitude > 180)

  ) {

    errors.push("Invalid GPS longitude.");

  }



  return {

    errors,

    cleaned: {

      name,

      phone,

      location,

      waste_type: wasteType,

      collection_date: collectionDate,

      latitude,

      longitude,

      estate,

      building_name: buildingName,

      house_number: houseNumber,

      landmark,

      directions,

    },

  };

}



// ============================================================

// 3. HOME / SERVER TEST ROUTE

// ============================================================



app.get("/", (req, res) => {

  res.json({

    message: "WasteSmart backend is running successfully!",

  });

});



// ============================================================

// 4. AUTHENTICATION MIDDLEWARE

// ============================================================



function verifyAdminToken(req, res, next) {

  const authHeader = req.headers.authorization;



  if (!authHeader || !authHeader.startsWith("Bearer ")) {

    return res.status(401).json({

      message: "Access denied. Please log in.",

    });

  }



  const token = authHeader.split(" ")[1];



  try {

    if (!process.env.JWT_SECRET) {

      throw new Error("JWT_SECRET is not configured.");

    }



    const decoded = jwt.verify(token, process.env.JWT_SECRET);



    if (decoded.role !== "admin" || !isValidId(decoded.id)) {

      return res.status(403).json({

        message: "Administrator access required.",

      });

    }



    req.admin = decoded;



    return next();

  } catch (error) {

    return res.status(401).json({

      message: "Invalid or expired admin session.",

    });

  }

}



async function verifyStaffToken(req, res, next) {

  const authHeader = req.headers.authorization;



  if (!authHeader || !authHeader.startsWith("Bearer ")) {

    return res.status(401).json({

      message: "Please log in to access the staff portal.",

    });

  }



  const token = authHeader.split(" ")[1];



  try {

    if (!process.env.JWT_SECRET) {

      throw new Error("JWT_SECRET is not configured.");

    }



    const decoded = jwt.verify(token, process.env.JWT_SECRET);



    if (

      !isValidId(decoded.staffId) ||

      !["driver", "picker"].includes(decoded.role)

    ) {

      return res.status(403).json({

        message: "Staff access required.",

      });

    }



    const [staffMembers] = await pool.query(

      `SELECT id, full_name, role, is_active

       FROM staff

       WHERE id = ?`,

      [decoded.staffId]

    );



    if (

      staffMembers.length === 0 ||

      !staffMembers[0].is_active ||

      staffMembers[0].role !== decoded.role

    ) {

      return res.status(403).json({

        message: "Your staff account is inactive or unavailable.",

      });

    }



    req.staff = {

      staffId: staffMembers[0].id,

      full_name: staffMembers[0].full_name,

      role: staffMembers[0].role,

    };



    return next();

  } catch (error) {

    console.error("Staff authentication error:", error);



    return res.status(401).json({

      message: "Invalid or expired staff session.",

    });

  }

}



function optionalResidentToken(req, res, next) {

  const authHeader = req.headers.authorization;



  if (!authHeader) {

    return next();

  }



  if (!authHeader.startsWith("Bearer ")) {

    return res.status(401).json({

      message: "Invalid authorization header.",

    });

  }



  const token = authHeader.split(" ")[1];



  try {

    if (!process.env.JWT_SECRET) {

      throw new Error("JWT_SECRET is not configured.");

    }



    const decoded = jwt.verify(token, process.env.JWT_SECRET);



    if (

      decoded.role !== "resident" ||

      !isValidId(decoded.residentId)

    ) {

      return res.status(403).json({

        message: "Resident access required.",

      });

    }



    req.resident = decoded;



    return next();

  } catch (error) {

    return res.status(401).json({

      message: "Invalid or expired resident token.",

    });

  }

}



// ============================================================

// 5. RESIDENT ROUTES

// ============================================================



// ---------------- RESIDENT REGISTRATION ----------------



app.post("/api/residents/register", async (req, res) => {

  try {

    const { full_name, email, phone, location, password } = req.body;



    if (!full_name || !email || !phone || !location || !password) {

      return res.status(400).json({

        message: "Please fill in all required fields.",

      });

    }



    if (

      typeof full_name !== "string" ||

      full_name.trim().length < 2 ||

      full_name.trim().length > 100

    ) {

      return res.status(400).json({

        message: "Name must be between 2 and 100 characters.",

      });

    }



    if (!isValidEmail(email)) {

      return res.status(400).json({

        message: "Please enter a valid email address.",

      });

    }



    if (

      typeof phone !== "string" ||

      !KENYAN_PHONE_REGEX.test(phone.replace(/[\s-]/g, ""))

    ) {

      return res.status(400).json({

        message: "Please enter a valid Kenyan phone number.",

      });

    }



    if (

      typeof location !== "string" ||

      location.trim().length < 2 ||

      location.trim().length > 255

    ) {

      return res.status(400).json({

        message: "Please enter a valid location.",

      });

    }



    if (typeof password !== "string" || password.length < 8) {

      return res.status(400).json({

        message: "Password must contain at least 8 characters.",

      });

    }



    const cleanEmail = email.trim().toLowerCase();

    const cleanPhone = phone.replace(/[\s-]/g, "");



    const [existingResidents] = await pool.query(

      "SELECT id FROM residents WHERE email = ?",

      [cleanEmail]

    );



    if (existingResidents.length > 0) {

      return res.status(409).json({

        message: "This email address is already registered.",

      });

    }



    const passwordHash = await bcrypt.hash(password, 12);



    const [result] = await pool.query(

      `INSERT INTO residents

       (full_name, email, phone, location, password_hash)

       VALUES (?, ?, ?, ?, ?)`,

      [

        full_name.trim(),

        cleanEmail,

        cleanPhone,

        location.trim(),

        passwordHash,

      ]

    );



    return res.status(201).json({

      message: "Resident registered successfully.",

      residentId: result.insertId,

    });

  } catch (error) {

    console.error("Resident registration error:", error);



    if (error.code === "ER_DUP_ENTRY") {

      return res.status(409).json({

        message: "This email address is already registered.",

      });

    }



    return res.status(500).json({

      message: "Unable to register resident. Please try again.",

    });

  }

});



// ---------------- RESIDENT LOGIN ----------------



app.post("/api/residents/login", async (req, res) => {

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



    const [residents] = await pool.query(

      `SELECT id, full_name, email, password_hash

       FROM residents

       WHERE email = ?`,

      [cleanEmail]

    );



    if (residents.length === 0) {

      return res.status(401).json({

        message: "Invalid email or password.",

      });

    }



    const resident = residents[0];



    const passwordMatches = await bcrypt.compare(

      password,

      resident.password_hash

    );



    if (!passwordMatches) {

      return res.status(401).json({

        message: "Invalid email or password.",

      });

    }



    const token = jwt.sign(

      {

        residentId: resident.id,

        role: "resident",

      },

      process.env.JWT_SECRET,

      { expiresIn: "1h" }

    );



    return res.json({

      message: "Resident login successful.",

      token,

      resident: {

        id: resident.id,

        full_name: resident.full_name,

        email: resident.email,

      },

    });

  } catch (error) {

    console.error("Resident login error:", error);



    return res.status(500).json({

      message: "Unable to log in. Please try again.",

    });

  }

});



// ---------------- SUBMIT COLLECTION REQUEST ----------------



app.post("/api/requests", optionalResidentToken, async (req, res) => {

  try {

    const { errors, cleaned } = validateCollectionRequest(req.body);



    if (errors.length > 0) {

      return res.status(400).json({

        message: "Please correct the submitted information.",

        errors,

      });

    }



    const {

      name,

      phone,

      location,

      waste_type,

      collection_date,

      latitude,

      longitude,

      estate,

      building_name,

      house_number,

      landmark,

      directions,

    } = cleaned;



    const residentId = req.resident

      ? req.resident.residentId

      : null;



    const [result] = await pool.query(

      `INSERT INTO collection_requests

       (

         name, phone, location, waste_type, collection_date,

         resident_id, latitude, longitude, estate,

         building_name, house_number, landmark, directions

       )

       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,

      [

        name,

        phone,

        location,

        waste_type,

        collection_date,

        residentId,

        latitude,

        longitude,

        estate,

        building_name,

        house_number,

        landmark,

        directions,

      ]

    );



    return res.status(201).json({

      message: "Collection request submitted successfully.",

      requestId: result.insertId,

    });

  } catch (error) {

    console.error("Collection request error:", error);



    return res.status(500).json({

      message: "Server error while submitting request.",

    });

  }

});



// ---------------- RESIDENT REQUEST HISTORY ----------------



app.get(

  "/api/residents/requests",

  optionalResidentToken,

  async (req, res) => {

    try {

      if (!req.resident) {

        return res.status(401).json({

          message: "Please log in to view your collection requests.",

        });

      }



      const [requests] = await pool.query(

        `SELECT

           cr.id, cr.name, cr.phone, cr.location, cr.estate, cr.building_name,

           cr.house_number, cr.landmark, cr.directions, cr.latitude, cr.longitude,

           cr.waste_type, cr.collection_date, cr.status, cr.driver_status,

           cr.picker_status, cr.created_at, cr.collected_at, cr.completed_at,

           d.full_name AS driver_name, d.phone AS driver_phone,

           p.full_name AS picker_name, p.phone AS picker_phone

         FROM collection_requests cr

         LEFT JOIN staff d ON d.id = cr.driver_id

         LEFT JOIN staff p ON p.id = cr.picker_id

         WHERE cr.resident_id = ?

         ORDER BY cr.created_at DESC`,

        [req.resident.residentId]

      );



      return res.json(requests);

    } catch (error) {

      console.error("Resident requests error:", error);



      return res.status(500).json({

        message: "Unable to retrieve your collection requests.",

      });

    }

  }

);



// ============================================================

// 6. ADMIN ROUTES

// ============================================================



// ---------------- ADMIN LOGIN ----------------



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



    const [admins] = await pool.query(

      "SELECT * FROM admins WHERE email = ?",

      [cleanEmail]

    );



    if (admins.length === 0) {

      return res.status(401).json({

        message: "Invalid email or password.",

      });

    }



    const admin = admins[0];



    const passwordMatch = await bcrypt.compare(

      password,

      admin.password_hash

    );



    if (!passwordMatch) {

      return res.status(401).json({

        message: "Invalid email or password.",

      });

    }



    const token = jwt.sign(

      {

        id: admin.id,

        email: admin.email,

        role: "admin",

      },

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

    console.error("Admin login error:", error);



    return res.status(500).json({

      message: "Server error during login.",

    });

  }

});



// ---------------- ADMIN COLLECTION REQUESTS ----------------



app.get("/api/admin/requests", verifyAdminToken, async (req, res) => {

  try {

    const [requests] = await pool.query(

      `SELECT

         cr.*,

         d.full_name AS driver_name,

         d.phone AS driver_phone,

         p.full_name AS picker_name,

         p.phone AS picker_phone

       FROM collection_requests cr

       LEFT JOIN staff d ON cr.driver_id = d.id

       LEFT JOIN staff p ON cr.picker_id = p.id

       ORDER BY cr.created_at DESC`

    );



    return res.json(requests);

  } catch (error) {

    console.error("Fetch requests error:", error);



    return res.status(500).json({

      message: "Server error while fetching requests.",

    });

  }

});



// ---------------- ADMIN RESIDENT LIST ----------------



app.get("/api/admin/residents", verifyAdminToken, async (req, res) => {

  try {

    const [residents] = await pool.query(

      `SELECT id, full_name, email, phone, location, created_at

       FROM residents

       ORDER BY created_at DESC`

    );



    return res.json(residents);

  } catch (error) {

    console.error("Error fetching residents:", error);



    return res.status(500).json({

      message: "Unable to retrieve residents.",

    });

  }

});



// ---------------- CREATE STAFF ACCOUNT ----------------



app.post("/api/admin/staff", verifyAdminToken, async (req, res) => {

  try {

    const { full_name, email, phone, password, role } = req.body;



    if (

      typeof full_name !== "string" ||

      typeof email !== "string" ||

      typeof phone !== "string" ||

      typeof password !== "string" ||

      !full_name.trim() ||

      !email.trim() ||

      !phone.trim() ||

      !password

    ) {

      return res.status(400).json({

        message: "Please provide all required staff details.",

      });

    }



    if (

      full_name.trim().length < 2 ||

      full_name.trim().length > 100

    ) {

      return res.status(400).json({

        message: "Staff name must be between 2 and 100 characters.",

      });

    }



    if (!isValidEmail(email)) {

      return res.status(400).json({

        message: "Please enter a valid email address.",

      });

    }



    const cleanPhone = phone.replace(/[\s-]/g, "");



    if (!KENYAN_PHONE_REGEX.test(cleanPhone)) {

      return res.status(400).json({

        message: "Please enter a valid Kenyan phone number.",

      });

    }



    if (password.length < 8) {

      return res.status(400).json({

        message: "Password must contain at least 8 characters.",

      });

    }



    if (!["driver", "picker"].includes(role)) {

      return res.status(400).json({

        message: "Staff role must be driver or picker.",

      });

    }



    const cleanEmail = email.trim().toLowerCase();

    const passwordHash = await bcrypt.hash(password, 12);



    const [result] = await pool.query(

      `INSERT INTO staff

       (full_name, email, phone, password_hash, role)

       VALUES (?, ?, ?, ?, ?)`,

      [

        full_name.trim(),

        cleanEmail,

        cleanPhone,

        passwordHash,

        role,

      ]

    );



    return res.status(201).json({

      message: "Staff account created successfully.",

      staffId: result.insertId,

    });

  } catch (error) {

    console.error("Create staff error:", error);



    if (error.code === "ER_DUP_ENTRY") {

      return res.status(409).json({

        message: "A staff account with this email already exists.",

      });

    }



    return res.status(500).json({

      message: "Unable to create staff account.",

    });

  }

});



// ---------------- GET ALL STAFF MEMBERS ----------------



app.get("/api/admin/staff", verifyAdminToken, async (req, res) => {

  try {

    const [staffMembers] = await pool.query(

      `SELECT id, full_name, email, phone, role, is_active, created_at

       FROM staff

       ORDER BY created_at DESC`

    );



    return res.json(staffMembers);

  } catch (error) {

    console.error("Fetch staff error:", error);



    return res.status(500).json({

      message: "Unable to retrieve staff members.",

    });

  }

});



// ---------------- LEGACY ADMIN ASSIGNMENT ROUTE ----------------

//

// Kept for compatibility with existing admin screens.

// The Dispatch Centre should use /api/dispatch/admin/requests/:id/assign.



app.patch(

  "/api/admin/requests/:id/assign",

  verifyAdminToken,

  async (req, res) => {

    let connection;



    try {

      const requestId = Number(req.params.id);

      const { driver_id, picker_id } = req.body;



      if (!isValidId(requestId)) {

        return res.status(400).json({

          message: "Invalid collection request ID.",

        });

      }



      if (

        driver_id === undefined ||

        driver_id === null ||

        !isValidId(driver_id) ||

        (picker_id !== undefined &&

          picker_id !== null &&

          !isValidId(picker_id))

      ) {

        return res.status(400).json({

          message: "A valid driver ID is required.",

        });

      }



      const driverId = Number(driver_id);

      const pickerId =

        picker_id === undefined || picker_id === null

          ? null

          : Number(picker_id);



      connection = await pool.getConnection();

      await connection.beginTransaction();



      const [requests] = await connection.query(

        `SELECT *

         FROM collection_requests

         WHERE id = ?

         FOR UPDATE`,

        [requestId]

      );



      if (!requests.length) {

        await connection.rollback();

        return res.status(404).json({

          message: "Collection request not found.",

        });

      }



      const request = requests[0];



      if (["Completed", "Cancelled"].includes(request.status)) {

        await connection.rollback();

        return res.status(409).json({

          message: "This request can no longer be assigned.",

        });

      }



      const [drivers] = await connection.query(

        `SELECT id

         FROM staff

         WHERE id = ?

           AND role = 'driver'

           AND is_active = 1

         FOR UPDATE`,

        [driverId]

      );



      if (!drivers.length) {

        await connection.rollback();

        return res.status(400).json({

          message: "Selected driver is invalid or inactive.",

        });

      }



      const [driverLocation] = await connection.query(

        `SELECT is_on_duty, updated_at

         FROM driver_locations

         WHERE driver_id = ?

         FOR UPDATE`,

        [driverId]

      );



      if (

        !driverLocation.length ||

        !driverLocation[0].is_on_duty ||

        new Date(driverLocation[0].updated_at).getTime() <

          Date.now() - 2 * 60 * 1000

      ) {

        await connection.rollback();

        return res.status(409).json({

          message: "The selected driver is off duty or has stale GPS.",

        });

      }



      const [busyDrivers] = await connection.query(

        `SELECT id

         FROM collection_requests

         WHERE driver_id = ?

           AND id <> ?

           AND status NOT IN ('Completed', 'Cancelled')

         LIMIT 1`,

        [driverId, requestId]

      );



      if (busyDrivers.length) {

        await connection.rollback();

        return res.status(409).json({

          message: "The selected driver already has an active job.",

        });

      }



      if (pickerId !== null) {

        const [pickers] = await connection.query(

          `SELECT id

           FROM staff

           WHERE id = ?

             AND role = 'picker'

             AND is_active = 1

           FOR UPDATE`,

          [pickerId]

        );



        if (!pickers.length) {

          await connection.rollback();

          return res.status(400).json({

            message: "Selected picker is invalid or inactive.",

          });

        }



        const [busyPickers] = await connection.query(

          `SELECT id

           FROM collection_requests

           WHERE picker_id = ?

             AND id <> ?

             AND status NOT IN ('Completed', 'Cancelled')

           LIMIT 1`,

          [pickerId, requestId]

        );



        if (busyPickers.length) {

          await connection.rollback();

          return res.status(409).json({

            message: "The selected picker already has an active job.",

          });

        }

      }



      await connection.query(

        `UPDATE collection_requests

         SET driver_id = ?,

             picker_id = ?,

             driver_status = 'Assigned',

             picker_status = ?,

             status = 'Scheduled'

         WHERE id = ?`,

        [

          driverId,

          pickerId,

          pickerId === null ? "Unassigned" : "Assigned",

          requestId,

        ]

      );



      await connection.commit();



      return res.json({

        message: "Staff assignment updated successfully.",

      });

    } catch (error) {

      if (connection) await connection.rollback();



      console.error("Legacy assignment error:", error);



      return res.status(500).json({

        message: "Unable to assign staff to this request.",

      });

    } finally {

      if (connection) connection.release();

    }

  }

);



// ---------------- UPDATE REQUEST STATUS ----------------



app.patch(

  "/api/admin/requests/:id/status",

  verifyAdminToken,

  async (req, res) => {

    try {

      const requestId = Number(req.params.id);

      const { status } = req.body;



      const allowedStatuses = [

        "Pending",

        "Scheduled",

        "Cancelled",

      ];



      if (!isValidId(requestId)) {

        return res.status(400).json({

          message: "Invalid collection request ID.",

        });

      }



      if (!allowedStatuses.includes(status)) {

        return res.status(400).json({

          message:

            "Use Pending, Scheduled or Cancelled. Collection completion is recorded by the driver workflow.",

        });

      }



      const [result] = await pool.query(

        `UPDATE collection_requests

         SET status = ?

         WHERE id = ?

           AND status NOT IN ('Completed', 'Cancelled')

           AND driver_id IS NULL`,

        [status, requestId]

      );



      if (result.affectedRows === 0) {

        const [existing] = await pool.query(

          "SELECT id FROM collection_requests WHERE id = ?",

          [requestId]

        );



        if (!existing.length) {

          return res.status(404).json({

            message: "Collection request not found.",

          });

        }



        return res.status(409).json({

          message: "Only unassigned open requests can be changed here. Once assigned, progress is controlled by the driver workflow.",

        });

      }



      return res.json({

        message: "Request status updated successfully.",

      });

    } catch (error) {

      console.error("Update status error:", error);



      return res.status(500).json({

        message: "Server error while updating status.",

      });

    }

  }

);



// ---------------- UPDATE COLLECTION DATE ----------------



app.patch(

  "/api/admin/requests/:id/date",

  verifyAdminToken,

  async (req, res) => {

    try {

      const requestId = Number(req.params.id);

      const { collection_date } = req.body;



      if (!isValidId(requestId)) {

        return res.status(400).json({

          message: "Invalid collection request ID.",

        });

      }



      if (!isValidDate(collection_date)) {

        return res.status(400).json({

          message: "A valid date in YYYY-MM-DD format is required.",

        });

      }



      const [result] = await pool.query(

        `UPDATE collection_requests

         SET collection_date = ?

         WHERE id = ?

           AND status NOT IN ('Completed', 'Cancelled')`,

        [collection_date, requestId]

      );



      if (result.affectedRows === 0) {

        const [existing] = await pool.query(

          "SELECT id FROM collection_requests WHERE id = ?",

          [requestId]

        );



        if (!existing.length) {

          return res.status(404).json({

            message: "Collection request not found.",

          });

        }



        return res.status(409).json({

          message: "Completed or cancelled requests cannot be rescheduled.",

        });

      }



      return res.json({

        message: "Collection date updated successfully.",

      });

    } catch (error) {

      console.error("Update date error:", error);



      return res.status(500).json({

        message: "Server error while updating collection date.",

      });

    }

  }

);



// ============================================================

// 7. DRIVER AND WASTE PICKER ROUTES

// ============================================================



// ---------------- STAFF LOGIN ----------------



app.post("/api/staff/login", async (req, res) => {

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



    const [staffMembers] = await pool.query(

      `SELECT id, full_name, email, phone,

              password_hash, role, is_active

       FROM staff

       WHERE email = ?`,

      [cleanEmail]

    );



    if (staffMembers.length === 0) {

      return res.status(401).json({

        message: "Invalid email or password.",

      });

    }



    const staffMember = staffMembers[0];



    if (!staffMember.is_active) {

      return res.status(403).json({

        message:

          "Your staff account is inactive. Contact the administrator.",

      });

    }



    if (!["driver", "picker"].includes(staffMember.role)) {

      return res.status(403).json({

        message: "This account does not have a staff role.",

      });

    }



    const passwordMatches = await bcrypt.compare(

      password,

      staffMember.password_hash

    );



    if (!passwordMatches) {

      return res.status(401).json({

        message: "Invalid email or password.",

      });

    }



    const token = jwt.sign(

      {

        staffId: staffMember.id,

        role: staffMember.role,

      },

      process.env.JWT_SECRET,

      { expiresIn: "8h" }

    );



    return res.json({

      message: "Staff login successful.",

      token,

      staff: {

        id: staffMember.id,

        full_name: staffMember.full_name,

        email: staffMember.email,

        phone: staffMember.phone,

        role: staffMember.role,

      },

    });

  } catch (error) {

    console.error("Staff login error:", error);



    return res.status(500).json({

      message: "Unable to log in. Please try again.",

    });

  }

});



// ---------------- GET ASSIGNED STAFF JOBS ----------------



app.get("/api/staff/jobs", verifyStaffToken, async (req, res) => {

  try {

    const assignmentColumn =

      req.staff.role === "driver" ? "driver_id" : "picker_id";



    const [jobs] = await pool.query(

      `SELECT

         id, name, phone, location, estate, building_name,

         house_number, landmark, directions, latitude, longitude,

         waste_type, collection_date, status, driver_id, picker_id,

         driver_status, picker_status, collected_at, completed_at,

         created_at

       FROM collection_requests

       WHERE ${assignmentColumn} = ?

       ORDER BY collection_date ASC, created_at DESC`,

      [req.staff.staffId]

    );



    return res.json(jobs);

  } catch (error) {

    console.error("Fetch staff jobs error:", error);



    return res.status(500).json({

      message: "Unable to retrieve assigned jobs.",

    });

  }

});



// ---------------- LEGACY STAFF PROGRESS COMPATIBILITY ----------------

//

// The Dispatch API is the authoritative workflow.

// This older endpoint remains available to avoid breaking older

// screens, but it cannot skip the detailed driver stages.



app.patch(

  "/api/staff/jobs/:id/progress",

  verifyStaffToken,

  async (req, res) => {

    let connection;



    try {

      const requestId = Number(req.params.id);

      const { status } = req.body;



      if (!isValidId(requestId)) {

        return res.status(400).json({

          message: "Invalid collection request ID.",

        });

      }



      connection = await pool.getConnection();

      await connection.beginTransaction();



      const [jobs] = await connection.query(

        `SELECT *

         FROM collection_requests

         WHERE id = ?

         FOR UPDATE`,

        [requestId]

      );



      if (!jobs.length) {

        await connection.rollback();

        return res.status(404).json({

          message: "Collection request not found.",

        });

      }



      const job = jobs[0];

      const staffId = req.staff.staffId;

      const staffRole = req.staff.role;



      if (["Completed", "Cancelled"].includes(job.status)) {

        await connection.rollback();

        return res.status(409).json({

          message: "This job is already closed.",

        });

      }



      if (staffRole === "driver") {

        if (Number(job.driver_id) !== Number(staffId)) {

          await connection.rollback();

          return res.status(403).json({

            message: "This job is not assigned to your driver account.",

          });

        }



        if (status === "In Progress") {

          if (job.driver_status !== "Accepted") {

            await connection.rollback();

            return res.status(409).json({

              message:

                "Accept the assignment through the Dispatch dashboard before starting the job.",

            });

          }



          await connection.query(

            `UPDATE collection_requests

             SET driver_status = 'En Route',

                 status = 'En Route'

             WHERE id = ?`,

            [requestId]

          );

        } else if (status === "Completed") {

          if (

            job.driver_status !== "Collecting" ||

            (job.picker_id &&

              job.picker_status !== "Collected")

          ) {

            await connection.rollback();

            return res.status(409).json({

              message:

                "The job must reach Collecting and the assigned picker must confirm collection before completion.",

            });

          }



          await connection.query(

            `UPDATE collection_requests

             SET driver_status = 'Completed',

                 status = 'Completed',

                 completed_at = NOW()

             WHERE id = ?`,

            [requestId]

          );

        } else {

          await connection.rollback();

          return res.status(400).json({

            message: "Invalid driver progress status.",

          });

        }

      } else if (staffRole === "picker") {

        if (Number(job.picker_id) !== Number(staffId)) {

          await connection.rollback();

          return res.status(403).json({

            message: "This job is not assigned to your picker account.",

          });

        }



        if (status !== "Collected") {

          await connection.rollback();

          return res.status(400).json({

            message: "Waste pickers can only confirm Collected.",

          });

        }



        if (job.picker_status === "Collected") {

          await connection.rollback();

          return res.status(409).json({

            message: "Waste collection has already been confirmed.",

          });

        }



        await connection.query(

          `UPDATE collection_requests

           SET picker_status = 'Collected',

               collected_at = NOW()

           WHERE id = ?`,

          [requestId]

        );

      } else {

        await connection.rollback();

        return res.status(403).json({

          message: "You are not authorized to update this job.",

        });

      }



      await connection.commit();



      return res.json({

        message: "Job progress updated successfully.",

        status,

      });

    } catch (error) {

      if (connection) await connection.rollback();



      console.error("Legacy staff progress error:", error);



      return res.status(500).json({

        message: "Unable to update job progress.",

      });

    } finally {

      if (connection) connection.release();

    }

  }

);




// ============================================================
// 7B. RESIDENT PAYMENTS AND CONTACT MESSAGES
// ============================================================

// Payment records are submitted for admin verification. This is NOT an
// automatic Safaricom STK Push integration. Residents pay using the
// organisation's confirmed instructions and submit the M-Pesa receipt code.
app.post("/api/payments", optionalResidentToken, async (req, res) => {
  try {
    if (!req.resident) {
      return res.status(401).json({ message: "Please log in to submit a payment." });
    }

    const requestId = Number(req.body.request_id);
    const amount = Number(req.body.amount);
    const method = String(req.body.payment_method || "").trim();
    const reference = String(req.body.transaction_reference || "").trim().toUpperCase();

    if (!Number.isSafeInteger(requestId) || requestId <= 0 || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: "Choose a request and enter a valid amount." });
    }
    if (!["M-Pesa", "Cash"].includes(method)) {
      return res.status(400).json({ message: "Choose M-Pesa or Cash." });
    }
    if (method === "M-Pesa" && !/^[A-Z0-9]{8,15}$/.test(reference)) {
      return res.status(400).json({ message: "Enter the M-Pesa transaction code from your receipt." });
    }

    const [requests] = await pool.query(
      `SELECT id FROM collection_requests
       WHERE id = ? AND resident_id = ? AND status <> 'Cancelled'`,
      [requestId, req.resident.residentId]
    );
    if (!requests.length) {
      return res.status(404).json({ message: "The collection request was not found for your account." });
    }

    const [pending] = await pool.query(
      `SELECT id, status FROM payments WHERE request_id = ? AND resident_id = ? AND status IN ('Pending', 'Paid') LIMIT 1`,
      [requestId, req.resident.residentId]
    );
    if (pending.length) {
      return res.status(409).json({ message: pending[0].status === "Paid" ? "This request already has a verified payment." : "A payment for this request is already awaiting verification." });
    }

    if (method === "M-Pesa") {
      const [usedReferences] = await pool.query(
        "SELECT id FROM payments WHERE transaction_reference = ? LIMIT 1",
        [reference]
      );
      if (usedReferences.length) {
        return res.status(409).json({ message: "This M-Pesa receipt code has already been submitted." });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO payments
       (request_id, resident_id, amount, payment_method, transaction_reference, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [requestId, req.resident.residentId, amount, method, method === "M-Pesa" ? reference : null]
    );

    await pool.query(
      `INSERT INTO notifications (recipient_role, recipient_id, request_id, title, message)
       VALUES ('admin', 0, ?, 'Payment submitted', ?)` ,
      [requestId, `A ${method} payment for request #${requestId} is awaiting verification.`]
    );

    return res.status(201).json({ message: "Payment details submitted. The administrator must verify the payment.", paymentId: result.insertId });
  } catch (error) {
    console.error("Payment submission error:", error);
    return res.status(500).json({ message: "Unable to submit payment details." });
  }
});

app.get("/api/payments", optionalResidentToken, async (req, res) => {
  try {
    if (!req.resident) return res.status(401).json({ message: "Please log in to view payments." });
    const [rows] = await pool.query(
      `SELECT id, request_id, amount, payment_method, transaction_reference, status, submitted_at, verified_at
       FROM payments WHERE resident_id = ? ORDER BY submitted_at DESC`,
      [req.resident.residentId]
    );
    return res.json(rows);
  } catch (error) {
    console.error("Resident payments error:", error);
    return res.status(500).json({ message: "Unable to load payment history." });
  }
});

app.get("/api/admin/payments", verifyAdminToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, r.full_name AS resident_name, r.phone AS resident_phone
       FROM payments p
       LEFT JOIN residents r ON r.id = p.resident_id
       ORDER BY p.submitted_at DESC`
    );
    return res.json(rows);
  } catch (error) {
    console.error("Admin payments error:", error);
    return res.status(500).json({ message: "Unable to load payments." });
  }
});

app.patch("/api/admin/payments/:id", verifyAdminToken, async (req, res) => {
  try {
    const paymentId = Number(req.params.id);
    const status = String(req.body.status || "");
    if (!isValidId(paymentId) || !["Paid", "Rejected"].includes(status)) {
      return res.status(400).json({ message: "Choose a valid payment and verification status." });
    }
    const [result] = await pool.query(
      `UPDATE payments SET status = ?, verified_at = CURRENT_TIMESTAMP,
       verified_by = ?, admin_note = ? WHERE id = ? AND status = 'Pending'`,
      [status, req.admin.id, String(req.body.admin_note || "").trim().slice(0, 500) || null, paymentId]
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Pending payment not found; it may already have been processed." });
    const [rows] = await pool.query("SELECT request_id, resident_id FROM payments WHERE id = ?", [paymentId]);
    if (rows.length) {
      await pool.query(
        `INSERT INTO notifications (recipient_role, recipient_id, request_id, title, message)
         VALUES ('resident', ?, ?, 'Payment update', ?)`,
        [rows[0].resident_id, rows[0].request_id, `Your payment for request #${rows[0].request_id} was ${status.toLowerCase()}.`]
      );
    }
    return res.json({ message: `Payment marked ${status.toLowerCase()}.` });
  } catch (error) {
    console.error("Payment verification error:", error);
    return res.status(500).json({ message: "Unable to verify payment." });
  }
});

app.post("/api/contact", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim();
    const phone = String(req.body.phone || "").trim();
    const subject = String(req.body.subject || "General enquiry").trim();
    const message = String(req.body.message || "").trim();
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
      return res.status(400).json({ message: "Enter your name, a valid email and a message of at least 10 characters." });
    }
    await pool.query(
      `INSERT INTO contact_messages (name, email, phone, subject, message)
       VALUES (?, ?, ?, ?, ?)`,
      [name.slice(0, 120), email.slice(0, 180), phone.slice(0, 40), subject.slice(0, 160), message.slice(0, 5000)]
    );
    return res.status(201).json({ message: "Thank you. Your message has been sent to WasteSmart." });
  } catch (error) {
    console.error("Contact submission error:", error);
    return res.status(500).json({ message: "Unable to send your message right now." });
  }
});

app.get("/api/admin/contact-messages", verifyAdminToken, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200");
    return res.json(rows);
  } catch (error) {
    console.error("Contact messages error:", error);
    return res.status(500).json({ message: "Unable to load contact messages." });
  }
});

app.patch("/api/admin/contact-messages/:id", verifyAdminToken, async (req, res) => {
  try {
    const messageId = Number(req.params.id);
    const status = String(req.body.status || "");
    if (!isValidId(messageId) || !["New", "Read", "Resolved"].includes(status)) {
      return res.status(400).json({ message: "Invalid message or status." });
    }
    const [result] = await pool.query("UPDATE contact_messages SET status = ? WHERE id = ?", [status, messageId]);
    if (!result.affectedRows) return res.status(404).json({ message: "Contact message not found." });
    return res.json({ message: "Contact message updated." });
  } catch (error) {
    console.error("Contact message update error:", error);
    return res.status(500).json({ message: "Unable to update contact message." });
  }
});

// ============================================================

// 8. DISPATCH ROUTES

// ============================================================



const dispatchRoutes = require("./dispatchRoutes");



app.use(

  "/api/dispatch",

  dispatchRoutes({

    pool,

    verifyAdminToken,

    verifyStaffToken,

    optionalResidentToken,

  })

);



// ============================================================

// 9. 404 HANDLER

// ============================================================



app.use((req, res) => {

  return res.status(404).json({

    message: "Route not found.",

  });

});



// ============================================================

// 10. CENTRAL ERROR HANDLER

// ============================================================



app.use((err, req, res, next) => {

  console.error("Unhandled server error:", err);



  if (res.headersSent) {

    return next(err);

  }



  if (err.type === "entity.parse.failed") {

    return res.status(400).json({

      message:

        "Invalid JSON format. Please check your request body.",

    });

  }



  return res.status(500).json({

    message: "An unexpected server error occurred.",

  });

});



// ============================================================

// 11. START SERVER

// ============================================================



const PORT = process.env.PORT || 5000;



app.listen(PORT, () => {

  console.log(`WasteSmart server running on port ${PORT}`);

});