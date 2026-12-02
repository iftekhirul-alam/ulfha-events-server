import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB, getDbStatus } from "./config/db.js";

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

async function startServer() {
  await connectDB();
  app.listen(port, () => {
    console.log(`Ulfha Events server listening on port ${port}`);
  });
}

startServer();
