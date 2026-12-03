import express from "express";
import mongoose from "mongoose";
import Event from "../models/Event.js";
import { verifyAuth } from "../middleware/verifyAuth.js";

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

function isPastCalendarDate(dateInput) {
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return parsed <= endOfToday;
}

// GET /api/events - list events with optional filters (public)
router.get("/", async (req, res, next) => {
  try {
    const {
      category,
      search,
      createdBy,
      organizerEmail,
      joinedBy,
      upcoming,
      limit,
    } = req.query;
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
    if (joinedBy) {
      filter["participants.userId"] = String(joinedBy);
    }
    if (upcoming === "true") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      filter.date = { $gte: startOfToday };
    }
    if (search) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [
        { title: regex },
        { description: regex },
        { location: regex },
      ];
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

// GET /api/events/:id - get single event (public)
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

// POST /api/events - create an event (protected)
router.post("/", verifyAuth, async (req, res, next) => {
  try {
    const payload = pickEventFields(req.body);
    if (payload.date && isPastCalendarDate(payload.date)) {
      return res
        .status(400)
        .json({ message: "Event date must be in the future" });
    }
    payload.createdBy = req.user.id;
    if (!payload.organizerName && req.user.name) {
      payload.organizerName = req.user.name;
    }
    if (!payload.organizerEmail && req.user.email) {
      payload.organizerEmail = req.user.email;
    }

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

    const existing = await Event.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (existing.createdBy !== req.user.id) {
      return res
        .status(403)
        .json({ message: "You do not have permission to edit this event" });
    }

    const updates = pickEventFields(req.body);
    if (updates.date && isPastCalendarDate(updates.date)) {
      return res
        .status(400)
        .json({ message: "Event date must be in the future" });
    }
    const event = await Event.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ event });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
}

router.patch("/:id", verifyAuth, updateEventHandler);
router.put("/:id", verifyAuth, updateEventHandler);

// POST /api/events/:id/join - join an event (protected)
router.post("/:id/join", verifyAuth, async (req, res, next) => {
  try {
    if (!validateIdOrRespond(req.params.id, res)) return;

    const existing = await Event.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Event not found" });
    }

    const participants = Array.isArray(existing.participants)
      ? existing.participants
      : [];
    if (participants.some((p) => p.userId === req.user.id)) {
      return res
        .status(409)
        .json({ message: "You have already joined this event" });
    }

    const updated = await Event.findOneAndUpdate(
      {
        _id: req.params.id,
        "participants.userId": { $ne: req.user.id },
        $expr: {
          $lt: [{ $size: { $ifNull: ["$participants", []] } }, "$capacity"],
        },
      },
      {
        $push: {
          participants: {
            userId: req.user.id,
            name: req.user.name,
            email: req.user.email,
            joinedAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res
        .status(400)
        .json({ message: "This event has reached full capacity" });
    }

    res.json({ message: "Successfully joined the event", event: updated });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/events/:id/join - leave an event (protected)
router.delete("/:id/join", verifyAuth, async (req, res, next) => {
  try {
    if (!validateIdOrRespond(req.params.id, res)) return;

    const existing = await Event.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Event not found" });
    }

    const updated = await Event.findByIdAndUpdate(
      req.params.id,
      { $pull: { participants: { userId: req.user.id } } },
      { new: true }
    );

    res.json({ message: "Left event successfully", event: updated });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/events/:id - delete an event (protected)
router.delete("/:id", verifyAuth, async (req, res, next) => {
  try {
    if (!validateIdOrRespond(req.params.id, res)) return;

    const existing = await Event.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (existing.createdBy !== req.user.id) {
      return res
        .status(403)
        .json({ message: "You do not have permission to delete this event" });
    }

    await Event.findByIdAndDelete(req.params.id);
    res.json({ message: "Event deleted", id: existing._id });
  } catch (error) {
    next(error);
  }
});

export default router;
