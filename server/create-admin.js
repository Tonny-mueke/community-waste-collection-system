const bcrypt = require("bcryptjs");
const db = require("./db");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function resetAdmin() {
  try {
    rl.question("Enter administrator email: ", async (email) => {
      const cleanEmail = email.trim().toLowerCase();

      rl.question("Enter a NEW password (at least 12 characters): ", async (password) => {
        if (password.length < 12) {
          console.log("Password must be at least 12 characters.");
          rl.close();
          await db.end();
          return;
        }

        try {
          const passwordHash = await bcrypt.hash(password, 12);

          const [result] = await db.execute(
            "UPDATE admins SET password_hash = ? WHERE email = ?",
            [passwordHash, cleanEmail]
          );

          if (result.affectedRows === 0) {
            await db.execute(
              "INSERT INTO admins (email, password_hash) VALUES (?, ?)",
              [cleanEmail, passwordHash]
            );
            console.log("National administrator created.");
          } else {
            console.log("Administrator password updated successfully!");
          }
        } catch (error) {
          console.error("Password reset failed:", error.message);
        } finally {
          rl.close();
          await db.end();
        }
      });
    });
  } catch (error) {
    console.error("Error:", error.message);
    rl.close();
    await db.end();
  }
}

resetAdmin();