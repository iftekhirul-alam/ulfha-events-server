import "dotenv/config";
import express from "express";
import cors from "cors";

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

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "ulfha-events-server",
  });
});

app.listen(port, () => {
  console.log(`Ulfha Events server listening on port ${port}`);
});
