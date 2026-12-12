// ==========================================
// ROVER TRADING - MODULAR FIREBASE CLOUD SERVICE
// Connects to ai-studio-rovertrading-cc1c0431-720c-4558-ba48-42c1ff000818
// ==========================================

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  limit as fsLimit,
  onSnapshot
} from 'firebase/firestore';
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';

const firebaseConfig = {
  projectId: "axiomatic-analog-s3rp2",
  appId: "1:11530780213:web:8d3c3110a819b28f8afb7c",
  apiKey: "AIzaSyBD5wBVGbdQ5xhpedt6IEEFEd0Uw3PLgQk",
  authDomain: "axiomatic-analog-s3rp2.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-rovertrading-cc1c0431-720c-4558-ba48-42c1ff000818",
  storageBucket: "axiomatic-analog-s3rp2.firebasestorage.app",
  messagingSenderId: "11530780213",
  measurementId: "",
  oAuthClientId: "11530780213-n1lk49etk6fmva8siuacbq9khimq0eft.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// EmailJS Public Configuration (injected at build time from environment variables / .env)
const EMAILJS_CONFIG = {
  fromEmail: (typeof __EMAILJS_FROM_EMAIL__ !== 'undefined' && __EMAILJS_FROM_EMAIL__) ? __EMAILJS_FROM_EMAIL__ : 'rovertrading1@gmail.com',
  publicKey: (typeof __EMAILJS_PUBLIC_KEY__ !== 'undefined' && __EMAILJS_PUBLIC_KEY__) ? __EMAILJS_PUBLIC_KEY__ : 'flReCHIiVwRVviwoW',
  serviceId: (typeof __EMAILJS_SERVICE_ID__ !== 'undefined' && __EMAILJS_SERVICE_ID__) ? __EMAILJS_SERVICE_ID__ : 'service_qi483o9',
  welcomeTemplateId: (typeof __EMAILJS_WELCOME_TEMPLATE_ID__ !== 'undefined' && __EMAILJS_WELCOME_TEMPLATE_ID__) ? __EMAILJS_WELCOME_TEMPLATE_ID__ : 'template_ci0jma9',
  adminTemplateId: (typeof __EMAILJS_ADMIN_TEMPLATE_ID__ !== 'undefined' && __EMAILJS_ADMIN_TEMPLATE_ID__) ? __EMAILJS_ADMIN_TEMPLATE_ID__ : 'template_952feq7'
};

const LOGIN_PORTAL_URL = 'https://rovertrading1-star.github.io/Rover-Trading-Update/login.html';
const ADMIN_PORTAL_URL = 'https://rovertrading1-star.github.io/Rover-Trading-Update/admin.html?tab=members';

// Initialize App & Services with long polling + undefined stripping (prevents WebChannel errors on GitHub Pages / Edge)
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
let firestoreDb;
try {
  firestoreDb = initializeFirestore(app, { experimentalForceLongPolling: true, ignoreUndefinedProperties: true }, firebaseConfig.firestoreDatabaseId);
} catch (e) {
  firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
const authInstance = getAuth(app);

// Quota circuit breaker: stops write-unit storms and SDK retry loops once free-tier quota is hit
const QUOTA_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;
const RoverQuota = {
  blockedUntil: 0,
  lastMessage: '',
  isQuotaError(err) {
    if (!err) return false;
    const code = String(err.code || '').toLowerCase();
    const status = Number(err.status || 0);
    const msg = String(err.message || err);
    return code === 'resource-exhausted' ||
      status === 429 ||
      /resource-exhausted|quota\s*(limit\s*)?exceeded|RESOURCE_EXHAUSTED/i.test(msg);
  },
  isNonRetryable(err) {
    if (!err) return false;
    if (this.isQuotaError(err)) return true;
    const code = String(err.code || '').toLowerCase();
    const status = Number(err.status || 0);
    return code === 'permission-denied' ||
      code === 'invalid-argument' ||
      status === 400 ||
      status === 403 ||
      status === 429;
  },
  isBlocked() {
    return Date.now() < this.blockedUntil;
  },
  trip(err) {
    const wasBlocked = this.isBlocked();
    this.blockedUntil = Date.now() + 30000;
    if (!wasBlocked) {
      this.lastMessage = 'Firestore daily write quota exceeded. Changes remain saved locally; cloud writes pause briefly until quota resets (midnight Pacific) or billing is upgraded.';
      console.warn('Firestore quota exceeded — pausing cloud writes briefly. Upgrade:', QUOTA_UPGRADE_URL, err && (err.message || err));
      try {
        window.dispatchEvent(new CustomEvent('roverQuotaExceeded', { detail: { message: this.lastMessage, upgradeUrl: QUOTA_UPGRADE_URL } }));
      } catch (e) {}
    }
  },
  makeError() {
    const err = new Error(this.lastMessage || 'Firestore daily write quota exceeded. Changes saved locally.');
    err.code = 'resource-exhausted';
    return err;
  }
};
window.RoverQuota = RoverQuota;

// Firebase Storage (Video Academy uploads). If the bucket is not provisioned
// yet, uploads fall back to device-local IndexedDB storage in academy-core.js.
let storageInstance = null;
try {
  storageInstance = getStorage(app);
} catch (e) {
  console.warn('Firebase Storage unavailable:', e);
}
window.RoverStorage = {
  available: () => !!storageInstance,
  uploadVideo: (file, path, onProgress) => new Promise((resolve, reject) => {
    if (!storageInstance) return reject(new Error('storage-unavailable'));
    try {
      const r = storageRef(storageInstance, path);
      const task = uploadBytesResumable(r, file, { contentType: file.type || 'video/mp4' });
      let started = false;
      const stallTimer = setTimeout(() => {
        if (!started) {
          try { task.cancel(); } catch (e) {}
          reject(new Error('storage-timeout'));
        }
      }, 4500);
      task.on('state_changed',
        (snap) => {
          if (snap.bytesTransferred > 0) {
            started = true;
            clearTimeout(stallTimer);
          }
          if (onProgress && snap.totalBytes) onProgress(snap.bytesTransferred / snap.totalBytes);
        },
        (err) => { clearTimeout(stallTimer); reject(err); },
        async () => {
          clearTimeout(stallTimer);
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve({ url, path });
          } catch (e) { reject(e); }
        }
      );
    } catch (e) { reject(e); }
  }),
  remove: async (path) => {
    if (!storageInstance || !path) return;
    await deleteObject(storageRef(storageInstance, path));
  }
};

// Official Business Bank Details (Updated to ABSA per user configuration)
export const BANK_DETAILS = {
  bankName: "ABSA",
  accountHolder: "Rover Trading Academy (Pty) Ltd",
  accountName: "Rover Trading Academy (Pty) Ltd",
  accountNumber: "4117 7631 69",
  accountType: "Cheque Account",
  branchCode: "632005",
  paySharpId: "0683708749@ABSA",
  swiftCode: "ABSAZAJJ",
  instructions: "Use your Student Account Number (e.g. RT10001) as your beneficiary reference so admins can immediately reconcile and verify your payment."
};

// Seed Accounts for initial setup (Preserving all accounts)
const SEED_USERS = [
  {
    id: "usr_admin_1",
    accountNumber: "RT99999",
    firstName: "Admin",
    lastName: "Rover",
    email: "admin@rovertrading.com",
    cellNumber: "+27 82 000 0000",
    password: "password123",
    paymentStatus: "paid",
    role: "admin",
    createdAt: new Date("2025-01-01T08:00:00Z").toISOString()
  },
  {
    id: "usr_student_1",
    accountNumber: "RT10001",
    firstName: "Tshiamo",
    lastName: "Lesego",
    email: "tshiamo@rovertrading.com",
    cellNumber: "+27 81 234 5678",
    password: "password123",
    paymentStatus: "paid",
    enrolledCourse: "Full Program (R800)",
    role: "student",
    createdAt: new Date("2025-02-10T14:30:00Z").toISOString()
  },
  {
    id: "usr_student_2",
    accountNumber: "RT10002",
    firstName: "Naledi",
    lastName: "Khumalo",
    email: "naledi@example.com",
    cellNumber: "+27 72 345 6789",
    password: "password123",
    paymentStatus: "unpaid",
    enrolledCourse: "Standard Course (R350)",
    role: "student",
    createdAt: new Date("2025-02-18T10:15:00Z").toISOString()
  },
  {
    id: "usr_student_3",
    accountNumber: "RT10003",
    firstName: "Sipho",
    lastName: "Dlamini",
    email: "sipho@example.com",
    cellNumber: "+27 83 456 7890",
    password: "password123",
    paymentStatus: "paid",
    enrolledCourse: "Full Program (R800)",
    role: "student",
    createdAt: new Date("2025-02-25T16:45:00Z").toISOString()
  }
];

// Seed Applications & Proof of Payments
const SEED_APPLICATIONS = [
  {
    id: "app_1001",
    userId: "usr_student_1",
    accountNumber: "RT10001",
    studentName: "Tshiamo Lesego",
    studentEmail: "tshiamo@rovertrading.com",
    studentPhone: "+27 81 234 5678",
    course: "Full Program (R800)",
    coursePrice: 800,
    status: "accepted", // 'pending_payment' | 'under_review' | 'accepted' | 'declined'
    popReference: "RT10001-ABSA-TXN992",
    popDate: "2025-02-11T09:30:00Z",
    submittedAt: "2025-02-10T15:00:00Z",
    reviewedAt: "2025-02-11T12:00:00Z",
    reviewerNotes: "Payment confirmed. Enrolled in Full Program with Zoom and learning doc access."
  },
  {
    id: "app_1002",
    userId: "usr_student_2",
    accountNumber: "RT10002",
    studentName: "Naledi Khumalo",
    studentEmail: "naledi@example.com",
    studentPhone: "+27 72 345 6789",
    course: "Standard Course (R350)",
    coursePrice: 350,
    status: "under_review",
    popReference: "RT10002-EFT-PAY",
    popDate: "2025-02-19T08:45:00Z",
    submittedAt: "2025-02-18T10:30:00Z",
    reviewedAt: null,
    reviewerNotes: "Awaiting bank statement reconciliation."
  }
];

// Seed Zoom Meetings
const SEED_ZOOM_MEETINGS = [
  {
    id: "zoom_1",
    topic: "Live Forex & Index Price Action Masterclass",
    scheduleDate: "Every Tuesday & Thursday",
    scheduleTime: "18:00 - 19:30 SAST",
    zoomUrl: "https://zoom.us/j/84920491823?pwd=rovertradinglive",
    meetingId: "849 2049 1823",
    passcode: "ROVER2025",
    status: "active",
    isPrimary: true,
    instructor: "Lethabo Loate",
    instructions: "Join 5 minutes prior with TradingView open. Review daily candlestick closures.",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z"
  },
  {
    id: "zoom_2",
    topic: "Weekly Market Breakdown & Strategy Review",
    scheduleDate: "Sunday Evening Market Prep",
    scheduleTime: "19:00 - 20:30 SAST",
    zoomUrl: "https://zoom.us/j/91823481029?pwd=sundaybreakdown",
    meetingId: "918 2348 1029",
    passcode: "MARKETPREP",
    status: "active",
    isPrimary: false,
    instructor: "Lethabo Loate",
    instructions: "Weekly economic calendar analysis and multi-timeframe liquidity marking.",
    createdAt: "2025-01-02T00:00:00.000Z",
    updatedAt: "2025-01-02T00:00:00.000Z"
  }
];

// Seed Learning Document (Exclusive In-App Curriculum with PDF support)
const DEFAULT_LEARNING_DOCUMENT = {
  id: "master_curriculum",
  title: "Rover Trading Master Curriculum & Execution Blueprint",
  subtitle: "Official Student Handbook & Systematic Trading Framework by Lethabo Loate",
  docType: "rich_text", // "rich_text" | "pdf"
  pdfDataUrl: null,
  pdfFileName: null,
  pdfFileSize: null,
  lastUpdated: new Date().toISOString(),
  updatedBy: "Admin Lethabo Loate",
  chapters: [
    {
      number: 1,
      title: "Foundations of Technical Market Structure & Candlestick Anatomy",
      summary: "Understand the core architecture of price movements, liquidity delivery, and candlestick wicks.",
      content: `
<h3>1.1 Understanding Candlestick Anatomy</h3>
<p>Every candlestick represents a struggle between buyers (bids) and sellers (asks) within a specific timeframe. A candle consists of the real body, upper wick (high), and lower wick (low).</p>
<ul>
  <li><strong>The Body:</strong> Shows the opening and closing prices. A green/bullish candle indicates close &gt; open; a red/bearish candle indicates close &lt; open.</li>
  <li><strong>The Wicks (Shadows):</strong> Represent rejection of price. Long upper wicks indicate aggressive selling at resistance. Long lower wicks indicate buyer absorption at support.</li>
  <li><strong>Institutional Footprints:</strong> Large body displacement candles indicate significant market participant volume moving price towards liquidity pools.</li>
</ul>

<h3>1.2 Market Structure Identification</h3>
<p>Price moves in identifiable cycles: Expansion, Retracement, Consolidation, and Reversal.</p>
<ul>
  <li><strong>Bullish Structure:</strong> Consecutive Higher Highs (HH) and Higher Lows (HL). A trend remains intact until the most recent Higher Low is decisively broken with a body close.</li>
  <li><strong>Bearish Structure:</strong> Consecutive Lower Lows (LL) and Lower Highs (LH).</li>
  <li><strong>Break of Structure (BOS):</strong> When price breaks beyond the prior structural high or low in direction of the trend.</li>
  <li><strong>Change of Character (CHoCH):</strong> The first structural indication that the prevailing trend is losing momentum and potentially reversing.</li>
</ul>
      `
    },
    {
      number: 2,
      title: "Supply, Demand & Institutional Liquidity Identification",
      summary: "Master order blocks, fair value gaps, liquidity pools, and stop-loss clustering.",
      content: `
<h3>2.1 Liquidity Pools & Stop Clusters</h3>
<p>Retail traders are taught to place stop orders just above double tops or below double bottoms. Institutional algorithms target these exact clusters for order fulfillment before moving in the intended direction.</p>
<ul>
  <li><strong>Buy-Side Liquidity (BSL):</strong> Located above obvious equal highs and resistance zones. When BSL is swept, smart money sells into buyers' market orders.</li>
  <li><strong>Sell-Side Liquidity (SSL):</strong> Located beneath equal lows and support zones. When SSL is swept, institutions accumulate positions from panicked sellers.</li>
</ul>

<h3>2.2 Order Blocks & Fair Value Gaps (FVG)</h3>
<p>An Order Block is the last opposite-color candle before an aggressive displacement that breaks market structure.</p>
<ul>
  <li><strong>Bullish Order Block:</strong> The last down-close candle before a rapid upward expansion that creates an imbalance.</li>
  <li><strong>Bearish Order Block:</strong> The last up-close candle prior to an impulsive drop.</li>
  <li><strong>Imbalance / Fair Value Gap:</strong> A 3-candle sequence where candle 1 wick and candle 3 wick do not overlap, leaving an inefficiency that price frequently returns to rebalance.</li>
</ul>
      `
    },
    {
      number: 3,
      title: "Risk Management & Mathematical Capital Preservation",
      summary: "Strict statistical guidelines on position sizing, risk-to-reward ratios, and drawdown control.",
      content: `
<h3>3.1 The 1% Golden Rule of Trading</h3>
<p>No single trade should risk more than 1% to 2% of total trading account equity. Professional trading is an endurance marathon, not a sprint.</p>
<div style="background:rgba(163,230,53,0.08);border:1px solid #27342e;border-left:4px solid #a3e635;padding:12px;border-radius:8px;margin:12px 0;">
  <strong>Position Size Formula:</strong><br>
  <em>Position Size (Lots) = (Account Equity × Risk %) ÷ (Stop Loss in Pips × Pip Value)</em>
</div>

<h3>3.2 Asymmetrical Risk-to-Reward (R:R)</h3>
<ul>
  <li>Never accept a setup with an anticipated Risk-to-Reward ratio of less than <strong>1:2.5</strong>.</li>
  <li>With a 1:3 R:R, a trader winning only 35% of their positions remains profitable over a 100-trade sample size.</li>
  <li><strong>Daily Loss Limit:</strong> Stop trading immediately for the day if 2 consecutive full stop-outs occur or if daily equity drops by 3%. Step away to protect emotional capital.</li>
</ul>
      `
    },
    {
      number: 4,
      title: "The Rover High-Probability Trading Plan & Market Psychology",
      summary: "Daily routines, execution checklist, journal habits, and mental discipline for consistent execution.",
      content: `
<h3>4.1 The 5-Step Pre-Execution Checklist</h3>
<ol>
  <li><strong>Higher Timeframe Bias:</strong> Are Daily and 4H charts bullish or bearish? Trade strictly with higher timeframe momentum.</li>
  <li><strong>Liquidity Sweep:</strong> Has price swept an external liquidity pool or rebalanced a key higher timeframe Fair Value Gap?</li>
  <li><strong>Lower Timeframe Confirmation:</strong> Look for a 15M or 5M Change of Character (CHoCH) confirming structural shift.</li>
  <li><strong>Execution Zone:</strong> Enter at the refined Order Block or optimal trade entry (61.8% - 78.6% Fibonacci retracement).</li>
  <li><strong>Invalidation & Targets:</strong> Place Stop Loss strictly beyond the structural invalidation point and Target at the next opposing liquidity pool.</li>
</ol>

<h3>4.2 The Psychology of Consistency</h3>
<ul>
  <li><strong>Accept the Uncertainty:</strong> Every individual trade outcome is random; the edge plays out over hundreds of disciplined executions.</li>
  <li><strong>Eliminate FOMO:</strong> The market will be open tomorrow. Missing a trade costs nothing; chasing a trade costs capital.</li>
  <li><strong>Trading Journal:</strong> Log every entry reason, emotion, screenshot, and exit outcome. Review weekly on Saturdays.</li>
</ul>
      `
    },
    {
      number: 5,
      title: "Gold (XAUUSD) Mastery — Single-Market Blueprint",
      summary: "Dedicated focus on Gold (XAUUSD): market structure, strengths, risks, why people love it, why people fear it, and how anyone can master it.",
      content: `
<h3>5.1 Gold (XAUUSD) Market Structure &amp; Behaviour</h3>
<p>Gold is a unique commodity-currency instrument priced per troy ounce in US Dollars. Rather than jumping across dozens of pairs, mastering Gold starts with understanding how it moves every day:</p>
<ul>
  <li><strong>Session Rhythm:</strong> Asia often builds a consolidation range; the <strong>London Open</strong> raids one side of that range for liquidity; and the <strong>New York Open</strong> delivers the primary directional expansion alongside US data.</li>
  <li><strong>Psychological Handles:</strong> Round levels ending in <strong>.00, .25, .50, and .75</strong> (such as 2650 or 2700) attract heavy institutional orders and retail stop clusters.</li>
  <li><strong>Macro Sensitivity:</strong> Gold reacts closely to the US Dollar Index (DXY), real Treasury yields, inflation releases (CPI/PCE), NFP, and safe-haven capital flows.</li>
</ul>

<h3>5.2 Strengths &amp; Why People Love Gold</h3>
<ul>
  <li><strong>Deep Liquidity &amp; Crisp Reactions:</strong> XAUUSD respects higher-timeframe Order Blocks, Fair Value Gaps, and liquidity sweeps cleanly once direction aligns.</li>
  <li><strong>Generous Daily Range:</strong> Gold routinely travels $20 to $50+ per day, allowing disciplined traders to capture 1:2.5 to 1:3+ R:R moves within a single session.</li>
  <li><strong>Single-Market Focus:</strong> Specializing on Gold eliminates chart-hopping and accelerates pattern recognition.</li>
</ul>

<h3>5.3 Risks &amp; Why People Fear Gold</h3>
<ul>
  <li><strong>Aggressive Volatility &amp; Stop-Hunts:</strong> High-impact US news and session opens can produce sudden $15–$35 liquidity spikes in minutes.</li>
  <li><strong>Lot-Size Mismatch Trap:</strong> Copying standard Forex lot sizes onto Gold over-leverages accounts rapidly when wider structural stops are needed.</li>
  <li><strong>Spread Expansion &amp; Tilt:</strong> Spreads widen during news spikes, and chasing rapid candles leads to panic exits and revenge trading.</li>
</ul>

<h3>5.4 How Anyone Can Master Gold (XAUUSD)</h3>
<ol>
  <li><strong>Commit to One Session:</strong> Trade only a fixed 2–3 hour window (London Open or New York Open).</li>
  <li><strong>Calibrate Lot Size Mathematically:</strong> Measure your stop in dollars ($ movement) and never exceed <strong>0.5%–1% risk</strong> per position.</li>
  <li><strong>Follow the 5-Step Checklist:</strong> Daily/4H bias + DXY alignment → liquidity sweep → 15M/5M CHoCH → unmitigated OB/FVG → structural SL and opposing liquidity TP.</li>
  <li><strong>Build a 50-Trade Gold Playbook:</strong> Log every setup in your weekly Trading Journal, honour the 2-stop daily circuit breaker, and refine through consistent review.</li>
</ol>
      `
    }
  ]
};

// Seed Student Progress Reports
const SEED_PROGRESS = [
  {
    userId: "usr_student_1",
    accountNumber: "RT10001",
    studentName: "Tshiamo Lesego",
    overallProgress: 75,
    chaptersCompleted: [1, 2, 3],
    totalChapters: 5,
    currentChapter: 4,
    attendanceCount: 8,
    tradingPlanSubmitted: true,
    instructorEvaluation: "Exceptional discipline on risk management. Ready for Chapter 4 live execution and Chapter 5 Gold mastery.",
    lastUpdated: new Date().toISOString()
  },
  {
    userId: "usr_student_2",
    accountNumber: "RT10002",
    studentName: "Naledi Khumalo",
    overallProgress: 25,
    chaptersCompleted: [1],
    totalChapters: 5,
    currentChapter: 2,
    attendanceCount: 2,
    tradingPlanSubmitted: false,
    instructorEvaluation: "Good grasp on candlestick wicks and market timing. Focus on Chapter 2 key zones.",
    lastUpdated: new Date().toISOString()
  },
  {
    userId: "usr_student_3",
    accountNumber: "RT10003",
    studentName: "Sipho Dlamini",
    overallProgress: 50,
    chaptersCompleted: [1, 2],
    totalChapters: 5,
    currentChapter: 3,
    attendanceCount: 6,
    tradingPlanSubmitted: true,
    instructorEvaluation: "Steady progress on supply/demand. Review the position sizing formula.",
    lastUpdated: new Date().toISOString()
  }
];

const SEED_REVIEWS = [
  {
    id: "rev_1",
    name: "Tshiamo L.",
    course: "Premium Course",
    rating: 5,
    text: "This course completely changed my understanding of the markets. The structure is brilliant and Lethabo explains everything so clearly.",
    date: new Date("2025-02-15").toISOString(),
    hidden: false,
    status: "visible"
  },
  {
    id: "rev_2",
    name: "Naledi K.",
    course: "Standard Course",
    rating: 5,
    text: "The live practice sessions were a game-changer. I finally understand how to read candlestick patterns and develop my own strategy.",
    date: new Date("2025-02-18").toISOString(),
    hidden: false,
    status: "visible"
  },
  {
    id: "rev_3",
    name: "Sipho D.",
    course: "Advanced Course",
    rating: 4,
    text: "Very well structured course. The psychology chapter was eye-opening. Would recommend to anyone starting out in trading.",
    date: new Date("2025-02-20").toISOString(),
    hidden: false,
    status: "visible"
  },
  {
    id: "rev_4",
    name: "Lerato P.",
    course: "Premium Course",
    rating: 5,
    text: "Best investment I've ever made. The discipline and patience framework has helped me beyond just trading.",
    date: new Date("2025-02-22").toISOString(),
    hidden: false,
    status: "visible"
  },
  {
    id: "rev_5",
    name: "Kabelo R.",
    course: "Standard Course",
    rating: 5,
    text: "I came in knowing nothing about trading. Now I have a clear trading plan and understand how to manage risk properly.",
    date: new Date("2025-02-24").toISOString(),
    hidden: false,
    status: "visible"
  },
  {
    id: "rev_6",
    name: "Amahle V.",
    course: "Premium Course",
    rating: 4,
    text: "Great course content. The schedule was flexible and the Zoom sessions were interactive. Highly recommend Rover Trading!",
    date: new Date("2025-02-26").toISOString(),
    hidden: false,
    status: "visible"
  }
];

// Initialize local fallback cache
if (!localStorage.getItem('roverUsers')) {
  localStorage.setItem('roverUsers', JSON.stringify(SEED_USERS));
}
if (!localStorage.getItem('roverReviews')) {
  localStorage.setItem('roverReviews', JSON.stringify(SEED_REVIEWS));
}
if (!localStorage.getItem('roverApplications')) {
  localStorage.setItem('roverApplications', JSON.stringify(SEED_APPLICATIONS));
}
if (!localStorage.getItem('roverZoomMeetings')) {
  localStorage.setItem('roverZoomMeetings', JSON.stringify(SEED_ZOOM_MEETINGS));
}
if (!localStorage.getItem('roverLearningDoc')) {
  localStorage.setItem('roverLearningDoc', JSON.stringify(DEFAULT_LEARNING_DOCUMENT));
}
if (!localStorage.getItem('roverProgressReports')) {
  localStorage.setItem('roverProgressReports', JSON.stringify(SEED_PROGRESS));
}

// Global UI Toast Function
export function toast(type, title, msg, dur = 4000) {
  let c = document.getElementById('toastC');
  if (!c) {
    c = document.createElement('div');
    c.id = 'toastC';
    c.style.cssText = 'position:fixed;top:80px;right:20px;z-index:99999;display:flex;flex-direction:column;gap:10px;pointer-events:none;max-width:380px;width:100%';
    document.body.appendChild(c);
  }
  const icons = { success: '#a3e635', error: '#ff7777', warning: '#f59e0b', info: '#a3e635' };
  const borderCol = icons[type] || '#a3e635';
  const t = document.createElement('div');
  t.style.cssText = `pointer-events:auto;background:#101917;border:1px solid #27342e;border-left:4px solid ${borderCol};border-radius:12px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,0.7);display:flex;align-items:flex-start;gap:12px;font-family:'DM Sans',sans-serif;color:#fff;animation:fadeIn 0.2s ease`;
  t.innerHTML = `
    <div style="flex:1">
      <div style="font-size:13px;font-weight:700;margin-bottom:2px;color:#fff">${title}</div>
      <div style="font-size:12px;color:#94a69a;line-height:1.4">${msg}</div>
    </div>
    <button style="background:none;border:none;color:#94a69a;cursor:pointer;font-size:14px;padding:2px" onclick="this.parentElement.remove()">✕</button>
  `;
  c.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transition = 'opacity 0.3s';
    setTimeout(() => t.remove(), 300);
  }, dur);
}
window.toast = toast;

