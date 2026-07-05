import express from "express";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

// GET /api/bookmarks - list current user's bookmarks
router.get("/", async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    res.json({ bookmarks: user.bookmarks });
  } catch {
    res.status(500).json({ error: "Could not load bookmarks." });
  }
});

// POST /api/bookmarks - save a video
router.post("/", async (req, res) => {
  const { videoId, title, thumbnail, channelTitle, url, topic } = req.body;
  if (!videoId) {
    return res.status(400).json({ error: "videoId is required." });
  }

  try {
    const user = await User.findById(req.userId);
    const alreadySaved = user.bookmarks.some((b) => b.videoId === videoId);
    if (alreadySaved) {
      return res.status(409).json({ error: "Already bookmarked." });
    }

    user.bookmarks.push({ videoId, title, thumbnail, channelTitle, url, topic });
    await user.save();
    res.status(201).json({ bookmarks: user.bookmarks });
  } catch {
    res.status(500).json({ error: "Could not save bookmark." });
  }
});

// DELETE /api/bookmarks/:videoId
router.delete("/:videoId", async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    user.bookmarks = user.bookmarks.filter((b) => b.videoId !== req.params.videoId);
    await user.save();
    res.json({ bookmarks: user.bookmarks });
  } catch {
    res.status(500).json({ error: "Could not remove bookmark." });
  }
});

export default router;
