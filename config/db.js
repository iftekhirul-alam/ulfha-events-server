import mongoose from "mongoose";

const READY_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

/**
 * Returns the current Mongoose connection status label.
 */
export function getDbStatus() {
  return READY_STATES[mongoose.connection.readyState] ?? "unknown";
}

/**
 * Connects to MongoDB using MONGODB_URI if configured.
 * Returns true if connected, false if skipped or failed.
 */
export async function connectDB() {
  const uri = (process.env.MONGODB_URI || process.env.MONGO_URI || "").trim();

  if (!uri) {
    console.warn(
      "MONGODB_URI is not set. Copy .env.example to .env and add your connection string."
    );
    return false;
  }

  try {
    const conn = await mongoose.connect(uri, {
      dbName: process.env.DB_NAME || "ulfha-events",
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return true;
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    return false;
  }
}
