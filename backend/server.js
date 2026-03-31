import express from "express";
import helmet from "helmet";
import cors from "cors";
import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";
import { z } from "zod";
import nodemailer from "nodemailer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 8080);
const SITE_ORIGIN = process.env.SITE_ORIGIN || "";

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "120kb" }));
app.use(
  cors({
    origin: SITE_ORIGIN ? [SITE_ORIGIN] : true,
  })
);

app.use((req, _res, next) => {
  if (req.path.startsWith("/api/")) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  }
  next();
});

const siteDir = path.resolve(__dirname, "..");
app.use(express.static(siteDir));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  message: z.string().trim().min(5).max(2000),
});

const messagesPath = path.join(__dirname, "messages.json");

async function appendMessage(entry) {
  let existing = [];
  try {
    const raw = await fs.readFile(messagesPath, "utf8");
    existing = JSON.parse(raw);
    if (!Array.isArray(existing)) existing = [];
  } catch {
    existing = [];
  }
  existing.push(entry);
  await fs.writeFile(messagesPath, JSON.stringify(existing, null, 2), "utf8");
}

function canSendEmail() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.MAIL_TO
  );
}

async function sendEmail({ name, email, message }) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: String(process.env.SMTP_SECURE || "false") === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const subject = `Portfolio Contact — ${name}`;
  const text = `Name: ${name}\nEmail: ${email}\n\n${message}`;

  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: process.env.MAIL_TO,
    replyTo: email,
    subject,
    text,
  });
}

app.post("/api/contact", async (req, res) => {
  const parsed = ContactSchema.safeParse(req.body);
  if (!parsed.success) {
    console.log("Contact validation failed");
    return res.status(400).json({
      ok: false,
      error: "Invalid input",
      issues: parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    });
  }

  const entry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...parsed.data,
    ip:
      (req.headers["x-forwarded-for"]?.toString().split(",")[0] || req.socket.remoteAddress || "")
        .trim(),
  };

  await appendMessage(entry);
  console.log(`Stored message ${entry.id}`);

  if (canSendEmail()) {
    try {
      await sendEmail(parsed.data);
    } catch (e) {
      console.log(`Email failed for ${entry.id}`);
      return res.status(202).json({
        ok: true,
        stored: true,
        emailed: false,
        message: "Saved message, email failed (check SMTP settings).",
      });
    }
  }

  return res.json({ ok: true, stored: true, emailed: canSendEmail() });
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(siteDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
  console.log(`Serving site from: ${siteDir}`);
});