// Universal RoverStore with Cross-Device Cloud Sync
export const RoverStore = {
  getBankDetails: function() {
    return BANK_DETAILS;
  },

  // -----------------------------------------------------------
  // USERS & AUTHENTICATION
  // -----------------------------------------------------------
  getUsers: function() {
    try {
      return JSON.parse(localStorage.getItem('roverUsers')) || SEED_USERS;
    } catch {
      return SEED_USERS;
    }
  },

  saveUsers: function(users) {
    try {
      localStorage.setItem('roverUsers', JSON.stringify(users));
      try {
        window.dispatchEvent(new CustomEvent('roverUsersUpdated', { detail: users }));
      } catch (e) {}
    } catch (e) {
      console.warn("Storage save users note:", e);
    }
  },

  getCurrentUser: function() {
    try {
      const u = JSON.parse(localStorage.getItem('roverCurrentUser'));
      if (!u) return null;
      const all = this.getUsers();
      const live = all.find(x => x.id === u.id || (x.email && x.email.toLowerCase() === (u.email || '').toLowerCase()));
      return live || u;
    } catch {
      return null;
    }
  },

  setCurrentUser: function(u) {
    if (u) {
      try {
        localStorage.setItem('roverCurrentUser', JSON.stringify(u));
      } catch (e) {}
    } else {
      localStorage.removeItem('roverCurrentUser');
    }
  },

  getNextAccountNumber: function() {
    const users = this.getUsers();
    let maxNum = 10000;
    users.forEach(u => {
      const match = u.accountNumber && u.accountNumber.match(/^RT(\d+)$/);
      if (match) {
        const n = parseInt(match[1]);
        if (n > maxNum && n < 90000) maxNum = n;
      }
    });
    return 'RT' + String(maxNum + 1).padStart(5, '0');
  },

  getDeletedUserIds: function() {
    try {
      const ids = JSON.parse(localStorage.getItem('roverDeletedUserIds'));
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  },

  markUserDeleted: function(userId) {
    if (!userId) return;
    try {
      const ids = this.getDeletedUserIds();
      if (!ids.includes(userId)) {
        ids.push(userId);
        localStorage.setItem('roverDeletedUserIds', JSON.stringify(ids.slice(-200)));
      }
    } catch {}
  },

  mergeUsersPreservingSeeds: function(cloudUsers) {
    const deletedSet = new Set(this.getDeletedUserIds());
    const localUsers = this.getUsers();
    const byId = new Map();
    const emailToId = new Map();

    const putUser = (u, preferExisting = false) => {
      if (!u || !u.id || deletedSet.has(u.id)) return;
      const em = u.email ? String(u.email).trim().toLowerCase() : '';
      const existingByEmailId = em ? emailToId.get(em) : null;
      if (existingByEmailId && existingByEmailId !== u.id) {
        if (preferExisting) return;
        byId.delete(existingByEmailId);
      }
      const prev = byId.get(u.id);
      const merged = prev ? (preferExisting ? { ...u, ...prev } : { ...prev, ...u }) : { ...u };
      byId.set(u.id, merged);
      if (em) emailToId.set(em, u.id);
    };

    // 1. Always preserve built-in SEED_USERS (unless explicitly deleted) so Demo & seed logins always work
    SEED_USERS.forEach(u => putUser(u, false));

    // 2. Preserve local accounts that have not yet finished syncing to Firestore
    localUsers.forEach(u => {
      if (u && u._pendingCloudSync) {
        putUser(u, false);
      }
    });

    // 3. Overlay authoritative cloud users from Firestore
    (cloudUsers || []).forEach(u => {
      if (u && u.id) {
        putUser({ ...u, _pendingCloudSync: false }, false);
      }
    });

    const merged = Array.from(byId.values());
    this.saveUsers(merged);

    // Keep active roverCurrentUser updated if it appears in the merged list
    try {
      const cur = JSON.parse(localStorage.getItem('roverCurrentUser'));
      if (cur) {
        const curEm = cur.email ? String(cur.email).trim().toLowerCase() : '';
        const fresh = merged.find(u => u.id === cur.id || (curEm && u.email && String(u.email).trim().toLowerCase() === curEm));
        if (fresh) {
          this.setCurrentUser({ ...cur, ...fresh });
        }
      }
    } catch {}

    return merged;
  },

  _lastUsersSyncOk: false,

  syncUsersFromFirestore: async function() {
    let cloudUsers = null;
    this._lastUsersSyncOk = false;
    try {
      const snap = await withTimeout(
        getDocs(query(collection(firestoreDb, 'users'), fsLimit(200))),
        1500
      );
      if (snap && snap.metadata && snap.metadata.fromCache) {
        throw new Error('firestore-offline-cache');
      }
      if (snap && snap.docs) {
        cloudUsers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      }
    } catch (e) {
      if (!RoverQuota.isNonRetryable(e)) {
        try {
          const restSnap = await withTimeout(restGetCollection(['users'], 200), 4000);
          if (restSnap && restSnap.docs) {
            cloudUsers = restSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          }
        } catch (err) {}
      }
    }
    if (Array.isArray(cloudUsers)) {
      this._lastUsersSyncOk = true;
      return this.mergeUsersPreservingSeeds(cloudUsers);
    }
    return this.getUsers();
  },

  lookupUserInCloud: async function(identifier) {
    const raw = String(identifier || '').trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    const isAccNum = /^rt\d+$/i.test(raw);
    const upperAcc = raw.toUpperCase();

    const matchLocalList = (list) => (list || []).find(u =>
      u && ((u.email && String(u.email).trim().toLowerCase() === lower) ||
            (isAccNum && u.accountNumber && String(u.accountNumber).trim().toUpperCase() === upperAcc))
    ) || null;

    if (typeof window !== 'undefined' && window.db && window.db.collection) {
      try {
        const snap = isAccNum
          ? await window.db.collection('users').where('accountNumber', '==', upperAcc).limit(1).get()
          : await window.db.collection('users').where('email', '==', lower).limit(1).get();
        if (snap && !snap.empty) {
          return { id: snap.docs[0].id, ...snap.docs[0].data() };
        }
      } catch (e) {}
    }

    try {
      const synced = await this.syncUsersFromFirestore();
      const hit = matchLocalList(synced);
      if (hit) return hit;
    } catch (e) {}

    return matchLocalList(this.getUsers());
  },

  syncUserToFirestore: async function(u) {
    if (!u || !u.id) return { ok: false, error: 'missing-user' };
    if (RoverQuota.isBlocked()) return { ok: false, error: 'quota-exceeded' };
    const payload = {
      accountNumber: String(u.accountNumber || 'RT10001').slice(0, 16),
      firstName: String(u.firstName || 'Student').trim().slice(0, 60) || 'Student',
      lastName: String(u.lastName || '').trim().slice(0, 60) || 'Member',
      email: String(u.email || '').toLowerCase().trim().slice(0, 120),
      cellNumber: String(u.cellNumber || '').trim().slice(0, 30),
      password: String(u.password || 'password123').slice(0, 128),
      paymentStatus: u.paymentStatus || 'unpaid',
      enrolledCourse: u.enrolledCourse || 'Not Enrolled',
      role: u.role || 'student',
      createdAt: u.createdAt || new Date().toISOString(),
      updatedAt: u.updatedAt || new Date().toISOString()
    };
    if (u.termsAccepted !== undefined) payload.termsAccepted = !!u.termsAccepted;
    if (u.termsVersion) payload.termsVersion = String(u.termsVersion).slice(0, 20);
    if (u.termsAcceptedAt) payload.termsAcceptedAt = String(u.termsAcceptedAt).slice(0, 40);

    try {
      await cloudSetDoc(['users', u.id], payload, true);
      try {
        const users = this.getUsers();
        const idx = users.findIndex(x => x.id === u.id);
        if (idx !== -1 && users[idx]._pendingCloudSync) {
          users[idx] = { ...users[idx], _pendingCloudSync: false };
          this.saveUsers(users);
        }
        const cur = this.getCurrentUser();
        if (cur && cur.id === u.id && cur._pendingCloudSync) {
          this.setCurrentUser({ ...cur, _pendingCloudSync: false });
        }
      } catch {}
      console.log("Firestore cloud: User saved successfully:", u.id);
      return { ok: true };
    } catch (e) {
      const msg = (e && (e.message || e)) || 'sync-failed';
      console.warn("Firestore user sync error:", msg);
      return { ok: false, error: msg };
    }
  },

  updateUserProfile: async function(userId, updates) {
    if (!userId) throw new Error('User ID is required.');
    const users = this.getUsers();
    let idx = users.findIndex(u => u.id === userId);
    let existing = idx !== -1 ? users[idx] : this.getCurrentUser();
    if (!existing || existing.id !== userId) {
      throw new Error('Account record not found.');
    }

    const updatedUser = {
      ...existing,
      updatedAt: new Date().toISOString()
    };

    if (updates.firstName !== undefined) {
      const fn = String(updates.firstName).trim();
      if (!fn || fn.length > 60) throw new Error('First name must be between 1 and 60 characters.');
      updatedUser.firstName = fn;
    }
    if (updates.lastName !== undefined) {
      const ln = String(updates.lastName).trim();
      if (!ln || ln.length > 60) throw new Error('Last name must be between 1 and 60 characters.');
      updatedUser.lastName = ln;
    }
    if (updates.cellNumber !== undefined) {
      const cell = String(updates.cellNumber).trim();
      if (cell.length > 30) throw new Error('Cell phone number must be 30 characters or fewer.');
      updatedUser.cellNumber = cell;
    }
    if (updates.password !== undefined && updates.password !== '') {
      const pw = String(updates.password);
      if (pw.length < 8 || pw.length > 128) throw new Error('Password must be between 8 and 128 characters.');
      updatedUser.password = pw;
    }

    if (idx !== -1) {
      users[idx] = updatedUser;
    } else {
      users.unshift(updatedUser);
    }
    this.saveUsers(users);

    const cu = this.getCurrentUser();
    if (cu && cu.id === userId) {
      this.setCurrentUser(updatedUser);
    }

    // Keep student's name updated in local progress reports if present
    try {
      const reports = this.getProgressReports();
      const repIdx = reports.findIndex(r => r.userId === userId);
      if (repIdx !== -1) {
        reports[repIdx] = {
          ...reports[repIdx],
          studentName: `${updatedUser.firstName} ${updatedUser.lastName || ''}`.trim(),
          lastUpdated: new Date().toISOString()
        };
        this.saveProgressReports(reports);
        cloudSetDoc(['progress_reports', userId], {
          studentName: reports[repIdx].studentName,
          lastUpdated: reports[repIdx].lastUpdated
        }, true).catch(() => {});
      }
    } catch (e) {}

    await this.syncUserToFirestore(updatedUser);
    return updatedUser;
  },

  deleteUser: async function(userId) {
    if (!userId) throw new Error('User ID is required.');
    const users = this.getUsers();
    const target = users.find(u => u.id === userId);
    const cu = this.getCurrentUser();

    if (cu && cu.id === userId) {
      throw new Error('You cannot delete the currently signed-in administrator account.');
    }
    if (target && (target.id === 'usr_admin_1' || (target.email && target.email.toLowerCase() === 'loatelethabo@gmail.com'))) {
      throw new Error('The primary academy administrator account is protected and cannot be deleted.');
    }

    // 1. Optimistic local removal of user + remember deletion locally
    this.markUserDeleted(userId);
    const remainingUsers = users.filter(u => u.id !== userId);
    this.saveUsers(remainingUsers);

    // 2. Remove any progress report for this user
    const reports = this.getProgressReports();
    const hasReport = reports.some(r => r.userId === userId);
    if (hasReport) {
      this.saveProgressReports(reports.filter(r => r.userId !== userId));
    }

    // 3. Remove any applications associated with this user
    const apps = this.getApplications();
    const userApps = apps.filter(a => a.userId === userId);
    if (userApps.length > 0) {
      this.saveApplications(apps.filter(a => a.userId !== userId));
    }

    // 4. Single-channel Firestore deletion (SDK with REST fallback on timeout)
    const cloudOps = [
      cloudDeleteDoc(['users', userId]).catch(err => console.warn('Firestore user delete note:', err))
    ];

    if (hasReport) {
      cloudOps.push(cloudDeleteDoc(['progress_reports', userId]).catch(() => {}));
    }

    for (const appItem of userApps) {
      cloudOps.push(cloudDeleteDoc(['applications', appItem.id]).catch(() => {}));
    }

    try {
      await Promise.race([
        Promise.all(cloudOps),
        new Promise(r => setTimeout(r, 2500))
      ]);
      console.log('Firestore cloud: Account deleted', userId);
    } catch (e) {
      console.warn('Firestore account delete warning:', e);
    }

    return true;
  },

  // -----------------------------------------------------------
  // EMAILJS WELCOME & ADMIN NEW-ACCOUNT NOTIFICATIONS
  // -----------------------------------------------------------
  sendEmailViaEmailJS: async function(templateId, templateParams) {
    const publicKey = EMAILJS_CONFIG.publicKey;
    const serviceId = EMAILJS_CONFIG.serviceId;
    if (!publicKey || !serviceId || !templateId) {
      console.warn('EmailJS not configured yet. Set VITE_EMAILJS_PUBLIC_KEY, VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_WELCOME_TEMPLATE_ID, and VITE_EMAILJS_ADMIN_TEMPLATE_ID.');
      return { skipped: true, reason: 'missing_config' };
    }

    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          template_params: templateParams
        })
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.warn('EmailJS delivery note:', res.status, errText);
        return { ok: false, status: res.status, error: errText };
      }
      return { ok: true };
    } catch (err) {
      console.warn('EmailJS request warning:', err);
      return { ok: false, error: err.message };
    }
  },

  getAdminRecipients: async function() {
    const adminMap = new Map();
    adminMap.set('loatelethabo@gmail.com', { email: 'loatelethabo@gmail.com', name: 'Lethabo Loate' });

    const addIfAdmin = (u) => {
      if (!u || u.role !== 'admin' || !u.email) return;
      const em = String(u.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return;
      const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Rover Trading Admin';
      adminMap.set(em, { email: em, name });
    };

    // 1. Collect admins from local cache
    this.getUsers().forEach(addIfAdmin);

    // 2. Collect all admins directly from Firestore Cloud (using :runQuery fallback if needed)
    try {
      const snap = await withTimeout(
        window.db.collection('users').where('role', '==', 'admin').limit(25).get(),
        3500
      );
      if (snap && !snap.empty) {
        snap.docs.forEach(d => addIfAdmin(d.data()));
      }
    } catch (e) {}

    return Array.from(adminMap.values());
  },

  sendWelcomeEmail: async function(newUser) {
    if (!newUser || !newUser.email) return { skipped: true };
    const firstName = newUser.firstName || 'Student';
    const lastName = newUser.lastName || '';
    const fullName = `${firstName} ${lastName}`.trim();
    const accNum = newUser.accountNumber || 'RT10001';
    const userEmail = String(newUser.email).trim().toLowerCase();

    const subject = `Welcome to Rover Trading Academy! (Account ${accNum})`;
    const message = [
      `Hi ${firstName},`,
      ``,
      `Welcome to Rover Trading Academy! Your student portal account has been created successfully.`,
      ``,
      `Your Account Details:`,
      `- Student Account Number: ${accNum}`,
      `- Registered Email: ${userEmail}`,
      ``,
      `Next Steps to Get Started:`,
      `1. Sign in to your Student Portal here: ${LOGIN_PORTAL_URL}`,
      `2. Choose your course package (Standard Course — R350 or Full Program — R800)`,
      `3. Submit your Proof of Payment using your account number ${accNum} as the reference to unlock the Learners Portal and live Zoom sessions.`,
      ``,
      `If you have any questions, reply to this email or reach us on WhatsApp at +27 68 370 8749.`,
      ``,
      `Best regards,`,
      `Rover Trading Academy`
    ].join('\n');

    return this.sendEmailViaEmailJS(EMAILJS_CONFIG.welcomeTemplateId, {
      to_email: userEmail,
      to_name: fullName,
      from_email: EMAILJS_CONFIG.fromEmail,
      from_name: 'Rover Trading Academy',
      reply_to: EMAILJS_CONFIG.fromEmail,
      sender_email: EMAILJS_CONFIG.fromEmail,
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      account_number: accNum,
      email: userEmail,
      cell_number: newUser.cellNumber || 'Not provided',
      login_url: LOGIN_PORTAL_URL,
      academy_name: 'Rover Trading Academy',
      support_whatsapp: '+27 68 370 8749',
      subject,
      message
    });
  },

  sendAdminNewAccountAlerts: async function(newUser) {
    if (!newUser || !newUser.email) return [];
    const admins = await this.getAdminRecipients();
    const firstName = newUser.firstName || 'Student';
    const lastName = newUser.lastName || '';
    const fullName = `${firstName} ${lastName}`.trim();
    const accNum = newUser.accountNumber || 'RT10001';
    const userEmail = String(newUser.email).trim().toLowerCase();
    const cellNumber = newUser.cellNumber || 'Not provided';
    const role = newUser.role || 'student';
    const createdAtDisplay = new Date(newUser.createdAt || Date.now()).toLocaleString();
    const subject = `New Account Created: ${fullName} (${accNum}) — Rover Trading Academy`;

    const requests = admins.map(admin => {
      const message = [
        `Hello ${admin.name},`,
        ``,
        `A new person has just created an account on Rover Trading Academy.`,
        ``,
        `New Member Details:`,
        `- Full Name: ${fullName}`,
        `- Student Account Number: ${accNum}`,
        `- Email Address: ${userEmail}`,
        `- Cell / WhatsApp Number: ${cellNumber}`,
        `- Account Role: ${role}`,
        `- Registered At: ${createdAtDisplay}`,
        ``,
        `View members and manage accounts in the Admin Panel:`,
        `${ADMIN_PORTAL_URL}`,
        ``,
        `— Rover Trading Academy`
      ].join('\n');

      return this.sendEmailViaEmailJS(EMAILJS_CONFIG.adminTemplateId, {
        to_email: admin.email,
        to_name: admin.name,
        from_email: EMAILJS_CONFIG.fromEmail,
        from_name: 'Rover Trading Academy',
        reply_to: EMAILJS_CONFIG.fromEmail,
        sender_email: EMAILJS_CONFIG.fromEmail,
        student_name: fullName,
        first_name: firstName,
        last_name: lastName,
        student_email: userEmail,
        email: userEmail,
        account_number: accNum,
        cell_number: cellNumber,
        role,
        created_at: createdAtDisplay,
        admin_panel_url: ADMIN_PORTAL_URL,
        academy_name: 'Rover Trading Academy',
        subject,
        message
      });
    });

    return Promise.allSettled(requests);
  },

  sendSignupNotifications: async function(newUser) {
    if (!newUser || !newUser.email) return;
    try {
      await Promise.allSettled([
        this.sendWelcomeEmail(newUser),
        this.sendAdminNewAccountAlerts(newUser)
      ]);
    } catch (e) {
      console.warn('Signup email notifications note:', e);
    }
  },

  // -----------------------------------------------------------
  // APPLICATIONS & PROOF OF PAYMENT (Cloud Synced with Non-blocking Guarantees)
  // -----------------------------------------------------------
  getApplications: function() {
    try {
      return JSON.parse(localStorage.getItem('roverApplications')) || SEED_APPLICATIONS;
    } catch {
      return SEED_APPLICATIONS;
    }
  },

  saveApplications: function(apps) {
    try {
      localStorage.setItem('roverApplications', JSON.stringify(apps));
    } catch (e) {
      console.warn("Storage save applications quota notice:", e);
      try {
        // Fallback: save without heavy base64 attachments if quota reached
        const trimmed = apps.map(a => {
          if (a.popAttachment && a.popAttachment.length > 50000) {
            return { ...a, popAttachment: '[stored in firestore cloud]' };
          }
          return a;
        });
        localStorage.setItem('roverApplications', JSON.stringify(trimmed));
      } catch (err) {}
    }
  },

  getApplicationsForUser: function(userId) {
    const all = this.getApplications();
    return all.filter(a => a.userId === userId);
  },

  submitApplication: async function(appData) {
    const apps = this.getApplications();
    const newApp = {
      id: appData.id || 'app_' + Date.now(),
      userId: appData.userId || 'usr_unknown',
      accountNumber: appData.accountNumber || 'RT10001',
      studentName: appData.studentName || 'Student',
      studentEmail: appData.studentEmail || '',
      studentPhone: appData.studentPhone || '',
      course: appData.course || 'Full Program (R800)',
      coursePrice: appData.coursePrice || (appData.course && appData.course.includes('800') ? 800 : 350),
      status: 'pending_payment', // pending_payment -> under_review -> accepted / declined
      popReference: '',
      popDate: null,
      popAttachment: null,
      popAttachmentType: null,
      popAttachmentName: null,
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
      reviewerNotes: '',
      notes: appData.notes || ''
    };

    // Optimistic local state update (0ms instant response)
    apps.unshift(newApp);
    this.saveApplications(apps);

    // Reliable cloud write with quota guard
    try {
      await cloudSetDoc(['applications', newApp.id], newApp, false, 1500);
      console.log("Firestore cloud: Application submitted successfully", newApp.id);
    } catch (e) {
      console.warn("Firestore application submit warning:", e && (e.message || e));
    }
    return newApp;
  },

  submitProofOfPayment: async function(appId, popData) {
    const apps = this.getApplications();
    const idx = apps.findIndex(a => a.id === appId);
    if (idx === -1) return null;

    apps[idx].status = 'under_review';
    apps[idx].popReference = popData.reference || '';
    apps[idx].popDate = popData.date || new Date().toISOString();
    apps[idx].popAmount = popData.amount || apps[idx].coursePrice;
    apps[idx].popAttachment = popData.attachment || null;
    apps[idx].popAttachmentType = popData.attachmentType || (popData.attachment && popData.attachment.startsWith('data:application/pdf') ? 'pdf' : 'image');
    apps[idx].popAttachmentName = popData.attachmentName || 'Receipt';
    apps[idx].submittedAt = apps[idx].submittedAt || new Date().toISOString();

    // Save optimistic state
    this.saveApplications(apps);

    // Update current student user paymentStatus to 'under_review'
    const currentUser = this.getCurrentUser();
    const cloudWrites = [
      cloudSetDoc(['applications', appId], apps[idx], true, 2500)
    ];
    if (currentUser && currentUser.id === apps[idx].userId) {
      currentUser.paymentStatus = 'under_review';
      currentUser.enrolledCourse = apps[idx].course;
      this.setCurrentUser(currentUser);
      try {
        const users = this.getUsers();
        const uIdx = users.findIndex(u => u.id === currentUser.id);
        if (uIdx !== -1) {
          users[uIdx] = { ...users[uIdx], paymentStatus: 'under_review', enrolledCourse: apps[idx].course };
          this.saveUsers(users);
        }
      } catch {}
      cloudWrites.push(this.syncUserToFirestore(currentUser));
    }

    // Reliable cloud write with quota guard (awaits both app and user doc updates)
    try {
      await Promise.allSettled(cloudWrites);
      console.log("Firestore cloud: POP submitted successfully", appId);
    } catch (e) {
      console.warn("Firestore POP submit warning:", e && (e.message || e));
    }
    return apps[idx];
  },

  reviewApplication: async function(appId, status, notes = '') {
    const apps = this.getApplications();
    const idx = apps.findIndex(a => a.id === appId);
    if (idx === -1) return null;

    apps[idx].status = status; // 'accepted' | 'declined'
    apps[idx].reviewedAt = new Date().toISOString();
    apps[idx].reviewerNotes = notes;
    this.saveApplications(apps);

    // If accepted, activate user account & initialize progress report
    const targetUserId = apps[idx].userId;
    const allUsers = this.getUsers();
    const userIdx = allUsers.findIndex(u => u.id === targetUserId);
    if (userIdx !== -1) {
      if (status === 'accepted') {
        allUsers[userIdx].paymentStatus = 'paid';
        allUsers[userIdx].enrolledCourse = apps[idx].course;
      } else {
        allUsers[userIdx].paymentStatus = 'unpaid';
      }
      this.saveUsers(allUsers);
      await this.syncUserToFirestore(allUsers[userIdx]);

      // If accepted, create/ensure progress report exists
      if (status === 'accepted') {
        const reports = this.getProgressReports();
        if (!reports.some(r => r.userId === targetUserId)) {
          const newReport = {
            userId: targetUserId,
            accountNumber: allUsers[userIdx].accountNumber,
            studentName: `${allUsers[userIdx].firstName} ${allUsers[userIdx].lastName || ''}`.trim(),
            overallProgress: 10,
            chaptersCompleted: [],
            totalChapters: 5,
            currentChapter: 1,
            attendanceCount: 0,
            tradingPlanSubmitted: false,
            instructorEvaluation: "Application accepted. Welcome to Rover Trading Academy! Start with Chapter 01.",
            lastUpdated: new Date().toISOString()
          };
          reports.unshift(newReport);
          this.saveProgressReports(reports);
          await this.saveProgressReport(targetUserId, newReport);
        }
      }
    }

    try {
      await cloudSetDoc(['applications', appId], apps[idx], true, 1500);
      console.log("Firestore cloud: Application reviewed", appId, status);
    } catch (e) {
      console.warn("Firestore application review error:", e && (e.message || e));
    }
    return apps[idx];
  },

  // -----------------------------------------------------------
  // LEARNING CONTENT & PDF CURRICULUM (Cloud Synced)
  // -----------------------------------------------------------
  normalizeLearningContent: function(docData) {
    if (!docData || typeof docData !== 'object') {
      return { doc: DEFAULT_LEARNING_DOCUMENT, upgraded: true };
    }
    const copy = { ...docData };
    let upgraded = false;
    if (!Array.isArray(copy.chapters) || copy.chapters.length === 0) {
      copy.chapters = JSON.parse(JSON.stringify(DEFAULT_LEARNING_DOCUMENT.chapters));
      upgraded = true;
    } else {
      const ch5Def = DEFAULT_LEARNING_DOCUMENT.chapters.find(c => c.number === 5);
      if (ch5Def && !copy.chapters.some(c => Number(c && c.number) === 5)) {
        copy.chapters = [...copy.chapters, JSON.parse(JSON.stringify(ch5Def))];
        upgraded = true;
      }
    }
    return { doc: copy, upgraded };
  },

  getLearningContent: function() {
    try {
      const raw = JSON.parse(localStorage.getItem('roverLearningDoc'));
      const res = this.normalizeLearningContent(raw || DEFAULT_LEARNING_DOCUMENT);
      const docData = res.doc;
      if (res.upgraded) {
        try { localStorage.setItem('roverLearningDoc', JSON.stringify(docData)); } catch {}
      }
      if (docData.docType === 'pdf' && !docData.pdfDataUrl && window._cachedLearningPdfUrl) {
        docData.pdfDataUrl = window._cachedLearningPdfUrl;
      }
      return docData;
    } catch {
      return DEFAULT_LEARNING_DOCUMENT;
    }
  },

  loadFullLearningDoc: async function() {
    let docData = this.getLearningContent();
    if (docData.docType === 'pdf' && docData.chunked && !docData.pdfDataUrl) {
      if (window._cachedLearningPdfUrl) {
        docData.pdfDataUrl = window._cachedLearningPdfUrl;
        return docData;
      }
      try {
        const chunkPromises = [];
        for (let i = 0; i < (docData.chunkCount || 1); i++) {
          chunkPromises.push(getDoc(doc(firestoreDb, 'learning_content', 'master_curriculum', 'chunks', 'chunk_' + i)));
        }
        const chunkSnaps = await Promise.all(chunkPromises);
        const fullDataUrl = chunkSnaps.map(s => s.exists() ? s.data().data : '').join('');
        docData.pdfDataUrl = fullDataUrl;
        window._cachedLearningPdfUrl = fullDataUrl;
      } catch (e) {
        console.warn("Error reassembling chunked PDF:", e);
      }
    }
    return docData;
  },

  saveLearningContent: async function(docData) {
    const updated = {
      ...docData,
      id: "master_curriculum",
      lastUpdated: new Date().toISOString()
    };
    try {
      localStorage.setItem('roverLearningDoc', JSON.stringify(updated));
    } catch (e) {
      console.warn("Storage save learning content note:", e);
    }

    try {
      await cloudSetDoc(['learning_content', 'master_curriculum'], updated, false, 1500);
      console.log("Firestore cloud: Learning document updated");
    } catch (e) {
      console.warn("Firestore learning doc save error:", e && (e.message || e));
    }
    return updated;
  },

  uploadLearningPdf: async function({ pdfDataUrl, pdfFileName, pdfFileSize, title, subtitle }) {
    const current = this.getLearningContent();
    const isLarge = pdfDataUrl && pdfDataUrl.length > 700000;
    const chunkSize = 450000;
    const chunkCount = isLarge ? Math.ceil(pdfDataUrl.length / chunkSize) : 1;

    const metadataDoc = {
      ...current,
      id: "master_curriculum",
      docType: 'pdf',
      chunked: isLarge,
      chunkCount: chunkCount,
      pdfDataUrl: isLarge ? null : pdfDataUrl,
      pdfFileName: pdfFileName || 'Rover_Trading_Handbook.pdf',
      pdfFileSize: pdfFileSize || 'Protected PDF',
      title: title || current.title || 'Rover Trading Master Curriculum & Execution Blueprint',
      subtitle: subtitle || current.subtitle || 'Official Student Handbook & Systematic Trading Framework',
      lastUpdated: new Date().toISOString(),
      updatedBy: 'Admin Lethabo Loate'
    };

    window._cachedLearningPdfUrl = pdfDataUrl;
    try {
      localStorage.setItem('roverLearningDoc', JSON.stringify({
        ...metadataDoc,
        pdfDataUrl: isLarge ? null : pdfDataUrl
      }));
    } catch (e) {
      console.warn("Storage save PDF document note:", e);
    }

    try {
      if (isLarge) {
        console.log(`Firestore cloud: Uploading ${chunkCount} chunks for large PDF...`);
        for (let i = 0; i < chunkCount; i++) {
          if (RoverQuota.isBlocked()) throw RoverQuota.makeError();
          const chunkStr = pdfDataUrl.slice(i * chunkSize, (i + 1) * chunkSize);
          await cloudSetDoc(['learning_content', 'master_curriculum', 'chunks', 'chunk_' + i], {
            index: i,
            data: chunkStr
          }, false, 6000);
        }
      }
      await cloudSetDoc(['learning_content', 'master_curriculum'], metadataDoc, false, 2000);
      console.log("Firestore cloud: PDF Learning Document published & synced!");
    } catch (e) {
      console.warn("Firestore PDF doc save error:", e && (e.message || e));
    }
    return { ...metadataDoc, pdfDataUrl };
  },

  removeLearningPdf: async function() {
    const current = this.getLearningContent();
    current.docType = 'rich_text';
    current.chunked = false;
    current.chunkCount = 0;
    current.pdfDataUrl = null;
    current.pdfFileName = null;
    current.pdfFileSize = null;
    current.lastUpdated = new Date().toISOString();
    window._cachedLearningPdfUrl = null;

    try {
      localStorage.setItem('roverLearningDoc', JSON.stringify(current));
    } catch (e) {}

    try {
      await cloudSetDoc(['learning_content', 'master_curriculum'], current, false, 1500);
      console.log("Firestore cloud: Reverted learning document to interactive chapters");
    } catch (e) {
      console.warn("Firestore PDF doc remove error:", e && (e.message || e));
    }
    return current;
  },

  resetLearningContentToDefault: async function() {
    return this.saveLearningContent(DEFAULT_LEARNING_DOCUMENT);
  },

  // -----------------------------------------------------------
  // ZOOM MEETING LINKS (Dual-Channel Cloud Synced: SDK + REST)
  // -----------------------------------------------------------
  getZoomMeetings: function() {
    try {
      const raw = JSON.parse(localStorage.getItem('roverZoomMeetings')) || SEED_ZOOM_MEETINGS;
      return [...raw].sort((a, b) => {
        if (a.isPrimary && !b.isPrimary) return -1;
        if (!a.isPrimary && b.isPrimary) return 1;
        const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return timeB - timeA;
      });
    } catch {
      return SEED_ZOOM_MEETINGS;
    }
  },

  saveZoomMeetings: function(list) {
    try {
      const sorted = [...list].sort((a, b) => {
        if (a.isPrimary && !b.isPrimary) return -1;
        if (!a.isPrimary && b.isPrimary) return 1;
        const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return timeB - timeA;
      });
      localStorage.setItem('roverZoomMeetings', JSON.stringify(sorted));
      try {
        window.dispatchEvent(new CustomEvent('roverZoomMeetingsUpdated', { detail: sorted }));
      } catch (e) {}
    } catch (e) {}
  },

  // Merges incoming cloud meetings without wiping out freshly created local meetings
  saveZoomMeetingsFromCloud: function(cloudList) {
    if (!cloudList || !Array.isArray(cloudList)) return this.getZoomMeetings();
    const localList = this.getZoomMeetings();
    const map = new Map();
    // 1. Keep local meetings in map
    localList.forEach(m => {
      if (m && m.id) map.set(m.id, m);
    });
    // 2. Overlay confirmed cloud documents
    cloudList.forEach(m => {
      if (m && m.id) {
        const existing = map.get(m.id) || {};
        map.set(m.id, { ...existing, ...m });
      }
    });
    const merged = Array.from(map.values());
    this.saveZoomMeetings(merged);
    return merged;
  },

  syncZoomMeetingsFromFirestore: async function() {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(firestoreDb, 'zoom_meetings'), fsLimit(50))),
        1800
      );
      if (snap && snap.metadata && snap.metadata.fromCache) {
        throw new Error('firestore-offline-cache');
      }
      if (snap && !snap.empty) {
        const cloudZoom = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        return this.saveZoomMeetingsFromCloud(cloudZoom);
      }
    } catch (e) {
      // Fallback: POST :runQuery REST call (works even when GET collection listing or WebChannel is restricted)
      if (!RoverQuota.isNonRetryable(e)) {
        try {
          const restSnap = await withTimeout(restGetCollection(['zoom_meetings'], 50), 4000);
          if (restSnap && !restSnap.empty) {
            const parsed = restSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            return this.saveZoomMeetingsFromCloud(parsed);
          }
        } catch (err) {}
      }
    }
    return this.getZoomMeetings();
  },

  addZoomMeeting: async function(data) {
    const list = this.getZoomMeetings();
    let formattedUrl = (data.zoomUrl || 'https://zoom.us').trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = 'https://' + formattedUrl;
    }
    const now = new Date().toISOString();
    const newMeeting = {
      id: data.id || 'zoom_' + Date.now(),
      topic: (data.topic || 'Rover Trading Live Session').trim(),
      scheduleDate: (data.scheduleDate || 'Scheduled Day').trim(),
      scheduleTime: (data.scheduleTime || '18:00 SAST').trim(),
      zoomUrl: formattedUrl,
      meetingId: (data.meetingId || '').trim(),
      passcode: (data.passcode || '').trim(),
      status: data.status || 'active',
      isPrimary: data.isPrimary !== undefined ? !!data.isPrimary : true,
      instructor: (data.instructor || 'Lethabo Loate').trim(),
      instructions: (data.instructions || 'Review the daily charts prior to joining.').trim(),
      createdAt: data.createdAt || now,
      updatedAt: now
    };

    let updatedList = list;
    if (newMeeting.isPrimary) {
      updatedList = updatedList.map(m => ({ ...m, isPrimary: false }));
    }
    updatedList.unshift(newMeeting);
    this.saveZoomMeetings(updatedList);

    try {
      await cloudSetDoc(['zoom_meetings', newMeeting.id], newMeeting, false, 2500);
      console.log("Firestore cloud: Zoom meeting created", newMeeting.id);
    } catch (e) {
      console.warn("Firestore zoom create error:", e && (e.message || e));
    }
    return newMeeting;
  },

  updateZoomMeeting: async function(id, data) {
    let list = this.getZoomMeetings();
    const idx = list.findIndex(m => m.id === id);
    if (idx === -1) return null;

    let formattedUrl = list[idx].zoomUrl;
    if (data.zoomUrl) {
      formattedUrl = data.zoomUrl.trim();
      if (!/^https?:\/\//i.test(formattedUrl)) {
        formattedUrl = 'https://' + formattedUrl;
      }
    }

    const updatedMeeting = {
      ...list[idx],
      ...data,
      zoomUrl: formattedUrl,
      updatedAt: new Date().toISOString()
    };

    if (data.isPrimary) {
      list = list.map(m => m.id === id ? updatedMeeting : { ...m, isPrimary: false });
    } else {
      list[idx] = updatedMeeting;
    }

    this.saveZoomMeetings(list);

    try {
      await cloudSetDoc(['zoom_meetings', id], updatedMeeting, true, 2500);
      console.log("Firestore cloud: Zoom meeting updated", id);
    } catch (e) {
      console.warn("Firestore zoom update error:", e && (e.message || e));
    }
    return updatedMeeting;
  },

  setPrimaryZoomMeeting: async function(id) {
    return this.updateZoomMeeting(id, { isPrimary: true, status: 'active' });
  },

  deleteZoomMeeting: async function(id) {
    let list = this.getZoomMeetings();
    list = list.filter(m => m.id !== id);
    this.saveZoomMeetings(list);

    try {
      await cloudDeleteDoc(['zoom_meetings', id], 2500);
      console.log("Firestore cloud: Zoom meeting deleted", id);
    } catch (e) {
      console.warn("Firestore zoom delete error:", e && (e.message || e));
    }
    return true;
  },


  // -----------------------------------------------------------
  // STUDENT PROGRESS REPORTS & MONITORING (Cloud Synced)
  // -----------------------------------------------------------
  getProgressReports: function() {
    try {
      return JSON.parse(localStorage.getItem('roverProgressReports')) || SEED_PROGRESS;
    } catch {
      return SEED_PROGRESS;
    }
  },

  saveProgressReports: function(reports) {
    try {
      localStorage.setItem('roverProgressReports', JSON.stringify(reports));
    } catch (e) {}
  },

  getProgressForUser: function(userId) {
    const reports = this.getProgressReports();
    let rep = reports.find(r => r.userId === userId);
    if (!rep) {
      const allUsers = this.getUsers();
      const u = allUsers.find(x => x.id === userId);
      rep = {
        userId,
        accountNumber: u ? u.accountNumber : 'RT10001',
        studentName: u ? `${u.firstName} ${u.lastName || ''}`.trim() : 'Student',
        overallProgress: 10,
        chaptersCompleted: [],
        totalChapters: 5,
        currentChapter: 1,
        attendanceCount: 0,
        tradingPlanSubmitted: false,
        instructorEvaluation: "Welcome to Rover Trading Academy! Start with Chapter 01.",
        lastUpdated: new Date().toISOString()
      };
    }
    return rep;
  },

  saveProgressReport: async function(userId, reportData) {
    const reports = this.getProgressReports();
    const idx = reports.findIndex(r => r.userId === userId);
    const updated = {
      ...reportData,
      userId,
      lastUpdated: new Date().toISOString()
    };

    if (idx !== -1) {
      reports[idx] = updated;
    } else {
      reports.unshift(updated);
    }
    this.saveProgressReports(reports);

    try {
      await cloudSetDoc(['progress_reports', userId], updated, true, 1500);
      console.log("Firestore cloud: Student progress saved", userId);
    } catch (e) {
      console.warn("Firestore progress report save error:", e && (e.message || e));
    }
    return updated;
  },

  // -----------------------------------------------------------
  // REVIEWS & COMMENT CONTROL (Cloud Synced)
  // -----------------------------------------------------------
  getReviews: function() {
    try {
      const revs = JSON.parse(localStorage.getItem('roverReviews')) || SEED_REVIEWS;
      return revs.map(r => ({
        ...r,
        hidden: r.hidden === true || r.status === 'hidden',
        status: r.status || (r.hidden ? 'hidden' : 'visible')
      }));
    } catch {
      return SEED_REVIEWS;
    }
  },

  getVisibleReviews: function() {
    return this.getReviews().filter(r => !r.hidden && r.status !== 'hidden');
  },

  saveReviews: function(revs) {
    try {
      localStorage.setItem('roverReviews', JSON.stringify(revs));
    } catch (e) {}
  },

  addReview: async function(reviewData) {
    const revs = this.getReviews();
    const newRev = {
      id: reviewData.id || 'rev_' + Date.now(),
      name: reviewData.name,
      course: reviewData.course,
      rating: Number(reviewData.rating) || 5,
      text: reviewData.text,
      date: reviewData.date || new Date().toISOString(),
      hidden: false,
      status: 'visible'
    };

    revs.unshift(newRev);
    this.saveReviews(revs);

    try {
      await cloudSetDoc(['reviews', newRev.id], {
        name: newRev.name,
        course: newRev.course,
        rating: newRev.rating,
        text: newRev.text,
        date: newRev.date,
        hidden: false,
        status: 'visible'
      }, false, 1500);
      console.log('Firebase Cloud: Review synced', newRev.id);
    } catch (e) {
      console.warn('Firestore cloud review add error:', e && (e.message || e));
    }

    return newRev;
  },

  toggleReviewVisibility: async function(reviewId) {
    const revs = this.getReviews();
    const idx = revs.findIndex(r => r.id === reviewId);
    if (idx === -1) return null;

    const item = revs[idx];
    item.hidden = !item.hidden;
    item.status = item.hidden ? 'hidden' : 'visible';
    if (!item.hidden) delete item.moderationReason;
    this.saveReviews(revs);

    try {
      await cloudSetDoc(['reviews', reviewId], {
        name: item.name,
        course: item.course,
        rating: item.rating,
        text: item.text,
        date: item.date || new Date().toISOString(),
        hidden: item.hidden,
        status: item.status,
        ...(item.moderationReason ? { moderationReason: item.moderationReason } : {})
      }, true, 1500);
      console.log('Firebase Cloud: Review visibility updated', reviewId, item.status);
    } catch (e) {
      console.warn('Firestore cloud visibility error:', e && (e.message || e));
    }

    return item;
  },

  deleteReview: async function(reviewId) {
    let revs = this.getReviews();
    revs = revs.filter(r => r.id !== reviewId);
    this.saveReviews(revs);

    try {
      await cloudDeleteDoc(['reviews', reviewId], 1500);
      console.log('Firebase Cloud: Review deleted', reviewId);
    } catch (e) {
      console.warn('Firestore cloud deletion error:', e && (e.message || e));
    }
    return true;
  },

  flagReview: async function(reviewId, reason = 'Inappropriate content') {
    const revs = this.getReviews();
    const idx = revs.findIndex(r => r.id === reviewId);
    if (idx === -1) return null;

    const item = revs[idx];
    item.hidden = true;
    item.status = 'flagged';
    item.moderationReason = reason;
    this.saveReviews(revs);

    try {
      await cloudSetDoc(['reviews', reviewId], {
        name: item.name,
        course: item.course,
        rating: item.rating,
        text: item.text,
        date: item.date || new Date().toISOString(),
        hidden: true,
        status: 'flagged',
        moderationReason: reason
      }, true, 1500);
      console.log('Firebase Cloud: Review flagged', reviewId);
    } catch (e) {
      console.warn('Firestore cloud flag error:', e && (e.message || e));
    }

    return item;
  },

  // -----------------------------------------------------------
  // STUDENT DASHBOARD CLOUD SYNC (REST-backed fallback for GitHub Pages)
  // -----------------------------------------------------------
  syncDashboardDataFromFirestore: async function(user) {
    if (!user || !user.id || typeof window === 'undefined' || !window.db) {
      return { user, changed: false };
    }
    let updatedUser = { ...user };
    let changed = false;

    const tasks = [
      // 1. Fresh user profile & paymentStatus
      (async () => {
        try {
          let snap = await window.db.collection('users').doc(user.id).get();
          if ((!snap || !snap.exists()) && user.email) {
            const byEm = await window.db.collection('users').where('email', '==', String(user.email).toLowerCase().trim()).limit(1).get();
            if (byEm && !byEm.empty) snap = byEm.docs[0];
          }
          if ((!snap || !snap.exists()) && user.accountNumber) {
            const byAcc = await window.db.collection('users').where('accountNumber', '==', String(user.accountNumber).trim().toUpperCase()).limit(1).get();
            if (byAcc && !byAcc.empty) snap = byAcc.docs[0];
          }
          if (snap && snap.exists()) {
            const fresh = { id: snap.id, ...snap.data() };
            updatedUser = { ...updatedUser, ...fresh, _pendingCloudSync: false };
            this.setCurrentUser(updatedUser);
            const allUsers = this.getUsers();
            const idx = allUsers.findIndex(u => u.id === fresh.id || (u.email && fresh.email && u.email.toLowerCase() === fresh.email.toLowerCase()));
            if (idx !== -1) allUsers[idx] = { ...allUsers[idx], ...updatedUser };
            else allUsers.unshift(updatedUser);
            this.saveUsers(allUsers);
            changed = true;
          }
        } catch (e) {}
      })(),
      // 2. Student applications
      (async () => {
        try {
          const snap = await window.db.collection('applications').where('userId', '==', user.id).limit(50).get();
          if (snap && !snap.empty) {
            const cloudApps = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            const map = new Map(this.getApplications().map(a => [a.id, a]));
            cloudApps.forEach(a => map.set(a.id, a));
            this.saveApplications(Array.from(map.values()));
            const accepted = cloudApps.find(a => a.status === 'accepted');
            if (accepted && updatedUser.paymentStatus !== 'paid') {
              updatedUser.paymentStatus = 'paid';
              updatedUser.enrolledCourse = accepted.course;
              this.setCurrentUser(updatedUser);
            }
            changed = true;
          }
        } catch (e) {}
      })(),
      // 3. Progress report
      (async () => {
        try {
          const d = await window.db.collection('progress_reports').doc(user.id).get();
          if (d && d.exists()) {
            const rep = { userId: d.id, ...d.data() };
            const reports = this.getProgressReports();
            const idx = reports.findIndex(r => r.userId === d.id);
            if (idx !== -1) reports[idx] = rep;
            else reports.unshift(rep);
            this.saveProgressReports(reports);
            changed = true;
          }
        } catch (e) {}
      })(),
      // 4. Zoom meetings
      (async () => {
        try {
          await this.syncZoomMeetingsFromFirestore();
          changed = true;
        } catch (e) {}
      })(),
      // 5. Learning content metadata
      (async () => {
        try {
          const d = await window.db.collection('learning_content').doc('master_curriculum').get();
          if (d && d.exists()) {
            const normalized = this.normalizeLearningContent(d.data()).doc;
            localStorage.setItem('roverLearningDoc', JSON.stringify(normalized));
            changed = true;
          }
        } catch (e) {}
      })()
    ];

    await Promise.race([
      Promise.allSettled(tasks),
      new Promise(r => setTimeout(r, 5000))
    ]);

    return { user: updatedUser, changed };
  }
};

