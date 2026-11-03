
const bcrypt = require("bcryptjs");
const db = require("./db");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function createAdmin() {
  try {
    rl.question("Enter administrator email: ", async (email) => {
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanEmail || !cleanEmail.includes("@")) {
        console.log("Please enter a valid email address.");
        rl.close();
        await db.end();
        return;
      }

      rl.question("Enter a password (at least 12 characters): ", async (password) => {
        if (password.length < 12) {
          console.log("Password must be at least 12 characters.");
          rl.close();
          await db.end();
          return;
        }

        try {
          const passwordHash = await bcrypt.hash(password, 12);

          await db.execute(
            "INSERT INTO admins (email, password_hash) VALUES (?, ?)",
            [cleanEmail, passwordHash]
          );

          console.log("Administrator account created successfully!");
        } catch (error) {
          if (error.code === "ER_DUP_ENTRY") {
            console.log("An administrator with that email already exists.");
          } else {
            console.error("Could not create administrator:", error.message);
          }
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

createAdmin();
