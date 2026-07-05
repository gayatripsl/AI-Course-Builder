import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Flame, Star, BookOpen } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import api from "../lib/api";

export default function ProgressPage() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/api/progress")
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="state-message">{t("loadingVideos")}</p>;

  const chartData = (data?.courses || []).map((c) => ({
    name: c.displayTopic,
    score: c.bestScorePercent,
  }));

  return (
    <div>
      <h2 className="page-title">{t("nav.progress")}</h2>

      <div className="stat-cards">
        <div className="stat-card">
          <Flame size={20} />
          <div>
            <div className="stat-number">{data?.streakCount || 0}</div>
            <div className="stat-label">{t("progressPage.dayStreak")}</div>
          </div>
        </div>
        <div className="stat-card">
          <Star size={20} />
          <div>
            <div className="stat-number">{data?.points || 0}</div>
            <div className="stat-label">{t("progressPage.totalPoints")}</div>
          </div>
        </div>
        <div className="stat-card">
          <BookOpen size={20} />
          <div>
            <div className="stat-number">{data?.courses?.length || 0}</div>
            <div className="stat-label">{t("progressPage.coursesStarted")}</div>
          </div>
        </div>
      </div>

      {chartData.length > 0 ? (
        <div className="panel">
          <h3 style={{ marginBottom: 16 }}>{t("progressPage.scoresByTopic")}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
              <YAxis stroke="var(--text-muted)" fontSize={12} domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  color: "var(--text)",
                }}
              />
              <Bar dataKey="score" fill="var(--primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="state-message">{t("progressPage.empty")}</p>
      )}
    </div>
  );
}