window.RoverStore = RoverStore;

// Universal db wrapper for all HTML pages (supports subcollections + HTTPS REST fallback)
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

function parseFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const vals = val.arrayValue && Array.isArray(val.arrayValue.values) ? val.arrayValue.values : [];
    return vals.map(parseFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = (val.mapValue && val.mapValue.fields) || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = parseFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function parseFirestoreDoc(docJson) {
  if (!docJson || !docJson.name) return null;
  const out = {};
  for (const [k, v] of Object.entries(docJson.fields || {})) {
    out[k] = parseFirestoreValue(v);
  }
  return out;
}

function toFirestoreValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) {
    return { arrayValue: { values: v.map(toFirestoreValue) } };
  }
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFirestoreValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function makeDocPath(segments) {
  return segments.map(s => encodeURIComponent(String(s))).join('/');
}

async function parseRestError(res, fallbackLabel) {
  let detail = '';
  try {
    const json = await res.json();
    detail = (json && json.error && json.error.message) || '';
  } catch (e) {}
  const err = new Error(`${fallbackLabel} (${res.status})${detail ? ': ' + detail : ''}`);
  err.status = res.status;
  if (res.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(detail)) {
    err.code = 'resource-exhausted';
  } else if (res.status === 403) {
    err.code = 'permission-denied';
  }
  return err;
}

