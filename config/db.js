import mongoose from "mongoose";

const READY_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let connectPromise = null;

/**
 * Returns the current Mongoose connection status label.
 */
export function getDbStatus() {
  return READY_STATES[mongoose.connection.readyState] ?? "unknown";
}

/**
 * Connects to MongoDB using MONGODB_URI if configured.
 * Reuses an existing connection or in-flight promise for serverless environments.
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const uri = (process.env.MONGODB_URI || process.env.MONGO_URI || "").trim();

  if (!uri) {
    console.warn(
      "MONGODB_URI is not set. Copy .env.example to .env and add your connection string."
    );
    return false;
  }

  connectPromise = mongoose
    .connect(uri, {
      dbName: process.env.DB_NAME || "ulfha-events",
      serverSelectionTimeoutMS: 5000,
    })
    .then((conn) => {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return true;
    })
    .catch((error) => {
      console.error("MongoDB connection failed:", error.message);
      return false;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}
