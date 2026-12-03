import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB, getDbStatus } from "./config/db.js";
import eventsRouter from "./routes/events.js";

const app = express();
const port = process.env.PORT || 8000;

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());

// Ensure MongoDB connection is ready across both local and Vercel serverless requests
app.use(async (req, res, next) => {
  const connected = await connectDB();
  if (!connected && req.path.startsWith("/api/")) {
    return res.status(503).json({
      message:
        "Database is not connected. Set MONGODB_URI in environment variables and allow access in MongoDB Atlas.",
    });
  }
  next();
});

function sendHealth(req, res) {
  res.json({
    status: "ok",
    service: "ulfha-events-server",
    database: getDbStatus(),
  });
}

app.get("/", sendHealth);
app.get("/health", sendHealth);
app.use("/api/events", eventsRouter);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
});

async function startServer() {
  await connectDB();
  app.listen(port, () => {
    console.log(`Ulfha Events server listening on port ${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