async function restGetDoc(segments) {
  const path = makeDocPath(segments);
  const headers = await getRestAuthHeaders(false);
  const res = await fetch(`${FIRESTORE_REST_BASE}/${path}?key=${firebaseConfig.apiKey}`, { headers });
  const id = segments[segments.length - 1];
  if (res.status === 404) {
    return { id, exists: () => false, data: () => undefined };
  }
  if (!res.ok) {
    throw await parseRestError(res, 'Firestore REST get failed');
  }
  const json = await res.json();
  const parsed = parseFirestoreDoc(json);
  return {
    id,
    exists: () => !!parsed,
    data: () => parsed
  };
}

async function restGetCollection(segments, pageSize = 200) {
  const collectionId = segments[segments.length - 1];
  const parentPrefix = segments.length > 1 ? `/${makeDocPath(segments.slice(0, -1))}` : '';
  const safeSize = Math.max(1, Math.min(200, Number(pageSize) || 200));
  const headers = await getRestAuthHeaders(true);
  const res = await fetch(`${FIRESTORE_REST_BASE}${parentPrefix}:runQuery?key=${firebaseConfig.apiKey}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        limit: safeSize
      }
    })
  });
  if (res.status === 404) {
    return { empty: true, size: 0, docs: [], forEach: () => {} };
  }
  if (!res.ok) {
    const err = await parseRestError(res, 'Firestore REST list failed');
    if (RoverQuota.isQuotaError(err)) RoverQuota.trip(err);
    throw err;
  }
  const json = await res.json();
  const wrapped = (Array.isArray(json) ? json : [])
    .filter(item => item && item.document && item.document.name)
    .map(item => {
      const docId = item.document.name.split('/').pop();
      const docData = parseFirestoreDoc(item.document);
      return { id: docId, exists: () => true, data: () => docData };
    });
  return {
    empty: wrapped.length === 0,
    size: wrapped.length,
    docs: wrapped,
    forEach: (cb) => wrapped.forEach(cb)
  };
}

async function getRestAuthHeaders(includeContentType) {
  const headers = {};
  if (includeContentType) headers['Content-Type'] = 'application/json';
  try {
    if (authInstance && authInstance.currentUser && typeof authInstance.currentUser.getIdToken === 'function') {
      const token = await authInstance.currentUser.getIdToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }
  } catch (e) {}
  return headers;
}

async function restSetDoc(segments, data, merge) {
  const path = makeDocPath(segments);
  const fields = {};
  const maskParams = [];
  for (const [k, v] of Object.entries(data || {})) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
      if (merge) maskParams.push(`updateMask.fieldPaths=${encodeURIComponent(k)}`);
    }
  }
  if (merge && maskParams.length === 0) return;
  const queryStr = [`key=${firebaseConfig.apiKey}`, ...maskParams].join('&');
  const headers = await getRestAuthHeaders(true);
  const res = await fetch(`${FIRESTORE_REST_BASE}/${path}?${queryStr}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields })
  });
  if (!res.ok) {
    const err = await parseRestError(res, 'Firestore REST write failed');
    if (RoverQuota.isQuotaError(err)) RoverQuota.trip(err);
    throw err;
  }
}

