import mongoose from "mongoose";

const courseProgressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    topic: { type: String, required: true }, // normalized lowercase, e.g. "python"
    displayTopic: { type: String, required: true }, // original casing, e.g. "Python"

    quizzesTaken: { type: Number, default: 0 },
    bestScorePercent: { type: Number, default: 0 }, // 0-100
    lastScorePercent: { type: Number, default: 0 },
    certificateEarned: { type: Boolean, default: false },
    lastActivity: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One progress document per user+topic
courseProgressSchema.index({ user: 1, topic: 1 }, { unique: true });

export default mongoose.model("CourseProgress", courseProgressSchema);
