# Rover Trading - Academy Web Application

Rover Trading is a modern, responsive trading academy web application. The live site is the static multi-page app (`index.html`, `login.html`, `signup.html`, `dashboard.html`, `admin.html`, `academy.html`) backed by the shared Firebase cloud service (`firebase.js`, bundled from `src/firebase.js`). A React + TypeScript rewrite also lives in `src/` (not yet wired to an HTML entry).

## 🎬 Video Academy (LMS)

A full video learning course built into the student portal, for **paid-up students only**:

- **Video lessons** — `academy.html`: 5 chapters × 5 lessons aligned with the Master Curriculum handbook, including Chapter 5 on Gold (XAUUSD) Single-Market Mastery. The first five lessons—**History of Trading**, **The Start of Modern Trading**, **The Marketplace**, **Analysis of the Marketplace**, and **Placing a Trade**—ship with narrated, captioned 720p videos. Lesson 4 is an approximately 11-minute explainer built from static candlestick charts and diagrams (no animated visuals); Lesson 5 is an approximately 12-minute MetaTrader 5 demo walkthrough with cursor-guided UI steps and no live orders. Lesson 3 is an approximately 12-minute broker, TradingView and MetaTrader walk-through. Videos are at `public/videos/history-of-trading.mp4`, `public/videos/start-of-modern-trading.mp4`, `public/videos/marketplace-apps-walkthrough.mp4`, `public/videos/analysis-of-the-marketplace.mp4`, and `public/videos/placing-a-trade-on-metatrader.mp4`; existing curricula automatically inherit bundled videos only when no instructor video is already configured. Admin uploads lesson videos (MP4/WebM) in **Admin Center → Video Course Manager**; uploaded videos and URLs sync directly to Cloud Firestore (`academy_videos` + `learning_content/academy_curriculum`) for cross-device playback by paid students, with IndexedDB caching. YouTube links and direct video URLs are also supported per lesson.
- **Progress tracking** — a lesson completes when the video is watched (≥85% auto-tracked, or marked manually) **and** the quiz is passed (≥60%). Per-chapter and overall percentages appear in the academy, the student dashboard, and the admin progress overview.
- **Quizzes** — 3 auto-marked questions per lesson with explanations, best-score tracking and unlimited retakes. Fully editable in the admin quiz editor.
- **Practical tasks** — every lesson has a chart-markup/written exercise. Students submit text + screenshot (auto-compressed); the instructor approves or requests revision with feedback in **Admin Center → Tasks & Journal Review**.
- **Demo trading journal** — Dashboard → **Trading Journal**: weekly reports (balance, equity, trades, win rate, drawdown, reflection, proof screenshot), instructor verification, and a charted equity curve of verified weeks.
- **JustMarkets partner linking** — Dashboard → **JustMarkets**: guided 3-step onboarding (register via the academy partner link / partner code → open an MT4/MT5 demo account → submit the account login). The admin sets the partner link/code in **Admin Center → JustMarkets Partners**, cross-checks claims against the JustMarkets Partner Area, and marks students **Linked**. (JustMarkets has no public verification API, so the final check is manual by design.)

**Data layer:** `academy-core.js` (shared by academy/dashboard/admin) mirrors everything to Firestore with a localStorage fallback, following the same pattern as `RoverStore`. Collections: `academy_videos` (with `chunks` subcollection for uploaded files), `academy_progress`, `academy_submissions`, `trading_journal`, `partner_accounts`, plus `learning_content/academy_curriculum` and `learning_content/academy_settings`.

**Setup checklist for the academy owner:**
1. Admin Center → JustMarkets Partners: paste your partner link (Partner Area → Dashboard / Registration Tools) and optional partner code.
2. Admin Center → Video Course Manager: upload a video per lesson (up to 50 MB synced directly to Firestore, or paste YouTube/direct video links).
3. Optionally enable **Firebase Storage** (Blaze plan) and deploy `storage.rules` if uploading files larger than 50 MB with Firebase Auth.
4. Edit lesson notes, quizzes and tasks freely — changes sync live.

## Features

- **Interactive Landing Page**:
  - **Hero Section**: Educational candlestick price action lab with interactive HTML5 canvas simulation.
  - **About Section**: Core educational philosophy (Market understanding, Practice, Discipline).
  - **Structured Curriculum**: Five progressive learning chapters (Foundations, Market Structure & Analysis, Psychology & Risk, Strategy & Live Practice, and Gold XAUUSD Single-Market Mastery).
  - **Book Edition Modal**: Preview "Read the Market like a Rover" book edition by Lethabo Loate.
  - **Course Investment / Pricing**: Standard (R350), Advanced (R250), Premium (R800), and Signals (Coming Soon).
  - **Weekly Timetable**: Scheduled group sessions, Sunday pre-class briefings, and live practice weeks.
  - **Student Reviews**: Real-time average rating calculation, verified reviews display, and interactive submission form.
  - **Enrollment Form**: Instant inquiry submission and confirmation.
  - **FAQ & Terms**: Accordion coverage of course rules, attendance, and risk disclaimers.

- **Authentication & Member Portal**:
  - **Login**: Email and password authentication with demo quick-fill options and password visibility toggle.
  - **Sign Up**: Account registration with dynamic 4-bar password strength meter and automated `RTxxxxx` account number generation.
  - **Student Dashboard**: Live account stats, subscription status (Paid/Pending), member since date, course access controls, and interactive payment verification simulation.

- **Admin Management Portal**:
  - **Member Directory**: Instant search across all accounts, full details view, and live toggles for subscription payment status (`Paid` / `Unpaid`).
  - **Enrollment Inquiries**: Prospect tracking with contact details and selected courses.
  - **Review Moderation**: Direct view of student feedback.
  - **Data Export**: JSON export of all registered members.

## Tech Stack

- **Framework**: React 19, TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Build Tool**: Vite