async function restDeleteDoc(segments) {
  const path = makeDocPath(segments);
  const headers = await getRestAuthHeaders(false);
  const res = await fetch(`${FIRESTORE_REST_BASE}/${path}?key=${firebaseConfig.apiKey}`, {
    method: 'DELETE',
    headers
  });
  if (!res.ok && res.status !== 404) {
    const err = await parseRestError(res, 'Firestore REST delete failed');
    if (RoverQuota.isQuotaError(err)) RoverQuota.trip(err);
    throw err;
  }
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('firestore-timeout')), ms))
  ]);
}

async function cloudSetDoc(segments, data, merge = false, timeoutMs = 8000) {
  if (RoverQuota.isBlocked()) {
    throw RoverQuota.makeError();
  }
  // Direct HTTPS REST avoids Firestore SDK WriteStream exponential-backoff retry loops
  // while still pushing real-time server updates to all active onSnapshot listeners.
  try {
    return await withTimeout(restSetDoc(segments, data, merge), Math.max(timeoutMs, 8000));
  } catch (err) {
    if (RoverQuota.isQuotaError(err)) RoverQuota.trip(err);
    throw err;
  }
}

async function cloudDeleteDoc(segments, timeoutMs = 5000) {
  if (RoverQuota.isBlocked()) {
    throw RoverQuota.makeError();
  }
  try {
    return await withTimeout(restDeleteDoc(segments), Math.max(timeoutMs, 5000));
  } catch (err) {
    if (RoverQuota.isQuotaError(err)) RoverQuota.trip(err);
    throw err;
  }
}

