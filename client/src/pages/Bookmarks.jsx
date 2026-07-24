import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookmarkX } from "lucide-react";
import api from "../lib/api";

export default function Bookmarks() {
  const { t } = useTranslation();
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/api/bookmarks")
      .then((res) => setBookmarks(res.data.bookmarks))
      .finally(() => setLoading(false));
  }, []);

  const removeBookmark = async (videoId) => {
    setBookmarks((prev) => prev.filter((b) => b.videoId !== videoId));
    try {
      await api.delete(`/api/bookmarks/${videoId}`);
    } catch {
      // ignore - list already updated optimistically
    }
  };

  if (loading) return <p className="state-message">{t("loadingVideos")}</p>;
  if (bookmarks.length === 0) {
    return <p className="state-message">{t("bookmarksPage.empty")}</p>;
  }

  return (
    <div>
      <h2 className="page-title fade-in">{t("nav.bookmarks")}</h2>
      <div className="video-grid">
        {bookmarks.map((video) => (
          <div className="video-card hover-lift" key={video.videoId}>
            <div className="video-thumb-wrap">
              <img src={video.thumbnail} alt={video.title} />
              <button
                className="bookmark-button"
                onClick={() => removeBookmark(video.videoId)}
                title={t("bookmarksPage.remove")}
              >
                <BookmarkX size={16} />
              </button>
            </div>
            <div className="video-card-body">
              <div className="video-card-title">{video.title}</div>
              <div className="video-card-channel">{video.channelTitle}</div>
              <a
                className="video-card-link"
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("watchOnYoutube")} →
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
