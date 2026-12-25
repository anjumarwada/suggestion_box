const express = require("express");
const router = express.Router();
const Suggestion = require("../models/Suggestion");

const formatSuggestion = (doc) => ({
  ...doc.toObject(),
  id: doc._id.toString(),
  votes: doc.votes || 0,
});

// GET all suggestions
router.get("/", async (req, res) => {
  try {
    const suggestions = await Suggestion.find().sort({ createdAt: -1 });
    res.json(suggestions.map(formatSuggestion));
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch suggestions" });
  }
});

// POST create a new suggestion
router.post("/", async (req, res) => {
  try {
    const { studentName, studentId, phoneNumber, title, category, description } = req.body;

    if (
      !studentName?.trim() ||
      !studentId?.trim() ||
      !phoneNumber?.trim() ||
      !title?.trim() ||
      !category?.trim() ||
      !description?.trim()
    ) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!/^\d{10}$/.test(phoneNumber.trim())) {
      return res.status(400).json({ message: "Phone number must be 10 digits" });
    }

    const newSuggestion = new Suggestion({
      studentName: studentName.trim(),
      studentId: studentId.trim(),
      phoneNumber: phoneNumber.trim(),
      title: title.trim(),
      category: category.trim(),
      description: description.trim(),
      votes: 0,
    });

    const saved = await newSuggestion.save();
    res.status(201).json(formatSuggestion(saved));
  } catch (err) {
    res.status(500).json({ message: "Failed to save suggestion" });
  }
});

// PATCH upvote a suggestion (for Students)
router.patch("/:id/vote", async (req, res) => {
  try {
    const updated = await Suggestion.findByIdAndUpdate(
      req.params.id,
      { $inc: { votes: 1 } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: "Suggestion not found" });
    }

    res.json(formatSuggestion(updated));
  } catch (err) {
    res.status(500).json({ message: "Failed to record vote" });
  }
});

// PATCH update status (for Admin)
router.patch("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    if (!["Pending", "Approved", "Rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const updated = await Suggestion.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ message: "Suggestion not found" });
    }

    res.json(formatSuggestion(updated));
  } catch (err) {
    res.status(500).json({ message: "Failed to update status" });
  }
});

// DELETE a suggestion (for Admin)
router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Suggestion.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Suggestion not found" });
    }
    res.json({ message: "Suggestion deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete suggestion" });
  }
});

module.exports = router;