function makeDocRef(segments) {
  const ref = doc(firestoreDb, ...segments);
  return {
    get: async () => {
      try {
        const snap = await withTimeout(getDoc(ref), 1800);
        if (snap && snap.metadata && snap.metadata.fromCache) {
          return await restGetDoc(segments);
        }
        return snap;
      } catch (sdkErr) {
        if (RoverQuota.isNonRetryable(sdkErr)) throw sdkErr;
        return await restGetDoc(segments);
      }
    },
    set: async (data, opts) => {
      return await cloudSetDoc(segments, data, !!(opts && opts.merge), 8000);
    },
    update: async (data) => {
      return await cloudSetDoc(segments, data, true, 8000);
    },
    delete: () => cloudDeleteDoc(segments, 5000),
    onSnapshot: (onNext, onError) => onSnapshot(ref, onNext, onError || ((err) => console.warn('Doc listener note:', err && err.message))),
    collection: (subColName) => makeCollectionRef([...segments, subColName])
  };
}

async function restRunQuery(segments, field, op, val, cap = 200) {
  const safeCap = Math.max(1, Math.min(200, Number(cap) || 200));
  const collectionId = segments[segments.length - 1];
  const parentPrefix = segments.length > 1 ? `/${makeDocPath(segments.slice(0, -1))}` : '';
  const opMap = {
    '==': 'EQUAL',
    '!=': 'NOT_EQUAL',
    '<': 'LESS_THAN',
    '<=': 'LESS_THAN_OR_EQUAL',
    '>': 'GREATER_THAN',
    '>=': 'GREATER_THAN_OR_EQUAL',
    'array-contains': 'ARRAY_CONTAINS',
    'in': 'IN'
  };
  const firestoreOp = opMap[op];

  if (firestoreOp) {
    try {
      const headers = await getRestAuthHeaders(true);
      const res = await fetch(`${FIRESTORE_REST_BASE}${parentPrefix}:runQuery?key=${firebaseConfig.apiKey}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId }],
            where: {
              fieldFilter: {
                field: { fieldPath: field },
                op: firestoreOp,
                value: toFirestoreValue(val)
              }
            },
            limit: safeCap
          }
        })
      });
      if (res.ok) {
        const json = await res.json();
        const wrapped = (Array.isArray(json) ? json : [])
          .filter(item => item && item.document && item.document.name)
          .map(item => {
            const docId = item.document.name.split('/').pop();
            const docData = parseFirestoreDoc(item.document);
            return { id: docId, exists: () => true, data: () => docData };
          });
        return {
          empty: wrapped.length === 0,
          size: wrapped.length,
          docs: wrapped,
          forEach: (cb) => wrapped.forEach(cb)
        };
      }
    } catch (e) {}
  }

  // Secondary REST fallback: fetch collection page and filter locally
  const fullSnap = await restGetCollection(segments, 200);
  const filtered = fullSnap.docs.filter(d => {
    const data = d.data() || {};
    const fv = data[field];
    if (op === '==') {
      if (typeof fv === 'string' && typeof val === 'string' && field === 'email') {
        return fv.toLowerCase().trim() === val.toLowerCase().trim();
      }
      return fv === val;
    }
    if (op === '!=') return fv !== val;
    if (op === 'array-contains') return Array.isArray(fv) && fv.includes(val);
    if (op === 'in') return Array.isArray(val) && val.includes(fv);
    return false;
  }).slice(0, safeCap);
  return {
    empty: filtered.length === 0,
    size: filtered.length,
    docs: filtered,
    forEach: (cb) => filtered.forEach(cb)
  };
}

function makeCollectionRef(segments) {
  const colRef = collection(firestoreDb, ...segments);
  const safeError = (err) => console.warn('Collection listener note:', err && err.message);
  return {
    doc: (docId) => makeDocRef([...segments, docId]),
    add: async (data) => {
      const id = 'doc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
      await cloudSetDoc([...segments, id], data, false, 8000);
      return { id };
    },
    get: async () => {
      try {
        const snap = await withTimeout(getDocs(query(colRef, fsLimit(200))), 1800);
        if (snap && snap.metadata && snap.metadata.fromCache) {
          return await restGetCollection(segments, 200);
        }
        return snap;
      } catch (sdkErr) {
        if (RoverQuota.isNonRetryable(sdkErr)) throw sdkErr;
        return await restGetCollection(segments, 200);
      }
    },
    where: (field, op, val) => {
      const baseQ = query(colRef, where(field, op, val), fsLimit(200));
      return {
        get: async () => {
          try {
            const snap = await withTimeout(getDocs(baseQ), 1800);
            if (snap && snap.metadata && snap.metadata.fromCache) {
              return await restRunQuery(segments, field, op, val, 200);
            }
            return snap;
          } catch (sdkErr) {
            if (RoverQuota.isNonRetryable(sdkErr)) throw sdkErr;
            return await restRunQuery(segments, field, op, val, 200);
          }
        },
        limit: (n) => {
          const cap = Math.max(1, Number(n) || 50);
          const limQ = query(colRef, where(field, op, val), fsLimit(cap));
          return {
            get: async () => {
              try {
                const snap = await withTimeout(getDocs(limQ), 1800);
                if (snap && snap.metadata && snap.metadata.fromCache) {
                  return await restRunQuery(segments, field, op, val, cap);
                }
                return snap;
              } catch (sdkErr) {
                if (RoverQuota.isNonRetryable(sdkErr)) throw sdkErr;
                return await restRunQuery(segments, field, op, val, cap);
              }
            },
            onSnapshot: (onNext, onError) => onSnapshot(limQ, onNext, onError || safeError)
          };
        },
        onSnapshot: (onNext, onError) => onSnapshot(baseQ, onNext, onError || safeError)
      };
    },
    limit: (n) => {
      const cap = Math.max(1, Number(n) || 200);
      const q = query(colRef, fsLimit(cap));
      return {
        get: async () => {
          try {
            const snap = await withTimeout(getDocs(q), 1800);
            if (snap && snap.metadata && snap.metadata.fromCache) {
              return await restGetCollection(segments, cap);
            }
            return snap;
          } catch (sdkErr) {
            if (RoverQuota.isNonRetryable(sdkErr)) throw sdkErr;
            return await restGetCollection(segments, cap);
          }
        },
        onSnapshot: (onNext, onError) => onSnapshot(q, onNext, onError || safeError)
      };
    },
    onSnapshot: (onNext, onError) => onSnapshot(query(colRef, fsLimit(200)), onNext, onError || safeError)
  };
}

window.db = {
  collection: (colName) => makeCollectionRef([colName])
};

if (!authInstance.signInWithPopup) {
  authInstance.signInWithPopup = (prov) => signInWithPopup(authInstance, prov);
}

window.auth = authInstance;
window.GoogleAuthProvider = GoogleAuthProvider;
window.signInWithPopup = (prov) => signInWithPopup(authInstance, prov);
window.signOut = () => authInstance.signOut();

window.firebase = {
  app: () => app,
  auth: {
    GoogleAuthProvider: GoogleAuthProvider,
    signInWithPopup: (prov) => signInWithPopup(authInstance, prov),
    signOut: () => authInstance.signOut()
  },
  firestore: {
    FieldValue: {
      serverTimestamp: () => new Date().toISOString()
    }
  }
};

// -----------------------------------------------------------
// LIGHTWEIGHT READ-ONLY SYNC (ZERO BOOT WRITES, BOUNDED LISTENERS)
// -----------------------------------------------------------
// Seed defaults already populate localStorage above (lines 500–518).
// Never seed or write inside onSnapshot or on page mount.
setTimeout(() => {
  try {
    const pageName = (typeof window !== 'undefined' && window.location && window.location.pathname)
      ? (window.location.pathname.split('/').pop() || 'index.html').toLowerCase()
      : '';
    // On academy.html, keep only the signed-in student's own 1-doc user status synced
    if (pageName.startsWith('academy')) {
      const cu = RoverStore.getCurrentUser();
      if (cu && cu.id) {
        onSnapshot(doc(firestoreDb, 'users', cu.id), (d) => {
          if (d && d.exists()) {
            const updated = { id: d.id, ...d.data() };
            RoverStore.setCurrentUser({ ...cu, ...updated });
          }
        }, (err) => console.warn('Academy user doc sync note:', err && err.message));
      }
    }
  } catch (err) {
    console.warn("Firestore read-only sync note:", err && err.message);
  }
}, 60);
