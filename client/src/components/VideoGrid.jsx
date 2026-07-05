import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

function VideoCard({ video, topic }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleBookmark = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setSaving(true);
    try {
      if (saved) {
        await api.delete(`/api/bookmarks/${video.videoId}`);
        setSaved(false);
      } else {
        await api.post("/api/bookmarks", { ...video, topic });
        setSaved(true);
      }
    } catch {
      // If it's already bookmarked (409) just reflect that state
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="video-card">
      <div className="video-thumb-wrap">
        <img src={video.thumbnail} alt={video.title} />
        <button
          className="bookmark-button"
          onClick={toggleBookmark}
          disabled={saving}
          title={saved ? "Remove bookmark" : "Save video"}
        >
          {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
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
  );
}

export default function VideoGrid({ videos, topic }) {
  return (
    <div className="video-grid">
      {videos.map((video) => (
        <VideoCard key={video.videoId} video={video} topic={topic} />
      ))}
    </div>
  );
}
