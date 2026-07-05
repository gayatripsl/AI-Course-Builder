import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../lib/api";
import VideoGrid from "../components/VideoGrid";

const VIDEO_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "te", label: "Telugu" },
  { code: "es", label: "Spanish" },
];

export default function SearchResults() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = searchParams.get("query") || "";

  const [videoLanguage, setVideoLanguage] = useState("en");
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!query) return;
    setLoading(true);
    setError(null);
    api
      .get("/api/videos", { params: { query, language: videoLanguage } })
      .then((res) => setVideos(res.data.videos))
      .catch(() => setError(t("errorFetching")))
      .finally(() => setLoading(false));
  }, [query, videoLanguage]);

  if (!query) {
    return <p className="state-message">{t("startSearching")}</p>;
  }

  return (
    <div>
      <div className="results-header">
        <p className="section-heading">
          {t("resultsFor")} "{query}"
        </p>
        <select
          aria-label={t("videoLanguageLabel")}
          value={videoLanguage}
          onChange={(e) => setVideoLanguage(e.target.value)}
        >
          {VIDEO_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.label}
            </option>
          ))}
        </select>
      </div>

      {loading && <p className="state-message">{t("loadingVideos")}</p>}
      {!loading && error && <p className="state-message">{error}</p>}
      {!loading && !error && videos.length === 0 && (
        <p className="state-message">{t("noResults")}</p>
      )}
      {!loading && !error && videos.length > 0 && (
        <>
          <VideoGrid videos={videos} topic={query} />
          <div className="quiz-cta">
            <div>
              <strong>{t("takeQuiz")}</strong>
            </div>
            <button
              onClick={() =>
                navigate(
                  `/quiz?topic=${encodeURIComponent(query)}&language=${videoLanguage}`
                )
              }
            >
              {t("quizTitle")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
