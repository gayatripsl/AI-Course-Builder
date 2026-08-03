import axios from "axios";
import { LANGUAGE_MAP } from "./llm.js";

/**
 * Searches YouTube for tutorial videos matching a search term.
 * Used both by the plain video search route and by the remediation agent
 * (which builds its own targeted search term for a weak concept).
 */
export async function searchYouTube(searchTerm, language, maxResults = 12) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error(
      "YOUTUBE_API_KEY is not set on the server. Add it to your .env file.",
    );
  }

  const response = await axios.get(
    "https://www.googleapis.com/youtube/v3/search",
    {
      timeout: 15000,
      params: {
        part: "snippet",
        q: searchTerm,
        type: "video",
        maxResults,
        relevanceLanguage: language || "en",
        key: apiKey,
      },
    },
  );

  return response.data.items.map((item) => ({
    videoId: item.id.videoId,
    title: item.snippet.title,
    description: item.snippet.description,
    thumbnail: item.snippet.thumbnails.medium.url,
    channelTitle: item.snippet.channelTitle,
    publishedAt: item.snippet.publishedAt,
    url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
  }));
}

export function buildBeginnerSearchTerm(query, language) {
  const languageWord = LANGUAGE_MAP[language];
  return languageWord
    ? `${query} tutorial for beginners in ${languageWord}`
    : `${query} tutorial for beginners`;
}
