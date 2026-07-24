import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, Download } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";

export default function Certificates() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const certRef = useRef(null);

  useEffect(() => {
    api
      .get("/api/progress")
      .then((res) => {
        const earned = res.data.courses.filter((c) => c.certificateEarned);
        setCourses(earned);
        if (earned.length > 0) setSelected(earned[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  const downloadPdf = async () => {
    if (!certRef.current) return;
    const canvas = await html2canvas(certRef.current, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [canvas.width, canvas.height] });
    pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
    pdf.save(`${selected.displayTopic}-certificate.pdf`);
  };

  if (loading) return <p className="state-message">{t("loadingVideos")}</p>;
  if (courses.length === 0) {
    return <p className="state-message">{t("certificatesPage.empty")}</p>;
  }

  return (
    <div>
      <h2 className="page-title fade-in">{t("nav.certificates")}</h2>

      <div className="certificate-list">
        {courses.map((c) => (
          <button
            key={c._id}
            className={"certificate-chip" + (selected?._id === c._id ? " active" : "")}
            onClick={() => setSelected(c)}
          >
            <Award size={14} /> {c.displayTopic}
          </button>
        ))}
      </div>

      {selected && (
        <>
          <div className="certificate-preview" ref={certRef}>
            <div className="certificate-border">
              <Award size={36} className="certificate-award-icon" />
              <p className="certificate-eyebrow">{t("certificatesPage.certifies")}</p>
              <h2 className="certificate-name">{user?.name}</h2>
              <p className="certificate-body">
                {t("certificatesPage.completed")}{" "}
                <strong>{selected.displayTopic}</strong>{" "}
                {t("certificatesPage.withScore", { score: selected.bestScorePercent })}
              </p>
              <p className="certificate-date">
                {new Date(selected.updatedAt || Date.now()).toLocaleDateString()}
              </p>
              <p className="certificate-brand">{t("appName")}</p>
            </div>
          </div>

          <button className="quiz-submit" onClick={downloadPdf} style={{ marginTop: 18 }}>
            <Download size={16} style={{ marginRight: 6, verticalAlign: "middle" }} />
            {t("certificatesPage.download")}
          </button>
        </>
      )}
    </div>
  );
}
