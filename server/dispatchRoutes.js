// ============================================================
// WASTESMART - DISPATCH ROUTES
// Admin Dispatch | Driver | Picker | GPS | Resident Updates
// ============================================================

const express = require("express");

module.exports = function createDispatchRoutes({
  pool,
  verifyAdminToken,
  verifyStaffToken,
  optionalResidentToken,
}) {
  const router = express.Router();

  // --------------------------------------------------
  // CONFIGURATION
  // --------------------------------------------------

  // GPS older than this is considered stale for dispatch.
  // The driver's location can still be updated normally.
  const GPS_FRESHNESS_MINUTES = 2;

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  function isValidId(value) {
    return (
      (typeof value === "number" || typeof value === "string") &&
      String(value).trim() !== "" &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) > 0
    );
  }

  function isValidCoordinates(latitude, longitude) {
    return (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    );
  }

  function isClosedRequest(status) {
    return ["Completed", "Cancelled"].includes(status);
  }

  async function ensureActiveStaff(req, res) {
    const staffId = req.staff?.staffId;
    const role = req.staff?.role;

    if (!isValidId(staffId) || !["driver", "picker"].includes(role)) {
      res.status(403).json({
        message: "Invalid staff session.",
      });
      return false;
    }

    const [rows] = await pool.query(
      `SELECT id
       FROM staff
       WHERE id = ?
         AND role = ?
         AND is_active = 1`,
      [staffId, role]
    );

    if (!rows.length) {
      res.status(403).json({
        message: "Your staff account is inactive or unavailable.",
      });
      return false;
    }

    return true;
  }

  async function notify(
    recipientRole,
    recipientId,
    requestId,
    title,
    message,
    connection = pool
  ) {
    // Admin notifications use recipient_id = 0.
    // Do not use !recipientId here because that rejects zero.
    if (
      recipientId === null ||
      recipientId === undefined
    ) {
      return;
    }

    await connection.query(
      `INSERT INTO notifications
       (recipient_role, recipient_id, request_id, title, message)
       VALUES (?, ?, ?, ?, ?)`,
      [recipientRole, recipientId, requestId, title, message]
    );
  }

  async function notifyResident(
    request,
    title,
    message,
    connection = pool
  ) {
    if (request.resident_id) {
      await notify(
        "resident",
        request.resident_id,
        request.id,
        title,
        message,
        connection
      );
    }
  }

  async function notifyAssignmentRemoval(
    request,
    reason,
    connection
  ) {
    if (request.driver_id) {
      await notify(
        "driver",
        request.driver_id,
        request.id,
        "Assignment changed",
        reason,
        connection
      );
    }

    if (request.picker_id) {
      await notify(
        "picker",
        request.picker_id,
        request.id,
        "Assignment changed",
        reason,
        connection
      );
    }
  }

  // --------------------------------------------------
  // 1. ADMIN DISPATCH OVERVIEW
  // --------------------------------------------------

  router.get(
    "/admin/overview",
    verifyAdminToken,
    async (req, res) => {
      try {
        const [requests] = await pool.query(
          `SELECT
             cr.*,
             d.full_name AS driver_name,
             d.phone AS driver_phone,
             p.full_name AS picker_name,
             p.phone AS picker_phone,
             dl.latitude AS driver_latitude,
             dl.longitude AS driver_longitude,
             dl.is_on_duty AS driver_on_duty,
             dl.updated_at AS driver_location_updated
           FROM collection_requests cr
           LEFT JOIN staff d ON d.id = cr.driver_id
           LEFT JOIN staff p ON p.id = cr.picker_id
           LEFT JOIN driver_locations dl
             ON dl.driver_id = cr.driver_id
           ORDER BY cr.created_at DESC`
        );

        const [drivers] = await pool.query(
          `SELECT
             s.id,
             s.full_name,
             s.phone,
             s.is_active,
             s.zone_id,
             COALESCE(dl.is_on_duty, 0) AS is_on_duty,
             dl.latitude,
             dl.longitude,
             dl.updated_at,
             (
               SELECT COUNT(*)
               FROM collection_requests cr
               WHERE cr.driver_id = s.id
                 AND cr.status NOT IN ('Completed', 'Cancelled')
             ) AS active_jobs,
             CASE
               WHEN dl.updated_at IS NOT NULL
                AND dl.updated_at >= DATE_SUB(
                  NOW(),
                  INTERVAL ${GPS_FRESHNESS_MINUTES} MINUTE
                )
               THEN 1
               ELSE 0
             END AS gps_is_fresh
           FROM staff s
           LEFT JOIN driver_locations dl
             ON dl.driver_id = s.id
           WHERE s.role = 'driver'
             AND s.is_active = 1
           ORDER BY s.full_name`
        );

        const [pickers] = await pool.query(
          `SELECT
             s.id,
             s.full_name,
             s.phone,
             s.is_active,
             s.zone_id,
             (
          SELECT COUNT(*)
               FROM collection_requests cr
               WHERE cr.picker_id = s.id
                 AND cr.status NOT IN ('Completed', 'Cancelled')
             ) AS active_jobs
           FROM staff s
           WHERE s.role = 'picker'
             AND s.is_active = 1
           ORDER BY s.full_name`
        );

        const formattedDrivers = drivers.map((driver) => ({
          ...driver,
          is_available:
            Boolean(driver.is_on_duty) &&
            Number(driver.active_jobs) === 0,
        }));

        const formattedPickers = pickers.map((picker) => ({
          ...picker,
          is_available: Number(picker.active_jobs) === 0,
        }));

        return res.json({
          requests,
          drivers: formattedDrivers,
          pickers: formattedPickers,
        });
      } catch (error) {
        console.error("Dispatch overview error:", error);

        return res.status(500).json({
          message: "Unable to load dispatch information.",
        });
      }
    }
  );

  // --------------------------------------------------
  // 2. ADMIN ASSIGN OR REASSIGN A REQUEST
  // --------------------------------------------------

  router.patch(
    "/admin/requests/:id/assign",
    verifyAdminToken,
    async (req, res) => {
      let connection;

      try {
        const requestId = Number(req.params.id);

        const rawDriverId = req.body.driver_id;
        const rawPickerId = req.body.picker_id;

        if (
          !isValidId(requestId) ||
          !isValidId(rawDriverId) ||
          (
            rawPickerId !== undefined &&
            rawPickerId !== null &&
            rawPickerId !== "" &&
            !isValidId(rawPickerId)
          )
        ) {
          return res.status(400).json({
            message: "Please select a valid driver and picker.",
          });
        }

        const driverId = Number(rawDriverId);

        const pickerId =
          rawPickerId === undefined ||
          rawPickerId === null ||
          rawPickerId === ""
            ? null
            : Number(rawPickerId);

        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Lock the request to prevent simultaneous assignments
        // from overwriting each other.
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

        if (isClosedRequest(request.status)) {
          await connection.rollback();

          return res.status(409).json({
            message:
              "Completed or cancelled requests cannot be assigned.",
          });
        }

        // Lock the driver record so two administrators cannot
        // assign the same driver to different jobs simultaneously.
        const [drivers] = await connection.query(
          `SELECT id, full_name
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
            message: "The selected driver is inactive or unavailable.",
          });
        }

        // Driver must be on duty and have a recent GPS update.
        const [driverLocations] = await connection.query(
          `SELECT
             latitude,
             longitude,
             is_on_duty,
             updated_at
           FROM driver_locations
           WHERE driver_id = ?
           FOR UPDATE`,
          [driverId]
        );

        if (!driverLocations.length) {
          await connection.rollback();

          return res.status(409).json({
            message:
              "The selected driver has not shared a GPS location yet.",
          });
        }

        const driverLocation = driverLocations[0];

        if (!driverLocation.is_on_duty) {
          await connection.rollback();

          return res.status(409).json({
            message: "The selected driver is off duty.",
          });
        }

        const driverLatitude = Number(driverLocation.latitude);
        const driverLongitude = Number(driverLocation.longitude);

        if (!isValidCoordinates(driverLatitude, driverLongitude)) {
          await connection.rollback();

          return res.status(409).json({
            message:
              "The selected driver has no valid GPS coordinates. Ask the driver to share their location.",
          });
        }

        // A stale GPS timestamp is shown as a warning in the Dispatch Centre.
        // It does not block assignment when the driver is explicitly on duty.

        // Prevent assigning a driver who already has another
        // active collection request.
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

        // Validate and lock the picker, if one was selected.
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
              message: "The selected waste picker is unavailable.",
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

        // Inform the previous team if the request is being reassigned.
        const driverChanged =
          Number(request.driver_id || 0) !== driverId;

        const pickerChanged =
          Number(request.picker_id || 0) !== Number(pickerId || 0);

        if (driverChanged || pickerChanged) {
          await notifyAssignmentRemoval(
            request,
            `Request #${requestId} has been reassigned by the administrator.`,
            connection
          );
        }

        // Reset the job to Assigned so the new driver must
        // explicitly accept the assignment.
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

        await notify(
          "driver",
          driverId,
          requestId,
          "New collection assignment",
          `You have been assigned collection request #${requestId}.`,
          connection
        );

        if (pickerId !== null) {
          await notify(
            "picker",
            pickerId,
            requestId,
            "New waste collection assignment",
            `You have been assigned to request #${requestId}.`,
            connection
          );
        }

        await notifyResident(
          request,
          "Collection team assigned",
          "Your collection request has been approved and assigned to a collection team.",
          connection
        );

        await notify(
          "admin",
          0,
          requestId,
          "Assignment completed",
          `Request #${requestId} has been assigned.`,
          connection
        );

        await connection.commit();

        return res.json({
          message: "Request successfully assigned.",
          status: "Assigned",
        });
      } catch (error) {
        if (connection) {
          await connection.rollback();
        }

        console.error("Assignment error:", error);

        return res.status(500).json({
          message: "Unable to assign this request.",
        });
      } finally {
        if (connection) {
          connection.release();
        }
      }
    }
  );

  // --------------------------------------------------
  // 3. STAFF JOBS
  // --------------------------------------------------

  router.get(
    "/staff/jobs",
    verifyStaffToken,
    async (req, res) => {
      try {
        if (!(await ensureActiveStaff(req, res))) return;

        const assignmentColumn =
          req.staff.role === "driver"
            ? "driver_id"
            : "picker_id";

        const [jobs] = await pool.query(
          `SELECT
             cr.*,
             d.full_name AS driver_name,
             d.phone AS driver_phone,
             p.full_name AS picker_name,
             p.phone AS picker_phone
           FROM collection_requests cr
           LEFT JOIN staff d ON d.id = cr.driver_id
           LEFT JOIN staff p ON p.id = cr.picker_id
           WHERE cr.${assignmentColumn} = ?
           ORDER BY cr.collection_date ASC, cr.created_at DESC`,
          [req.staff.staffId]
        );

        return res.json(jobs);
      } catch (error) {
        console.error("Staff jobs error:", error);

        return res.status(500).json({
          message: "Unable to retrieve assigned jobs.",
        });
      }
    }
  );

  // --------------------------------------------------
  // 4. DRIVER ACCEPT OR REJECT ASSIGNMENT
  // --------------------------------------------------

  router.patch(
    "/staff/jobs/:id/decision",
    verifyStaffToken,
    async (req, res) => {
      let connection;

      try {
        if (!(await ensureActiveStaff(req, res))) return;

        if (req.staff.role !== "driver") {
          return res.status(403).json({
            message: "Only drivers can accept or reject assignments.",
          });
        }

        const requestId = Number(req.params.id);
        const { decision, reason } = req.body;

        if (!isValidId(requestId)) {
          return res.status(400).json({
            message: "Invalid collection request ID.",
          });
        }

        if (!["Accepted", "Rejected"].includes(decision)) {
          return res.status(400).json({
            message: "Invalid assignment decision.",
          });
        }

        connection = await pool.getConnection();

        await connection.beginTransaction();

        const [rows] = await connection.query(
          `SELECT *
           FROM collection_requests
           WHERE id = ?
           FOR UPDATE`,
          [requestId]
        );

        if (!rows.length) {
          await connection.rollback();

          return res.status(404).json({
            message: "Collection request not found.",
          });
        }

        const request = rows[0];

        if (
          Number(request.driver_id) !==
          Number(req.staff.staffId)
        ) {
          await connection.rollback();

          return res.status(404).json({
            message: "This job is not assigned to you.",
          });
        }

        if (isClosedRequest(request.status)) {
          await connection.rollback();

          return res.status(409).json({
            message: "This request is already closed.",
          });
        }

        if (request.driver_status !== "Assigned") {
          await connection.rollback();

          return res.status(409).json({
            message: "This assignment has already been processed.",
          });
        }

        if (decision === "Accepted") {
          await connection.query(
            `UPDATE collection_requests
             SET driver_status = 'Accepted',
                 status = 'Accepted'
             WHERE id = ?`,
            [requestId]
          );

          await notifyResident(
            request,
            "Driver accepted your request",
            "Your assigned driver has accepted the collection job.",
            connection
          );

          await notify(
            "admin",
            0,
            requestId,
            "Driver accepted assignment",
            `The driver accepted request #${requestId}.`,
            connection
          );
        } else {
          // Release BOTH team members. The picker was assigned
          // to this driver's team and must not remain stuck on
          // a request that has returned to the admin.
          await connection.query(
            `UPDATE collection_requests
             SET driver_id = NULL,
                 picker_id = NULL,
                 driver_status = 'Rejected',
                 picker_status = 'Unassigned',
                 status = 'Pending'
             WHERE id = ?`,
            [requestId]
          );

          const cleanReason =
            typeof reason === "string" && reason.trim()
              ? reason.trim().slice(0, 300)
              : "No reason provided";

          if (request.picker_id) {
            await notify(
              "picker",
              request.picker_id,
              requestId,
              "Team assignment cancelled",
              `The driver rejected request #${requestId}. The request will be reassigned.`,
              connection
            );
          }

          await notify(
            "admin",
            0,
            requestId,
            "Driver rejected assignment",
            `Request #${requestId} was rejected. Reason: ${cleanReason}`,
            connection
          );

          await notifyResident(
            request,
            "Driver assignment changed",
            "Your collection request is being reassigned.",
            connection
          );
        }

        await connection.commit();

        return res.json({
          message: `Assignment ${decision.toLowerCase()} successfully.`,
          decision,
        });
      } catch (error) {
        if (connection) {
          await connection.rollback();
        }

        console.error("Assignment decision error:", error);

        return res.status(500).json({
          message: "Unable to process this assignment.",
        });
      } finally {
        if (connection) {
          connection.release();
        }
      }
    }
  );

  // --------------------------------------------------
  // 5. DRIVER / PICKER JOB PROGRESS
  // --------------------------------------------------
  //
  // DRIVER:
  // Assigned -> Accepted -> En Route -> Arrived
  // -> Collecting -> Completed
  //
  // PICKER:
  // Assigned -> Collected
  //
  // A driver cannot complete a request until an assigned
  // picker has confirmed collection.
  // --------------------------------------------------

  router.patch(
    "/staff/jobs/:id/progress",
    verifyStaffToken,
    async (req, res) => {
      let connection;

      try {
        if (!(await ensureActiveStaff(req, res))) return;

        const requestId = Number(req.params.id);
        const { status } = req.body;

        if (!isValidId(requestId)) {
          return res.status(400).json({
            message: "Invalid collection request ID.",
          });
        }

        connection = await pool.getConnection();

        await connection.beginTransaction();

        const [rows] = await connection.query(
          `SELECT *
           FROM collection_requests
           WHERE id = ?
           FOR UPDATE`,
          [requestId]
        );

        if (!rows.length) {
          await connection.rollback();

          return res.status(404).json({
            message: "Collection request not found.",
          });
        }

        const request = rows[0];

        if (isClosedRequest(request.status)) {
          await connection.rollback();

          return res.status(409).json({
            message: "This collection request is already closed.",
          });
        }

        // ---------------- DRIVER PROGRESS ----------------

        if (req.staff.role === "driver") {
          if (
            Number(request.driver_id) !==
            Number(req.staff.staffId)
          ) {
            await connection.rollback();

            return res.status(403).json({
              message: "This job is not assigned to you.",
            });
          }

          const transitions = {
            Accepted: "En Route",
            "En Route": "Arrived",
            Arrived: "Collecting",
            Collecting: "Completed",
          };

          const expectedNextStatus =
            transitions[request.driver_status];

          if (expectedNextStatus !== status) {
            await connection.rollback();

            return res.status(409).json({
              message:
                "This is not the next permitted job status.",
              currentStatus: request.driver_status,
              expectedNextStatus: expectedNextStatus || null,
            });
          }

          if (
            status === "Completed" &&
            request.picker_id !== null &&
            request.picker_status !== "Collected"
          ) {
            await connection.rollback();

            return res.status(409).json({
              message:
                "The assigned waste picker must confirm collection first.",
            });
          }

          await connection.query(
            `UPDATE collection_requests
             SET driver_status = ?,
                 status = ?,
                 completed_at = CASE
                   WHEN ? = 'Completed' THEN NOW()
                   ELSE completed_at
                 END
             WHERE id = ?`,
            [status, status, status, requestId]
          );

          await notifyResident(
            request,
            "Collection progress updated",
            `Your collection request is now: ${status}.`,
            connection
          );

          await notify(
            "admin",
            0,
            requestId,
            "Collection progress updated",
            `Request #${requestId} is now ${status}.`,
            connection
          );

          if (
            status === "Completed" &&
            request.picker_id
          ) {
            await notify(
              "picker",
              request.picker_id,
              requestId,
              "Collection job completed",
              `Request #${requestId} has been completed.`,
              connection
            );
          }
        }

        // ---------------- PICKER PROGRESS ----------------

        else if (req.staff.role === "picker") {
          if (
            Number(request.picker_id) !==
            Number(req.staff.staffId)
          ) {
            await connection.rollback();

            return res.status(403).json({
              message: "This job is not assigned to you.",
            });
          }

          if (status !== "Collected") {
            await connection.rollback();

            return res.status(400).json({
              message: "Waste pickers can confirm collection only.",
            });
          }

          if (request.picker_status === "Collected") {
            await connection.rollback();

            return res.status(409).json({
              message: "Waste collection has already been confirmed.",
            });
          }

          if (request.driver_status !== "Collecting") {
            await connection.rollback();

            return res.status(409).json({
              message: "The driver must start collection before the picker can confirm it.",
            });
          }

          await connection.query(
            `UPDATE collection_requests
             SET picker_status = 'Collected',
                 collected_at = NOW()
             WHERE id = ?`,
            [requestId]
          );

          if (request.driver_id) {
            await notify(
              "driver",
              request.driver_id,
              requestId,
              "Waste collection confirmed",
              `The picker has confirmed collection for request #${requestId}.`,
              connection
            );
          }

          await notifyResident(
            request,
            "Waste collection confirmed",
            "The waste picker has confirmed that your waste was collected.",
            connection
          );

          await notify(
            "admin",
            0,
            requestId,
            "Waste collection confirmed",
            `The picker confirmed collection for request #${requestId}.`,
            connection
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
        if (connection) {
          await connection.rollback();
        }

        console.error("Job progress error:", error);

        return res.status(500).json({
          message: "Unable to update job progress.",
        });
      } finally {
        if (connection) {
          connection.release();
        }
      }
    }
  );

  // --------------------------------------------------
  // 6. DRIVER ON-DUTY / OFF-DUTY
  // --------------------------------------------------

  router.get(
    "/staff/availability",
    verifyStaffToken,
    async (req, res) => {
      try {
        if (!(await ensureActiveStaff(req, res))) return;

        if (req.staff.role !== "driver") {
          return res.status(403).json({
            message: "Only drivers have GPS availability settings.",
          });
        }

        const [rows] = await pool.query(
          `SELECT
             is_on_duty,
             latitude,
             longitude,
             updated_at
           FROM driver_locations
           WHERE driver_id = ?`,
          [req.staff.staffId]
        );

        return res.json(
          rows[0] || {
            is_on_duty: false,
            latitude: null,
            longitude: null,
            updated_at: null,
          }
        );
      } catch (error) {
        console.error("Availability error:", error);

        return res.status(500).json({
          message: "Unable to retrieve driver availability.",
        });
      }
    }
  );

  router.patch(
    "/staff/availability",
    verifyStaffToken,
    async (req, res) => {
      let connection;

      try {
        if (!(await ensureActiveStaff(req, res))) return;

        if (req.staff.role !== "driver") {
          return res.status(403).json({
            message: "Only drivers can change duty status.",
          });
        }

        const { onDuty, latitude, longitude } = req.body;

        if (typeof onDuty !== "boolean") {
          return res.status(400).json({
            message: "A valid onDuty value is required.",
          });
        }

        connection = await pool.getConnection();

        await connection.beginTransaction();

        if (onDuty) {
          const lat = Number(latitude);
          const lng = Number(longitude);

          if (!isValidCoordinates(lat, lng)) {
            await connection.rollback();

            return res.status(400).json({
              message:
                "Valid GPS coordinates are required to go on duty.",
            });
          }

          await connection.query(
            `INSERT INTO driver_locations
             (driver_id, latitude, longitude, is_on_duty, updated_at)
             VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)
             ON DUPLICATE KEY UPDATE
               latitude = VALUES(latitude),
               longitude = VALUES(longitude),
               is_on_duty = 1,
               updated_at = CURRENT_TIMESTAMP`,
            [req.staff.staffId, lat, lng]
          );
        } else {
          // A driver cannot go off duty while responsible for
          // an active collection request.
          const [activeJobs] = await connection.query(
            `SELECT id
             FROM collection_requests
             WHERE driver_id = ?
               AND status NOT IN ('Completed', 'Cancelled')
             LIMIT 1
             FOR UPDATE`,
            [req.staff.staffId]
          );

          if (activeJobs.length) {
            await connection.rollback();

            return res.status(409).json({
              message:
                "You still have an active collection job. Complete or have it reassigned before going off duty.",
            });
          }

          await connection.query(
            `UPDATE driver_locations
             SET is_on_duty = 0,
                 updated_at = CURRENT_TIMESTAMP
             WHERE driver_id = ?`,
            [req.staff.staffId]
          );
        }

        await connection.commit();

        return res.json({
          message: onDuty
            ? "You are now on duty."
            : "You are now off duty.",
          is_on_duty: onDuty,
        });
      } catch (error) {
        if (connection) {
          await connection.rollback();
        }

        console.error("Duty status error:", error);

        return res.status(500).json({
          message: "Unable to change duty status.",
        });
      } finally {
        if (connection) {
          connection.release();
        }
      }
    }
  );

  // --------------------------------------------------
  // 7. DRIVER GPS UPDATES
  // --------------------------------------------------

  router.post(
    "/staff/location",
    verifyStaffToken,
    async (req, res) => {
      try {
        if (!(await ensureActiveStaff(req, res))) return;

        if (req.staff.role !== "driver") {
          return res.status(403).json({
            message: "Only drivers can share GPS locations.",
          });
        }

        // Reject empty values. Number("") would otherwise become 0.
        if (
          req.body.latitude === undefined ||
          req.body.latitude === null ||
          req.body.latitude === "" ||
          req.body.longitude === undefined ||
          req.body.longitude === null ||
          req.body.longitude === ""
        ) {
          return res.status(400).json({
            message: "Both GPS coordinates are required.",
          });
        }

        const latitude = Number(req.body.latitude);
        const longitude = Number(req.body.longitude);

        if (!isValidCoordinates(latitude, longitude)) {
          return res.status(400).json({
            message: "Invalid GPS coordinates.",
          });
        }

        const [result] = await pool.query(
          `UPDATE driver_locations
           SET latitude = ?,
               longitude = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE driver_id = ?
             AND is_on_duty = 1`,
          [latitude, longitude, req.staff.staffId]
        );

        if (!result.affectedRows) {
          return res.status(403).json({
            message: "Go on duty before sharing your location.",
          });
        }

        return res.json({
          message: "GPS location updated.",
          latitude,
          longitude,
          updated_at: new Date().toISOString(),
        });
      } catch (error) {
        console.error("GPS update error:", error);

        return res.status(500).json({
          message: "Unable to update GPS location.",
        });
      }
    }
  );

  // --------------------------------------------------
  // 8. RESIDENT REQUEST UPDATES
  // --------------------------------------------------

  router.get(
    "/resident/updates",
    optionalResidentToken,
    async (req, res) => {
      try {
        if (!req.resident) {
          return res.status(401).json({
            message:
              "Please log in to view your collection updates.",
          });
        }

        const [requests] = await pool.query(
          `SELECT
             cr.id,
             cr.name,
             cr.location,
             cr.estate,
             cr.building_name,
             cr.house_number,
             cr.landmark,
             cr.directions,
             cr.latitude,
             cr.longitude,
             cr.waste_type,
             cr.collection_date,
             cr.status,
             cr.driver_status,
             cr.picker_status,
             cr.created_at,
             cr.collected_at,
             cr.completed_at,
             d.full_name AS driver_name,
             d.phone AS driver_phone,
             p.full_name AS picker_name
           FROM collection_requests cr
           LEFT JOIN staff d ON d.id = cr.driver_id
           LEFT JOIN staff p ON p.id = cr.picker_id
           WHERE cr.resident_id = ?
           ORDER BY cr.created_at DESC`,
          [req.resident.residentId]
        );

        return res.json(requests);
      } catch (error) {
        console.error("Resident updates error:", error);

        return res.status(500).json({
          message: "Unable to retrieve collection updates.",
        });
      }
    }
  );

  // --------------------------------------------------
  // 9. PERSISTENT NOTIFICATIONS
  // --------------------------------------------------

  function notificationAuth(req, res, next) {
    const role = req.params.role;

    if (role === "admin") {
      return verifyAdminToken(req, res, next);
    }

    if (role === "staff") {
      return verifyStaffToken(req, res, next);
    }

    if (role === "resident") {
      return optionalResidentToken(req, res, next);
    }

    return res.status(404).json({
      message: "Notification route not found.",
    });
  }

  function getNotificationRecipient(req, res) {
    const role = req.params.role;

    if (role === "admin") {
      return {
        role: "admin",
        id: 0,
      };
    }

    if (role === "staff") {
      if (!req.staff) {
        res.status(401).json({
          message: "Please log in to view notifications.",
        });

        return null;
      }

      return {
        role: req.staff.role,
        id: req.staff.staffId,
      };
    }

    if (role === "resident") {
      if (!req.resident) {
        res.status(401).json({
          message: "Please log in to view notifications.",
        });

        return null;
      }

      return {
        role: "resident",
        id: req.resident.residentId,
      };
    }

    res.status(404).json({
      message: "Notification route not found.",
    });

    return null;
  }

  router.get(
    "/:role/notifications",
    notificationAuth,
    async (req, res) => {
      try {
        if (
          req.params.role === "staff" &&
          !(await ensureActiveStaff(req, res))
        ) {
          return;
        }

        const recipient = getNotificationRecipient(req, res);

        if (!recipient) return;

        const [notifications] = await pool.query(
          `SELECT *
           FROM notifications
           WHERE recipient_role = ?
             AND recipient_id = ?
           ORDER BY created_at DESC
           LIMIT 50`,
          [recipient.role, recipient.id]
        );

        return res.json(notifications);
      } catch (error) {
        console.error("Notifications error:", error);

        return res.status(500).json({
          message: "Unable to retrieve notifications.",
        });
      }
    }
  );

  router.patch(
    "/:role/notifications/:id/read",
    notificationAuth,
    async (req, res) => {
      try {
        if (
          req.params.role === "staff" &&
          !(await ensureActiveStaff(req, res))
        ) {
          return;
        }

        const notificationId = Number(req.params.id);

        if (!isValidId(notificationId)) {
          return res.status(400).json({
            message: "Invalid notification ID.",
          });
        }

        const recipient = getNotificationRecipient(req, res);

        if (!recipient) return;

        const [result] = await pool.query(
          `UPDATE notifications
           SET is_read = 1
           WHERE id = ?
             AND recipient_role = ?
             AND recipient_id = ?`,
          [
            notificationId,
            recipient.role,
            recipient.id,
          ]
        );

        if (!result.affectedRows) {
          return res.status(404).json({
            message: "Notification not found.",
          });
        }

        return res.json({
          message: "Notification marked as read.",
        });
      } catch (error) {
        console.error("Mark notification read error:", error);

        return res.status(500).json({
          message: "Unable to update notification.",
        });
      }
    }
  );

  // --------------------------------------------------
  // END OF DISPATCH ROUTES
  // --------------------------------------------------
  // ------------------------------------------------------------
  // ADMIN: REMOVE THE TEAM, OR CANCEL A REQUEST
  // ------------------------------------------------------------
  function closeOrRelease(action) {
    return async (req, res) => {
      let connection;

      try {
        const requestId = Number(req.params.id);
        if (!isValidId(requestId)) {
          return res.status(400).json({ message: "Invalid collection request ID." });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
          "SELECT * FROM collection_requests WHERE id = ? FOR UPDATE",
          [requestId]
        );

        if (!rows.length) {
          await connection.rollback();
          return res.status(404).json({ message: "Collection request not found." });
        }

        const request = rows[0];

        if (isClosedRequest(request.status)) {
          await connection.rollback();
          return res.status(409).json({ message: "This request is already closed." });
        }

        const cancelled = action === "cancel";
        await connection.query(
          `UPDATE collection_requests
           SET driver_id = NULL, picker_id = NULL,
               driver_status = 'Unassigned', picker_status = 'Unassigned',
               status = ?
           WHERE id = ?`,
          [cancelled ? "Cancelled" : "Pending", requestId]
        );

        await notifyAssignmentRemoval(
          request,
          cancelled
            ? `Request #${requestId} was cancelled by the administrator.`
            : `You were removed from request #${requestId}.`,
          connection
        );
        await notifyResident(
          request,
          cancelled ? "Request cancelled" : "Collection team changed",
          cancelled
            ? `Your collection request #${requestId} was cancelled.`
            : "Your collection request is waiting for a new team.",
          connection
        );

        await connection.commit();
        return res.json({
          message: cancelled ? "Request cancelled." : "Team removed from the request.",
        });
      } catch (error) {
        if (connection) await connection.rollback();
        console.error(`Request ${action} error:`, error);
        return res.status(500).json({ message: "Unable to update this request." });
      } finally {
        if (connection) connection.release();
      }
    };
  }

  router.patch("/admin/requests/:id/unassign", verifyAdminToken, closeOrRelease("unassign"));
  router.patch("/admin/requests/:id/cancel", verifyAdminToken, closeOrRelease("cancel"));


  return router;
};