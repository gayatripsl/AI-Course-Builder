import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },

    points: { type: Number, default: 0 },
    streakCount: { type: Number, default: 0 },
    lastActivityDate: { type: Date, default: null }, // used to calculate streaks

    bookmarks: [
      {
        videoId: String,
        title: String,
        thumbnail: String,
        channelTitle: String,
        url: String,
        topic: String,
        savedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
