import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB, getDbStatus } from "./config/db.js";
import eventsRouter from "./routes/events.js";

const app = express();
const port = process.env.PORT || 8000;
const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

app.use(
  cors({
    origin: clientUrl,
    credentials: true,
  })
);
app.use(express.json());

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

startServer();
