import "dotenv/config";
import readline from "node:readline";
import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";

function askText(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(question) {
  if (!process.stdin.isTTY) {
    return askText(question);
  }

  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const onData = (ch) => {
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        stdin.setRawMode(false);
        process.stdout.write("\nCancelled.\n");
        process.exit(1);
      } else if (ch === "\u0008" || ch === "\u007f") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write("\b \b");
        }
      } else {
        value += ch;
        process.stdout.write("*");
      }
    };

    stdin.on("data", onData);
  });
}

try {
  const nameInput = await askText("Admin name (default: Admin): ");
  const name = nameInput || "Admin";
  const email = (await askText("Admin email: ")).toLowerCase();

  if (!email || !email.includes("@")) {
    console.error("Please enter a valid email address.");
    process.exit(1);
  }

  const password = await askHidden("Password (min 8 characters, hidden): ");
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  const confirm = await askHidden("Confirm password: ");
  if (password !== confirm) {
    console.error("Passwords do not match.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await pool.query(
    `INSERT INTO users (name, email, role, password_hash, is_active)
     VALUES (?, ?, 'admin', ?, TRUE)`,
    [name, email, passwordHash],
  );

  console.log(`Admin account created for ${email}`);
  await pool.end();
  process.exit(0);
} catch (err) {
  if (err && err.code === "ER_DUP_ENTRY") {
    console.error("A user with that email already exists.");
  } else {
    console.error("Could not create admin:", err instanceof Error ? err.message : err);
  }
  await pool.end().catch(() => {});
  process.exit(1);
}
