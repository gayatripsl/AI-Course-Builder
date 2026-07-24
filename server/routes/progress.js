import express from "express";
import User from "../models/User.js";
import CourseProgress from "../models/CourseProgress.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

const POINTS_PER_CORRECT_ANSWER = 10;
const CERTIFICATE_THRESHOLD = 80; // percent

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isYesterday(a, b) {
  const oneDay = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((b.setHours(0, 0, 0, 0) - a.setHours(0, 0, 0, 0)) / oneDay);
  return diffDays === 1;
}

// GET /api/progress - all course progress + user stats for the logged-in user
router.get("/", async (req, res) => {
  try {
    const [courses, user] = await Promise.all([
      CourseProgress.find({ user: req.userId }).sort({ lastActivity: -1 }),
      User.findById(req.userId),
    ]);
    res.json({
      courses,
      points: user.points,
      streakCount: user.streakCount,
    });
  } catch {
    res.status(500).json({ error: "Could not load progress." });
  }
});

// POST /api/progress/submit-quiz
// body: { topic, correctCount, totalQuestions }
router.post("/submit-quiz", async (req, res) => {
  const { topic, correctCount, totalQuestions } = req.body;

  if (!topic || totalQuestions === undefined || correctCount === undefined) {
    return res.status(400).json({ error: "topic, correctCount, and totalQuestions are required." });
  }

  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const normalizedTopic = topic.trim().toLowerCase();

  try {
    // Update or create the CourseProgress document for this topic
    let course = await CourseProgress.findOne({ user: req.userId, topic: normalizedTopic });
    if (!course) {
      course = new CourseProgress({
        user: req.userId,
        topic: normalizedTopic,
        displayTopic: topic.trim(),
      });
    }

    course.quizzesTaken += 1;
    course.lastScorePercent = scorePercent;
    course.bestScorePercent = Math.max(course.bestScorePercent, scorePercent);
    course.lastActivity = new Date();
    if (course.bestScorePercent >= CERTIFICATE_THRESHOLD) {
      course.certificateEarned = true;
    }
    await course.save();

    // Update user points + streak
    const user = await User.findById(req.userId);
    user.points += correctCount * POINTS_PER_CORRECT_ANSWER;

    const now = new Date();
    if (!user.lastActivityDate) {
      user.streakCount = 1;
    } else if (isSameDay(new Date(user.lastActivityDate), new Date(now))) {
      // already active today, streak unchanged
    } else if (isYesterday(new Date(user.lastActivityDate), new Date(now))) {
      user.streakCount += 1;
    } else {
      user.streakCount = 1;
    }
    user.lastActivityDate = now;
    await user.save();

    res.json({
      course,
      points: user.points,
      streakCount: user.streakCount,
      lastActivityDate: user.lastActivityDate,
      certificateEarned: course.certificateEarned,
    });
  } catch (error) {
    console.error("submit-quiz error:", error.message);
    res.status(500).json({ error: "Could not save quiz result." });
  }
});

export default router;
