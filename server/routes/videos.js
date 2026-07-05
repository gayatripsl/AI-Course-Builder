import express from "express";
import axios from "axios";

const router = express.Router();

// GET /api/videos?query=python&language=en
// Searches YouTube for videos matching the course topic, optionally
// biased towards a spoken language (via relevanceLanguage).
router.get("/", async (req, res) => {
  const { query, language } = req.query;

  if (!query || query.trim() === "") {
    return res.status(400).json({ error: "A 'query' parameter is required." });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "YOUTUBE_API_KEY is not set on the server. Add it to your .env file.",
    });
  }

  try {
    // Append the language name to the search so results are more likely
    // to actually be presented in that language (e.g. "python tutorial in hindi")
    const languageMap = {
      en: "English",
      hi: "Hindi",
      te: "Telugu",
      es: "Spanish",
    };
    const languageWord = languageMap[language];
    const searchTerm = languageWord
      ? `${query} tutorial for beginners in ${languageWord}`
      : `${query} tutorial for beginners`;

    const response = await axios.get(
      "https://www.googleapis.com/youtube/v3/search",
      {
        params: {
          part: "snippet",
          q: searchTerm,
          type: "video",
          maxResults: 12,
          relevanceLanguage: language || "en",
          key: apiKey,
        },
      }
    );

    const videos = response.data.items.map((item) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnail: item.snippet.thumbnails.medium.url,
      channelTitle: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
    }));

    res.json({ query, language: language || "en", videos });
  } catch (error) {
    console.error("YouTube API error:", error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to fetch videos from YouTube. Check your API key and quota.",
    });
  }
});

export default router;
