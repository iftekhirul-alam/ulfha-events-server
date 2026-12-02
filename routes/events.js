import express from "express";
import mongoose from "mongoose";
import Event from "../models/Event.js";

const router = express.Router();

const UPDATABLE_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "time",
  "location",
  "imageUrl",
  "price",
  "capacity",
  "organizerName",
  "organizerEmail",
  "createdBy",
];

function pickEventFields(body = {}) {
  const data = {};
  for (const field of UPDATABLE_FIELDS) {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  }
  return data;
}

function validateIdOrRespond(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid event ID" });
    return false;
  }
  return true;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/events - list events with optional filters
router.get("/", async (req, res, next) => {
  try {
    const { category, search, createdBy, organizerEmail, upcoming, limit } = req.query;
    const filter = {};

    if (category && category !== "All") {
      filter.category = category;
    }
    if (createdBy) {
      filter.createdBy = createdBy;
    }
    if (organizerEmail) {
      filter.organizerEmail = String(organizerEmail).toLowerCase();
    }
    if (upcoming === "true") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      filter.date = { $gte: startOfToday };
    }
    if (search) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    let query = Event.find(filter).sort({ date: 1, createdAt: -1 });
    const parsedLimit = Number.parseInt(String(limit ?? ""), 10);
    if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
      query = query.limit(parsedLimit);
    }

    const events = await query;
    res.json({ events });
  } catch (error) {
    next(error);
  }
});

// GET /api/events/:id - get single event
router.get("/:id", async (req, res, next) => {
  try {
    if (!validateIdOrRespond(req.params.id, res)) return;

    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    res.json({ event });
  } catch (error) {
    next(error);
  }
});

// POST /api/events - create an event
router.post("/", async (req, res, next) => {
  try {
    const payload = pickEventFields(req.body);
    const event = await Event.create(payload);
    res.status(201).json({ event });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
});

async function updateEventHandler(req, res, next) {
  try {
    if (!validateIdOrRespond(req.params.id, res)) return;

    const updates = pickEventFields(req.body);
    const event = await Event.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    res.json({ event });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
}

router.patch("/:id", updateEventHandler);
router.put("/:id", updateEventHandler);

// DELETE /api/events/:id - delete an event
router.delete("/:id", async (req, res, next) => {
  try {
    if (!validateIdOrRespond(req.params.id, res)) return;

    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    res.json({ message: "Event deleted", id: event._id });
  } catch (error) {
    next(error);
  }
});

export default router;
