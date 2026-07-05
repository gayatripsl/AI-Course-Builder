# CourseCompass — AI Course Builder

Search any course (Python, C, Data Science, etc.), get curated YouTube videos in your
chosen language, and take an AI-generated quiz on the topic. Supports light/dark theme
and a multi-language UI.

## Tech Stack
- **Frontend:** React (Vite), react-i18next, plain CSS with theme variables
- **Backend:** Node.js + Express
- **APIs:** YouTube Data API v3 (videos), Google Gemini API (AI quiz generation)

## Project Structure
```
ai-course-builder/
├── server/     → Express backend (video search + quiz generation)
└── client/     → React frontend
```

---

## 1. Get your free API keys

You need two free keys before running the project:

1. **YouTube Data API v3 key**
   - Go to https://console.cloud.google.com/
   - Create a project → APIs & Services → Library → search "YouTube Data API v3" → Enable
   - Go to Credentials → Create Credentials → API Key → copy it

2. **Gemini API key**
   - Go to https://aistudio.google.com/app/apikey
   - Sign in with a Google account → Create API key → copy it

Both have generous free tiers, enough for a student project/demo.

---

## 2. Run the backend

```bash
cd server
npm install
cp .env.example .env
```

Open `.env` and paste in your keys:
```
YOUTUBE_API_KEY=your_key_here
GEMINI_API_KEY=your_key_here
PORT=5000
CLIENT_URL=http://localhost:5173
```

Start it:
```bash
npm start
```

You should see `Server running on http://localhost:5000`. Visit that URL in a browser —
you should see `{"status":"ok", ...}`.

---

## 3. Run the frontend

Open a **second terminal**:

```bash
cd client
npm install
npm run dev
```

Visit the URL it prints (usually `http://localhost:5173`). You should see the app.
Search for "Python" or "C" and you should get video results; click the quiz button
to get AI-generated questions.

> The frontend already points to `http://localhost:5000` by default. You only need a
> `client/.env` file if you deploy the backend somewhere else (see below).

---

## 4. Deploy for free

### Deploy the backend (Render)
1. Push this project to a GitHub repo.
2. Go to https://render.com → New → Web Service → connect your repo.
3. Set **Root Directory** to `server`.
4. Build command: `npm install` — Start command: `npm start`.
5. Add environment variables in the Render dashboard: `YOUTUBE_API_KEY`, `GEMINI_API_KEY`,
   `CLIENT_URL` (set this to your frontend's deployed URL once you have it, e.g.
   `https://your-app.vercel.app`).
6. Deploy. Copy the resulting backend URL (e.g. `https://coursecompass-api.onrender.com`).

### Deploy the frontend (Vercel)
1. Go to https://vercel.com → New Project → import the same repo.
2. Set **Root Directory** to `client`.
3. Framework preset: Vite (auto-detected).
4. Add an environment variable: `VITE_API_URL` = your Render backend URL from above.
5. Deploy. Vercel gives you a live URL you can put on your resume.

> Note: Render's free tier "sleeps" after inactivity, so the first request after a
> while may take ~30 seconds to wake up. Fine for a demo/portfolio project — just
> mention it if a recruiter tries it cold.

---

## 5. Ideas for extending this (good for "future work" in interviews)
- Save quiz scores per user (needs login + a database like MongoDB)
- "Course completion" tracking / progress bar per topic
- Bookmark/save favorite videos
- More languages (Tamil, French, etc. — just add a new locale JSON + language map entry)
- Difficulty levels for quizzes (beginner/intermediate/advanced)

Tell me which of these you want next and I'll build it in.
