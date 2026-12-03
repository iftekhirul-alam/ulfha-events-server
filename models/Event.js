import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Event title is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Event description is required"],
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: "General",
    },
    date: {
      type: Date,
      required: [true, "Event date is required"],
    },
    time: {
      type: String,
      trim: true,
      default: "",
    },
    location: {
      type: String,
      required: [true, "Event location is required"],
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: "",
    },
    price: {
      type: Number,
      min: [0, "Price cannot be negative"],
      default: 0,
    },
    capacity: {
      type: Number,
      min: [1, "Capacity must be at least 1"],
      default: 100,
    },
    organizerName: {
      type: String,
      trim: true,
      default: "",
    },
    organizerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    createdBy: {
      type: String,
      trim: true,
      default: "",
    },
    participants: {
      type: [
        {
          userId: { type: String, required: true },
          name: { type: String, trim: true, default: "" },
          email: { type: String, trim: true, lowercase: true, default: "" },
          joinedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const Event = mongoose.models.Event || mongoose.model("Event", eventSchema);

export default Event;
