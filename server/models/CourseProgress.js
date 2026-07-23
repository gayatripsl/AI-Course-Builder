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

    // Tracks weak concepts identified by the remediation agent within this
    // topic, e.g. { concept: "recursion", attempts: 2, mastered: true }
    remediations: {
      type: [
        {
          concept: { type: String, required: true },
          attempts: { type: Number, default: 0 },
          mastered: { type: Boolean, default: false },
          lastAttemptAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

// One progress document per user+topic
courseProgressSchema.index({ user: 1, topic: 1 }, { unique: true });

export default mongoose.model("CourseProgress", courseProgressSchema);
