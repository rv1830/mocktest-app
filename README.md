# 🔥 testFire — Real-Time UPSC & BPSC Mock Exam Simulator

**testFire** is a high-performance, full-stack mock exam preparation platform that transforms static question papers and solution key PDFs into interactive, timed, real-time mock examinations. Drawing inspiration from modern academic portals like TCS iON, it features a distraction-free exam interface, a fully offline-capable client, and an advanced AI-driven feedback system powered by Llama-3.3-70B on Groq to deliver in-depth conceptual assessments and subject-wise diagnostics.

---

## ✨ Features

- 📑 **Smart PDF Extraction**: Extracts question sets and answer key tables page-by-page from raw PDFs using customized chunking and rate-limiting to guarantee 100% data integrity.
- 🎓 **Distraction-Free UPSC/BPSC Mode**: An authentic, clean, headerless examination interface styled specifically around real civil services online portals.
- ⏱️ **Granular Time Analytics**: Tracks time spent per individual question to isolate speed bottlenecks and pacing errors.
- 🧪 **Interactive Question Palette**: Standard TCS iON status coloring indicators (Answered, Not Answered, Marked for Review, and Not Visited) to mirror real testing environments.
- 🧠 **AI-Powered Diagnostics**: Generates a detailed Strategic Performance Assessment identifying weak topics and outlining corrective actions, alongside complete bilingual (English/Hinglish) explanations for **every** question.
- 🌌 **Frosted Glass UI**: Built with a sleek, premium, light-themed glassmorphism style sheet with subtle pastel depth layers.

---

## 🛠️ Technology Stack

- **Frontend**: React (Vite), Vanilla CSS (Glassmorphism Tokens), Lucide Icons
- **Backend**: Fastify, Node.js, `pdf-parse`
- **AI Engine**: Groq Cloud SDK (`llama-3.3-70b-versatile`)
- **Task Runner**: Concurrently (Runs client and API server together)

---

## 📂 Project Structure

```text
bptest/
├── backend/
│   ├── routes/
│   │   └── api.js       # Fastify upload, parse, scoring & AI endpoints
│   ├── server.js        # Server bindings and middleware configurations
│   ├── data/            # Local JSON database for tests and attempts
│   └── package.json     # Backend server configurations
├── frontend/
│   ├── src/
│   │   ├── components/  # UploadScreen, ExamPortal, ResultDashboard, ReviewQuestions
│   │   ├── App.jsx      # Router & view coordinator
│   │   ├── index.css    # Custom glassmorphic light academic style tokens
│   │   └── main.jsx     # Vite client entry point
│   ├── index.html       # Client layout wrapper
│   └── package.json     # Frontend React packages (Vite 5, React 18)
├── package.json         # Monorepo launch definitions
└── .gitignore           # Multi-layer git exclusion policies
```

---

## 🚀 Getting Started

### 📋 Prerequisites

- **Node.js** (v18.0.0 or higher recommended)
- **Groq API Key**: Set inside `backend/.env` as `GROQ_API_KEY`

### 🔧 Installation

1. Clone or navigate to the project directory:
   ```bash
   cd C:\Users\ravi1\Desktop\bptest
   ```

2. Install all dependencies across both frontend and backend subdirectories:
   ```bash
   npm run install:all
   ```

3. Configure your API key. Create a `.env` file in the `backend/` folder:
   ```env
   GROQ_API_KEY=your_groq_api_key_here
   ```

### 💻 Running the App

To boot both the Fastify API server (on port `5000`) and the Vite React server (on port `5173`/`5174`) concurrently in development mode:

```bash
npm run dev
```

Open `http://localhost:5173` (or the local port outputted in the shell) in your web browser to start using **testFire**.

---

## 📈 Verification & Usage

1. **Upload**: Drop a Question PDF and optional Answer Key PDF, select duration/marking variables, and hit *Generate*.
2. **Take Exam**: Complete questions sequentially, clear responses, or mark them for review while the countdown ticks.
3. **Review**: Submit the test to instantly view your scorecard, subject accuracies, scatter plots mapping timing against accuracy, and the AI Strategic Analysis detailing topic weak-spots.
