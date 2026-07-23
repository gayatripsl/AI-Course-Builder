import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import videosRouter from "./routes/videos.js";
import quizRouter from "./routes/quiz.js";
import authRouter from "./routes/auth.js";
import bookmarksRouter from "./routes/bookmarks.js";
import progressRouter from "./routes/progress.js";
import agentRouter from "./routes/agent.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

connectDB();

// Allow requests from the frontend (during dev this is usually http://localhost:5173)
app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
  })
);
app.use(express.json());

// Health check - useful to confirm the deployed backend is alive
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "AI Course Builder API is running" });
});

app.use("/api/videos", videosRouter);
app.use("/api/quiz", quizRouter);
app.use("/api/auth", authRouter);
app.use("/api/bookmarks", bookmarksRouter);
app.use("/api/progress", progressRouter);
app.use("/api/agent", agentRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
