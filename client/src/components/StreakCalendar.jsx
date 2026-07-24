import { Check } from "lucide-react";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
const ONE_DAY_MS = 86400000;

function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sun ... 6 = Sat
  const diff = (day === 0 ? -6 : 1) - day; // shift back to Monday
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Renders the current Mon-Sun week and marks which days fall inside the
// user's real streak window, derived from streakCount + lastActivityDate
// (both come straight from the backend — nothing here is fabricated).
export default function StreakCalendar({ streakCount = 0, lastActivityDate }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = startOfWeek(today);

  const lastActive = lastActivityDate ? new Date(lastActivityDate) : null;
  if (lastActive) lastActive.setHours(0, 0, 0, 0);

  const streakStart =
    lastActive && streakCount > 0
      ? new Date(lastActive.getTime() - (streakCount - 1) * ONE_DAY_MS)
      : null;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getTime() + i * ONE_DAY_MS);
    const isToday = isSameDay(d, today);
    const isFuture = d > today;
    const isCompleted =
      !isFuture && lastActive && streakStart && d >= streakStart && d <= lastActive;
    return { date: d, isToday, isFuture, isCompleted };
  });

  return (
    <div className="streak-calendar">
      {days.map((d, i) => (
        <div
          key={i}
          className={
            "streak-day" +
            (d.isCompleted ? " completed" : "") +
            (d.isToday ? " today" : "") +
            (d.isFuture ? " future" : "")
          }
          title={d.date.toDateString()}
        >
          <span className="streak-day-label">{DAY_LABELS[i]}</span>
          <span className="streak-day-dot">{d.isCompleted && <Check size={11} />}</span>
        </div>
      ))}
    </div>
  );
}
