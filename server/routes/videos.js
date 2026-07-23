import express from "express";
import { searchYouTube, buildBeginnerSearchTerm } from "../services/youtube.js";

const router = express.Router();

// GET /api/videos?query=python&language=en
// Searches YouTube for videos matching the course topic, optionally
// biased towards a spoken language (via relevanceLanguage).
router.get("/", async (req, res) => {
  const { query, language } = req.query;

  if (!query || query.trim() === "") {
    return res.status(400).json({ error: "A 'query' parameter is required." });
  }

  try {
    const searchTerm = buildBeginnerSearchTerm(query, language);
    const videos = await searchYouTube(searchTerm, language || "en");
    res.json({ query, language: language || "en", videos });
  } catch (error) {
    console.error("YouTube API error:", error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to fetch videos from YouTube. Check your API key and quota.",
    });
  }
});

export default router;
