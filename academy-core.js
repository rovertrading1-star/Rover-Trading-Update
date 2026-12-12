// ==========================================================
// ROVER TRADING — VIDEO ACADEMY CORE (shared data layer)
// Loaded after firebase.js on academy.html, dashboard.html, admin.html
// Handles: curriculum, lesson progress, quizzes, task submissions,
//          demo trading journal, JustMarkets partner linking, media.
// Cloud: Firestore (via window.db) with localStorage mirror fallback.
// Videos: Synced to Firestore (academy_videos + chunked payload / Storage)
//         with IndexedDB local cache for fast replay.
// ==========================================================
(function () {
  'use strict';

  var LS = {
    curriculum: 'roverAcademyCurriculum',
    settings: 'roverAcademySettings',
    progress: 'roverAcademyProgress',
    submissions: 'roverAcademySubmissions',
    journal: 'roverTradingJournal',
    partners: 'roverPartnerAccounts'
  };

  function readLS(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { console.warn('Academy storage note:', e); }
  }
  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {}
  }
  function uid(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      return d.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch (e) { return String(iso); }
  }
  function fmtMoney(n, currency) {
    var v = Number(n) || 0;
    return (currency || '$') + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function toast(type, title, msg) {
    if (typeof window.toast === 'function') window.toast(type, title, msg);
    else console.log('[' + type + '] ' + title + ': ' + msg);
  }

  // ----------------------------------------------------------
  // DEFAULT CURRICULUM — aligned with the Rover Master Handbook
  // 5 chapters x 5 lessons (25 lessons total). Admin can edit everything in the portal.
  // videoType: 'none' | 'url' | 'youtube' | 'storage' | 'firestore' | 'local'
  // ----------------------------------------------------------
  var DEFAULT_CURRICULUM = {
    id: 'academy_curriculum',
    title: 'Rover Trading Video Academy',
    subtitle: 'Structured video lessons, quizzes & practical tasks by Lethabo Loate',
    passMark: 60,
    lastUpdated: null,
    chapters: [
      {
        id: 'ch1', number: 1,
        title: 'Market Foundations',
        summary: 'Core principles of financial markets: history of trading, the start of modern trading, the marketplace, market analysis, and placing a trade.',
        lessons: [
          {
            id: 'l1_1', title: 'History of Trading',
            duration: 10, videoType: 'url', videoUrl: 'videos/history-of-trading.mp4', videoKey: '', videoName: 'History of Trading — narrated lesson video', videoMimeType: 'video/mp4', videoUpdatedAt: '2026-12-08T00:00:00.000Z',
            summary: 'From ancient barter and early commodity routes to organized exchanges and how supply and demand first shaped price discovery.',
            notes: '<h3>1. Where trading began</h3><p>Long before electronic charts, people traded out of necessity. Understanding the origins of trading helps you see what every chart still shows today: buyers and sellers agreeing or disagreeing on value.</p><ul><li><strong>Barter System:</strong> Direct exchange of goods (grain, livestock, metals) without money. Limited because both sides had to want what the other offered at the same time.</li><li><strong>Commodity &amp; Currency Money:</strong> Gold, silver, and minted coins solved portability and trust, allowing traders to store value and compare prices across regions.</li><li><strong>Early Merchant &amp; Futures Contracts:</strong> Traders in Mesopotamia, Venice, and Japan (such as the Dojima Rice Exchange) created forward contracts so farmers and merchants could lock in future prices.</li><li><strong>First Stock Exchange (1602):</strong> The Dutch East India Company issued tradable shares in Amsterdam — creating the first continuous public securities market.</li></ul><h3>Key takeaway</h3><p>Tools have evolved from paper ledgers to digital screens, but <strong>human fear, greed, supply, and demand</strong> remain unchanged.</p>',
            quiz: [
              { q: 'Why did early societies move from barter to standardized currency?', options: ['Barter was illegal', 'Barter required a double coincidence of wants and was hard to store or divide', 'Currency guaranteed profits', 'Banks banned livestock trading'], answer: 1, explain: 'Standardized money made value portable, divisible, and easy to exchange between any buyer and seller.' },
              { q: 'Which milestone is widely recognized as the start of public stock trading in 1602?', options: ['The New York Stock Exchange', 'The Dutch East India Company shares traded in Amsterdam', 'Bitcoin mining', 'Electronic Forex brokers'], answer: 1, explain: 'Amsterdam became the first organized stock market when investors bought and sold shares in the Dutch East India Company.' },
              { q: 'What core force has remained the same from ancient markets to modern charts?', options: ['Wi-Fi speed', 'Supply, demand, and participant psychology', 'Fixed gold prices', 'Paper receipts'], answer: 1, explain: 'Regardless of technology, every price move reflects supply vs. demand and human emotion.' }
            ],
            task: { title: 'Trading Evolution Summary', instructions: 'In your own words, write a short 4–6 sentence summary explaining how trading evolved from barter to organized exchanges, and list two market lessons from history that still apply to traders today.', requireScreenshot: false }
          },
          {
            id: 'l1_2', title: 'The Start of Modern Trading',
            duration: 11, videoType: 'url', videoUrl: 'videos/start-of-modern-trading.mp4', videoKey: '', videoName: 'The Start of Modern Trading — narrated lesson video', videoMimeType: 'video/mp4', videoUpdatedAt: '2026-12-08T00:00:00.000Z',
            summary: 'The transition from physical trading floors and fixed exchange rates to electronic networks, charting platforms, and retail market access.',
            notes: '<h3>2. How trading became modern</h3><p>Over the last fifty years, three breakthroughs transformed trading from an exclusive floor-broker profession into a global digital industry:</p><ul><li><strong>End of Fixed Exchange Rates (1971):</strong> Moving off the Bretton Woods gold-pegged system allowed major currencies (USD, EUR, GBP, JPY) to float freely against each other — giving birth to the modern Forex market.</li><li><strong>Electronic Order Matching (ECNs &amp; NASDAQ):</strong> Computers replaced crowded open-outcry pits, matching buy and sell orders in milliseconds with transparent live quotes.</li><li><strong>Retail Platforms &amp; Charting:</strong> Internet connectivity, online brokers, TradingView, and MetaTrader (MT4/MT5) gave everyday individuals access to real-time candlestick charts and instant execution.</li></ul><h3>What this means for you</h3><p>Modern access makes it easy to click Buy or Sell — which is why <strong>structured education and risk discipline</strong> matter more than ever.</p>',
            quiz: [
              { q: 'What change in the early 1970s created the modern floating Forex market?', options: ['The invention of smartphones', 'The shift away from fixed gold-pegged exchange rates', 'The closing of London markets', 'The banning of paper money'], answer: 1, explain: 'Once currencies floated freely based on supply and demand, global foreign exchange trading expanded rapidly.' },
              { q: 'How did electronic networks change trade execution compared to open-outcry pits?', options: ['Trades took several weeks to fill', 'Computers began matching buyers and sellers digitally in milliseconds', 'Only governments could see prices', 'Charts were removed'], answer: 1, explain: 'Electronic matching lowered costs, sped up execution, and brought live quotes onto screens worldwide.' },
              { q: 'Because modern platforms make entering trades instant, a beginner\'s biggest priority is…', options: ['Using maximum leverage right away', 'Education, structured analysis, and strict risk management', 'Trading every minute of the day', 'Copying random internet calls'], answer: 1, explain: 'Easy access without a plan leads to fast losses; structured education protects your capital.' }
            ],
            task: { title: 'Modern Chart Setup Drill', instructions: 'Open TradingView or MetaTrader (MT5), load a clean candlestick chart on EURUSD or XAUUSD (1H timeframe), and attach a screenshot showing the live price scale, timeframe bar, and candlesticks clearly.', requireScreenshot: true }
          },
          {
            id: 'l1_3', title: 'The Marketplace',
            duration: 12, videoType: 'url', videoUrl: 'videos/marketplace-apps-walkthrough.mp4', videoKey: '', videoName: 'The Marketplace — broker and platform walkthrough', videoMimeType: 'video/mp4', videoUpdatedAt: '2026-12-08T00:00:00.000Z',
            summary: 'Explore tradable markets, verify and compare brokers, and practise with TradingView and MetaTrader demo tools.',
            notes: '<h3>3. Inside the financial marketplace</h3><p>The marketplace is the global network where assets are bought and sold every day.</p><ul><li><strong>Major Asset Classes:</strong> <em>Forex</em> (currency pairs like EURUSD), <em>Indices</em> (US30, NAS100), <em>Commodities</em> (Gold / XAUUSD, Oil), and <em>Crypto/Equities</em>.</li><li><strong>Key Participants:</strong> Central banks, commercial banks, institutional funds, corporations hedging risk, and retail traders.</li><li><strong>Trading Sessions (SAST / Global):</strong> Sydney, Tokyo (Asian), London, and New York. Peak liquidity and clean moves occur during the <strong>London Open</strong> and <strong>London–New York overlap</strong>.</li><li><strong>Core Quote Terms:</strong> <em>Bid</em> (price to sell), <em>Ask</em> (price to buy), <em>Spread</em> (Ask minus Bid), <em>Pip/Point</em> (unit of price change), and <em>Margin/Leverage</em>.</li></ul><p>Liquidity is the lifeblood of the marketplace: higher volume generally means tighter spreads and cleaner price movement.</p>',
            quiz: [
              { q: 'What is the "spread" on a trading quote?', options: ['Your weekly profit target', 'The difference between the Ask (buy) price and the Bid (sell) price', 'The broker\'s server location', 'The timeframe of a candle'], answer: 1, explain: 'Spread = Ask − Bid; it is the built-in transaction cost when opening a position.' },
              { q: 'When does the financial marketplace generally experience peak liquidity and tightest spreads?', options: ['During the London session and London–New York overlap', 'During weekend market closure', 'During low-volume public holidays', 'Only for 5 minutes at midnight'], answer: 0, explain: 'Major banks and institutions are most active during London and New York hours.' },
              { q: 'Which participants move the largest volume in the global currency and index marketplace?', options: ['Central banks, commercial banks, and institutional funds', 'Retail traders with small demo accounts', 'Social media influencers', 'Local currency booths'], answer: 0, explain: 'Institutional flow drives major liquidity, while retail traders align with that momentum.' }
            ],
            task: { title: 'Marketplace Snapshot Log', instructions: 'Open your broker or charting watchlist and record 3 instruments from different classes (e.g. EURUSD, XAUUSD, NAS100). Write down each instrument\'s Bid price, Ask price, Spread, and which trading session is currently active.', requireScreenshot: false }
          },
          {
            id: 'l1_4', title: 'Analysis of the Marketplace',
            duration: 11, videoType: 'url', videoUrl: 'videos/analysis-of-the-marketplace.mp4', videoKey: '', videoName: 'Analysis of the Marketplace — narrated static chart lesson', videoMimeType: 'video/mp4', videoUpdatedAt: '2026-12-08T00:00:00.000Z',
            summary: 'How to read price objectively: candlestick anatomy, trend structure (HH/HL & LH/LL), support/resistance, and top-down analysis.',
            notes: '<h3>4. Analysing the marketplace cleanly</h3><p>Before risking capital, a trader analyses the marketplace using a structured lens rather than guessing.</p><ul><li><strong>Candlestick Anatomy:</strong> Each candle records Open, High, Low, and Close. The <em>body</em> shows who controlled the session; long <em>wicks</em> show price rejection.</li><li><strong>Market Structure (Trend):</strong> Bullish trends print <strong>Higher Highs (HH) and Higher Lows (HL)</strong>; bearish trends print <strong>Lower Lows (LL) and Lower Highs (LH)</strong>; sideways movement is consolidation.</li><li><strong>Key Levels &amp; Context:</strong> Identify clear support, resistance, and prior swing highs/lows where buyers or sellers previously stepped in strongly.</li><li><strong>Top-Down Workflow:</strong> Start on the <strong>Daily / 4H</strong> chart to set directional bias, move to the <strong>1H</strong> for key zones, and refine timing on the <strong>15M</strong>.</li></ul><p>Never trade a lower-timeframe candle in isolation without knowing the higher-timeframe trend.</p>',
            quiz: [
              { q: 'A bullish market trend is structurally defined by…', options: ['Lower Lows and Lower Highs', 'Higher Highs (HH) and Higher Lows (HL)', 'Sideways equal candles', 'Ignoring support and resistance'], answer: 1, explain: 'Consecutive Higher Highs and Higher Lows confirm buyers are stepping in at higher prices.' },
              { q: 'What does a long lower wick on a candlestick usually indicate?', options: ['Buyers absorbed selling pressure and rejected lower prices', 'Sellers closed the exchange', 'Zero trading volume', 'A broken chart'], answer: 0, explain: 'Price pushed down during the session, then buyers drove it back up before the close.' },
              { q: 'Why do Rover traders start with Daily/4H charts before looking at the 15M chart?', options: ['Higher timeframes set dominant direction and prevent fighting the main trend', 'Daily charts update every second', '15M charts do not have candlesticks', 'Brokers require it'], answer: 0, explain: 'Top-down analysis aligns your entries with higher-timeframe institutional flow.' }
            ],
            task: { title: 'Market Analysis Breakdown', instructions: 'Open a 4H or 1H chart on any major pair. Mark the recent swing highs/lows (HH/HL or LH/LL), draw one key support or resistance zone, and attach an annotated screenshot explaining whether the bias is bullish, bearish, or consolidating.', requireScreenshot: true }
          },
          {
            id: 'l1_5', title: 'Placing a Trade',
            duration: 12, videoType: 'url', videoUrl: 'videos/placing-a-trade-on-metatrader.mp4', videoKey: '', videoName: 'Placing a Trade — MetaTrader 5 demo walkthrough', videoMimeType: 'video/mp4', videoUpdatedAt: '2026-12-08T00:00:00.000Z',
            summary: 'MetaTrader 5 demo walkthrough: market and pending orders, volume and risk checks, Stop-Loss, Take-Profit, and how to verify and close a position.',
            notes: '<h3>5. Executing a trade safely</h3><p>Placing a trade is the final step after analysis and risk calculation — never an impulse click.</p><ul><li><strong>Order Types:</strong> <em>Market Execution</em> enters immediately at the current Bid/Ask price. <em>Pending Orders</em> (Buy Limit, Sell Limit, Buy Stop, Sell Stop) trigger automatically only if price reaches your chosen level.</li><li><strong>Lot Size Controls Risk:</strong> Micro (0.01), Mini (0.10), and Standard (1.00) lots determine how much each pip move is worth. Always size positions to risk <strong>1% or less</strong> on demo practice.</li><li><strong>Mandatory Protection (SL &amp; TP):</strong> Every trade needs a <strong>Stop-Loss (SL)</strong> placed beyond structural invalidation and a <strong>Take-Profit (TP)</strong> at your target zone before opening the position.</li></ul><h3>Pre-Trade Checklist</h3><ol><li>Confirm direction &amp; zone from your analysis.</li><li>Calculate lot size based on Stop-Loss distance.</li><li>Verify spread, enter SL and TP, then execute and log the trade.</li></ol>',
            quiz: [
              { q: 'Which order type enters the market immediately at the current available Bid/Ask price?', options: ['Buy Limit', 'Market Execution', 'Sell Stop', 'Pending Retest'], answer: 1, explain: 'Market execution fills right away at current market price; Limit/Stop orders wait for your specified price.' },
              { q: 'When should your Stop-Loss and Take-Profit levels be decided?', options: ['After the trade goes into heavy drawdown', 'Before placing the trade, based on structural invalidation and targets', 'Only on Fridays', 'Never on a demo account'], answer: 1, explain: 'Defining invalidation and targets beforehand keeps execution disciplined and emotion-free.' },
              { q: 'What does lot size primarily control when placing a trade?', options: ['How much each pip movement gains or loses in monetary value', 'The colour of candlesticks', 'The broker\'s market hours', 'Your chart timeframe'], answer: 0, explain: 'Lot size scales your pip value so your Stop-Loss equals your exact planned risk percentage.' }
            ],
            task: { title: 'First Demo Trade Execution', instructions: 'On your demo account (MT5 or TradingView paper trading), execute ONE planned practice trade using 0.01 lots (or 1% calculated risk) with both a Stop-Loss and Take-Profit attached. Screenshot the order window or open/closed trade showing SL & TP and explain your reason for entering.', requireScreenshot: true }
          }
        ]
      },
      {
        id: 'ch2', number: 2,
        title: 'Supply, Demand & Institutional Liquidity',
        summary: 'See where the big orders rest: liquidity pools, order blocks and fair value gaps.',
        lessons: [
          {
            id: 'l2_1', title: 'Liquidity Pools & Stop Clusters (BSL / SSL)',
            duration: 14, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Why price sweeps obvious highs and lows before the real move — and how to use it.',
            notes: '<h3>Where the orders hide</h3><ul><li><strong>Buy-Side Liquidity (BSL):</strong> buy-stop orders above equal highs / resistance. When swept, smart money sells into those buy orders.</li><li><strong>Sell-Side Liquidity (SSL):</strong> sell-stop orders below equal lows / support. When swept, institutions accumulate from panicked sellers.</li></ul><p>Retail doctrine says "put your stop above the double top". Institutions know this — the sweep of that cluster is their fill.</p><h3>Trading implication</h3><p>Do not fade the sweep blindly; wait for the sweep <em>plus</em> a lower-timeframe CHoCH, then join the institutional direction.</p>',
            quiz: [
              { q: 'Buy-Side Liquidity (BSL) rests…', options: ['Below equal lows', 'Above obvious equal highs and resistance', 'Inside the spread', 'Only on Daily charts'], answer: 1, explain: 'Buy stops (breakout buys + short stop-losses) cluster above obvious highs.' },
              { q: 'When Sell-Side Liquidity is swept, institutions often…', options: ['Accumulate positions from panicked sellers', 'Close their platforms', 'Always reverse instantly', 'Stop trading'], answer: 0, explain: 'The sweep triggers sell stops — institutions buy into that flow to build long positions.' },
              { q: 'The safest way to trade a liquidity sweep is to…', options: ['Enter immediately against the sweep', 'Wait for the sweep plus a lower-timeframe CHoCH confirmation', 'Double the position size', 'Ignore structure'], answer: 1, explain: 'Sweep + CHoCH gives structural confirmation that the sweep was absorption, not continuation.' }
            ],
            task: { title: 'Liquidity Map', instructions: 'Pick any pair or index. Mark one Buy-Side Liquidity pool (equal highs) and one Sell-Side Liquidity pool (equal lows) on the 1H chart. Screenshot it, and describe what happened when price approached each pool (sweep + reaction, or clean break).', requireScreenshot: true }
          },
          {
            id: 'l2_2', title: 'Order Blocks — The Institutional Footprint',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Find the last opposite candle before displacement and refine high-probability entry zones.',
            notes: '<h3>Definition</h3><p>An <strong>Order Block (OB)</strong> is the last opposite-colour candle before an aggressive displacement that breaks market structure.</p><ul><li><strong>Bullish OB:</strong> last down-close candle before a rapid upward expansion that creates imbalance and a BOS.</li><li><strong>Bearish OB:</strong> last up-close candle before an impulsive drop.</li></ul><h3>Validity checklist</h3><ol><li>Did the move away from the candle break structure (BOS)?</li><li>Did it leave an imbalance / FVG?</li><li>Is the zone unmitigated (price has not returned yet)?</li></ol><p>Only trade OBs that tick all three boxes. A candle without displacement is not an order block.</p>',
            quiz: [
              { q: 'A bullish order block is…', options: ['The last down-close candle before an upward displacement that breaks structure', 'Any green candle', 'The first candle of the day', 'A candle with no wicks'], answer: 0, explain: 'It marks where institutions accumulated before driving price up.' },
              { q: 'Which is NOT part of the OB validity checklist?', options: ['The move broke structure', 'The move left an imbalance/FVG', 'The candle is exactly 20 pips tall', 'The zone is unmitigated'], answer: 2, explain: 'Size in pips is irrelevant — displacement, BOS, imbalance and freshness are what matter.' },
              { q: 'An order block without displacement is…', options: ['The strongest zone', 'Just a candle — not a valid institutional zone', 'Always a reversal point', 'A fair value gap'], answer: 1, explain: 'No displacement = no evidence of institutional aggression = no valid OB.' }
            ],
            task: { title: 'Order Block Refinement', instructions: 'Find ONE bullish and ONE bearish order block on a 15M or 1H chart that each caused a Break of Structure. Box the zones on your screenshot and answer the 3-point validity checklist for each (BOS? imbalance? unmitigated?).', requireScreenshot: true }
          },
          {
            id: 'l2_3', title: 'Fair Value Gaps & Imbalance Trading',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'The 3-candle inefficiency that price keeps coming back to rebalance.',
            notes: '<h3>What is an FVG?</h3><p>A <strong>Fair Value Gap</strong> is a 3-candle sequence where candle 1\'s wick and candle 3\'s wick do not overlap, leaving an untraded price inefficiency inside candle 2\'s range.</p><ul><li>Price frequently returns to <strong>rebalance</strong> the gap before continuing.</li><li>FVGs act as magnets (targets) and, once tapped, as entry zones in the trend direction.</li><li>Higher-timeframe FVGs carry more weight than 1M noise.</li></ul><h3>Combination</h3><p>The A+ setup: liquidity sweep → CHoCH → return into an OB that overlaps an FVG → execution.</p>',
            quiz: [
              { q: 'A Fair Value Gap forms when…', options: ['Candle 1 and candle 3 wicks do not overlap across candle 2', 'Two candles have the same colour', 'Volume is zero', 'The spread widens'], answer: 0, explain: 'The non-overlap leaves an inefficiency — price only traded one side inside that range.' },
              { q: 'Price often returns to an FVG to…', options: ['Delete the candle', 'Rebalance the inefficiency', 'Increase the spread', 'Close the market'], answer: 1, explain: 'Markets tend to re-trade inefficient ranges before continuing the trend.' },
              { q: 'The A+ Rover setup sequence is…', options: ['Enter at market open, hope, hold', 'Liquidity sweep → CHoCH → return into OB/FVG → execute', 'Buy every dip', 'Trade against the Daily bias'], answer: 1, explain: 'Sweep + character change + refined zone = the full institutional narrative.' }
            ],
            task: { title: 'FVG Field Work', instructions: 'Mark two Fair Value Gaps on a 15M+ chart: one that has already been rebalanced (filled) and one still open. Screenshot both, and note whether price reacted when it tapped the filled gap.', requireScreenshot: true }
          },
          {
            id: 'l2_4', title: 'Breaker Blocks & Mitigation Flow',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Turn failed order blocks into high-conviction continuation zones after a structural shift.',
            notes: '<h3>When an order block fails</h3><p>A <strong>Breaker Block</strong> is a former order block that gets violated with displacement during a liquidity sweep + Change of Character (CHoCH).</p><ul><li><strong>Bullish Breaker:</strong> price sweeps a low, displaces aggressively above the last up-close candle that caused the low — that broken bearish OB becomes support on the retest.</li><li><strong>Bearish Breaker:</strong> price sweeps a high, then breaks down through the last down-close candle — that failed bullish OB becomes resistance.</li></ul><p>Breakers show trapped traders unwinding positions, adding fuel to the new direction.</p>',
            quiz: [
              { q: 'A Breaker Block forms when…', options: ['An order block holds forever', 'A prior order block is violated with displacement after a liquidity sweep', 'Spread exceeds 10 pips', 'Two dojis print side by side'], answer: 1, explain: 'Once swept and broken with displacement, trapped participants fuel the retest in the opposite direction.' },
              { q: 'Why do traders react strongly at a Breaker Block retest?', options: ['Retail indicators flash green', 'Trapped opposing traders close at break-even while institutions add positions', 'Markets pause for lunch', 'Liquidity disappears'], answer: 1, explain: 'Failed buyers/sellers liquidate as price returns to their entry level, accelerating the new move.' },
              { q: 'A valid Breaker Block requires…', options: ['A prior liquidity sweep and displacement break through the zone', 'A 1-minute wick only', 'Zero volume', 'No market structure context'], answer: 0, explain: 'Sweep + displacement break is what turns an ordinary candle into a high-probability breaker.' }
            ],
            task: { title: 'Breaker Block Identification', instructions: 'Find one bullish or bearish Breaker Block on a 15M or 1H chart. Label the initial sweep, the failed order block, the displacement break, and the retest reaction on your screenshot.', requireScreenshot: true }
          },
          {
            id: 'l2_5', title: 'Inducement & Avoiding Liquidity Traps',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Spot internal inducement highs/lows so you stop becoming the liquidity before the real Order Block.',
            notes: '<h3>Do not be the liquidity</h3><p>If you enter on the <em>first</em> pullback zone below/above an obvious internal swing without checking for inducement, your stop often becomes fuel for price to reach the true extreme Order Block.</p><ul><li><strong>Inducement (IDM):</strong> an internal swing point resting just ahead of a valid higher-timeframe POI (OB/FVG).</li><li>Wait for price to <strong>sweep the inducement</strong> into the extreme unmitigated POI before looking for your CHoCH entry.</li></ul>',
            quiz: [
              { q: 'What is Inducement (IDM) in institutional price action?', options: ['A guaranteed profit target', 'An internal liquidity swing resting just before a true Point of Interest', 'A broker commission fee', 'A moving average crossover'], answer: 1, explain: 'Internal swings attract early entries whose stops sit right above/below the real OB/FVG.' },
              { q: 'How do you avoid getting stopped out by an inducement trap?', options: ['Remove your stop-loss', 'Wait for internal inducement to be swept into the extreme unmitigated POI', 'Enter on every 1M candle', 'Trade double lot size'], answer: 1, explain: 'Patience for the inducement sweep ensures you enter alongside institutions rather than providing their exit liquidity.' },
              { q: 'Which POI carries higher probability?', options: ['A zone that sits right after an obvious inducement pool has been swept', 'A random mid-range candle with no sweep', 'Any candle during Asian lunch', 'An already mitigated zone'], answer: 0, explain: 'Fresh extreme zones protected by an inducement pool offer cleaner institutional reactions.' }
            ],
            task: { title: 'Inducement Trap Study', instructions: 'Find two examples on a 15M or 1H chart where price swept an internal inducement high/low before tapping the true extreme Order Block and reversing. Screenshot both and annotate the IDM sweep and extreme POI.', requireScreenshot: true }
          }
        ]
      },
      {
        id: 'ch3', number: 3,
        title: 'Risk Management & Capital Preservation',
        summary: 'The mathematics of survival: position sizing, asymmetric R:R and drawdown control.',
        lessons: [
          {
            id: 'l3_1', title: 'The 1% Rule & Position Sizing Mathematics',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Never risk more than 1–2% per trade. Compute your lot size before every entry.',
            notes: '<h3>The golden rule</h3><p>No single trade risks more than <strong>1–2% of account equity</strong>. Professional trading is an endurance marathon.</p><div style="background:rgba(163,230,53,0.08);border-left:4px solid #a3e635;padding:12px;border-radius:8px;margin:12px 0;"><strong>Position Size (lots) = (Equity × Risk %) ÷ (Stop Loss in pips × Pip value per lot)</strong></div><h3>Worked example</h3><p>$1,000 demo account, 1% risk = $10. EURUSD stop = 20 pips, pip value ≈ $10/lot → 10 ÷ (20 × 10) = <strong>0.05 lots</strong>.</p><p>Your stop distance decides your size — never the other way around.</p>',
            quiz: [
              { q: 'On a $1,000 account risking 1%, your maximum loss per trade is…', options: ['$100', '$10', '$1', '$50'], answer: 1, explain: '1% of $1,000 = $10. That is the amount your stop-loss may cost you.' },
              { q: 'Position size should be determined by…', options: ['How confident you feel', 'Your stop-loss distance and fixed risk amount', 'The broker\'s maximum leverage', 'A random lot size'], answer: 1, explain: 'Size = risk amount ÷ (SL distance × pip value). Confidence is not an input.' },
              { q: '$1,000 equity, 1% risk, 20-pip stop, $10/pip per lot. Correct size?', options: ['0.5 lots', '0.05 lots', '5 lots', '1 lot'], answer: 1, explain: '10 ÷ (20 × 10) = 0.05 lots.' }
            ],
            task: { title: 'Position Size Worksheet', instructions: 'Calculate the correct lot size for these three demo scenarios (show your working): (a) $2,000 equity, 1% risk, 25-pip stop, $10/pip per lot. (b) $500 equity, 2% risk, 10-pip stop, $10/pip per lot. (c) $5,000 equity, 1% risk, 50-pip stop, $10/pip per lot. Type your three answers with the formula steps.', requireScreenshot: false }
          },
          {
            id: 'l3_2', title: 'Asymmetric R:R — Profitable Even When You Lose More Often',
            duration: 11, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Why 1:2.5+ setups let you be wrong 60% of the time and still grow the account.',
            notes: '<h3>The asymmetry</h3><ul><li>Never accept a setup below <strong>1:2.5</strong> anticipated risk-to-reward.</li><li>At 1:3 R:R, a <strong>35% win rate</strong> is profitable over 100 trades.</li><li>Break-even win rate at 1:3 ≈ 25%. Everything above that is profit.</li></ul><h3>Math check</h3><p>100 trades, 35 wins × 3R = +105R; 65 losses × 1R = −65R → net <strong>+40R</strong>. At 1% risk that is roughly +40% growth — while being wrong most of the time.</p>',
            quiz: [
              { q: 'The minimum anticipated R:R you should accept at Rover is…', options: ['1:0.5', '1:1', '1:2.5', '1:10 only'], answer: 2, explain: 'The academy rule: 1:2.5 or better, targeting the next opposing liquidity pool.' },
              { q: 'At 1:3 R:R, the approximate break-even win rate is…', options: ['25%', '50%', '75%', '90%'], answer: 0, explain: 'You need 1 win per 3 losses → 1/(1+3) = 25%.' },
              { q: '35 wins at +3R and 65 losses at −1R gives a net of…', options: ['−30R', '+40R', '+105R', '0R'], answer: 1, explain: '105R − 65R = +40R. Asymmetry does the heavy lifting.' }
            ],
            task: { title: 'R:R Filter Drill', instructions: 'Define 5 hypothetical setups (market, entry, stop-loss, take-profit). Compute the R:R of each, then state which ones pass the 1:2.5 filter and which you must skip. You may attach a chart screenshot, but typed calculations are required.', requireScreenshot: false }
          },
          {
            id: 'l3_3', title: 'Drawdown Control & Daily Loss Limits',
            duration: 10, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Protect emotional capital: the 2-stop / −3% daily circuit breaker.',
            notes: '<h3>The circuit breaker</h3><p>Stop trading for the day when <strong>2 consecutive full stop-outs</strong> occur OR daily equity drops <strong>3%</strong>. Step away — protect emotional capital.</p><h3>Why drawdowns are asymmetric</h3><ul><li>−10% needs +11% to recover.</li><li>−25% needs +33%.</li><li>−50% needs <strong>+100%</strong>.</li></ul><p>Small losses are recoverable; deep drawdowns change your psychology and force oversized "recovery" bets. The daily limit exists to keep every loss small.</p>',
            quiz: [
              { q: 'The Rover daily circuit breaker triggers after…', options: ['2 consecutive full stop-outs or a 3% daily equity drop', '5 winning trades', 'Any single loss', 'The New York open'], answer: 0, explain: 'Two full stops or −3% on the day = platform closed, journal open.' },
              { q: 'Recovering a 50% drawdown requires a gain of…', options: ['50%', '75%', '100%', '25%'], answer: 2, explain: 'Half the capital must double just to get back to even — that is why depth is deadly.' },
              { q: '"Emotional capital" refers to…', options: ['Money in the broker', 'Your mental state, discipline and decision quality', 'Bonus credit', 'Margin level'], answer: 1, explain: 'Tilted traders make oversized, rule-breaking decisions. The daily limit protects the mind first.' }
            ],
            task: { title: 'Your Personal Risk Constitution', instructions: 'Write your own 5-rule risk constitution for your demo account (max risk per trade, daily loss limit, max open trades, when you stop for the week, and one rule for emotional control). These rules will govern your Trading Journal submissions.', requireScreenshot: false }
          },
          {
            id: 'l3_4', title: 'Trade Management — Partials, Break-Even & Scaling',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Know exactly when to move stops to break-even, bank partials, and let winners reach opposing liquidity.',
            notes: '<h3>Manage by structure, not fear</h3><ul><li><strong>Never move to break-even too early:</strong> wait until price breaks internal structure in your direction or clears 1:1.5R — premature BE turns winners into scratch trades.</li><li><strong>Partial profits:</strong> optionally secure 25–50% at 1:2R or the first internal liquidity pool, then trail behind new structural HL/LH points.</li><li><strong>No widening stops:</strong> invalidation never moves further away after entry.</li></ul>',
            quiz: [
              { q: 'When is the structurally sound time to move your stop to break-even?', options: ['One second after entry', 'After price breaks structure in your direction or clears a key internal pool', 'Whenever you feel nervous', 'Never manage trades'], answer: 1, explain: 'Let structure confirm momentum before tightening to break-even so normal noise does not stop you out.' },
              { q: 'What rule is strictly forbidden during an open trade?', options: ['Taking partials at 2R', 'Widening your stop-loss further away from entry', 'Trailing behind a new structural swing', 'Closing at target'], answer: 1, explain: 'Widening a stop destroys your risk calculation and turns controlled 1% risk into account-blowing losses.' },
              { q: 'Trailing a stop behind newly formed HL/LH points helps you…', options: ['Lock in profit while giving the trend room to breathe', 'Get stopped out on every tick', 'Increase initial risk', 'Skip journaling'], answer: 0, explain: 'Structural trailing respects trend continuation instead of arbitrary pip distances.' }
            ],
            task: { title: 'Trade Management Blueprint', instructions: 'Write down your exact rules for: (1) when SL moves to break-even, (2) where partials (if any) are taken, and (3) where your final TP sits. Apply this rulebook to 2 historical chart screenshots showing entry, BE point, partial, and final TP.', requireScreenshot: true }
          },
          {
            id: 'l3_5', title: 'Compounding & Expectancy Over 100 Trades',
            duration: 11, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Calculate true trading expectancy and understand how disciplined 1% compounding scales over large sample sizes.',
            notes: '<h3>Expectancy formula</h3><div style="background:rgba(163,230,53,0.08);border-left:4px solid #a3e635;padding:12px;border-radius:8px;margin:12px 0;"><strong>Expectancy (R) = (Win Rate × Average Win R) − (Loss Rate × Average Loss R)</strong></div><p>With a 40% win rate, 3R average win and 1R average loss: (0.40 × 3) − (0.60 × 1) = <strong>+0.60R per trade</strong>. Over 100 disciplined trades, that edge produces +60R regardless of individual losing streaks.</p><h3>Sample-size mindset</h3><p>Never abandon a validated plan after 3 losses. Measure performance in blocks of <strong>20 to 100 trades</strong>.</p>',
            quiz: [
              { q: 'With a 40% win rate, 3R average win and 1R average loss, your expectancy per trade is…', options: ['-0.20R', '+0.60R', '+3.00R', '0R'], answer: 1, explain: '(0.40 × 3) − (0.60 × 1) = 1.20 − 0.60 = +0.60R per trade.' },
              { q: 'Why should strategy performance be judged over 20–100 trades instead of 1–3 trades?', options: ['Brokers only pay monthly', 'Random variance affects any single trade while positive expectancy plays out over a sample', 'Indicators need 100 days to load', 'It avoids paying spreads'], answer: 1, explain: 'Even a winning edge has losing streaks; sample size reveals true expectancy.' },
              { q: 'Fixed percentage risk (e.g. 1% of current equity) naturally…', options: ['Reduces dollar risk during drawdowns and scales up smoothly as equity grows', 'Blows accounts faster', 'Keeps lot size identical forever', 'Eliminates stop-losses'], answer: 0, explain: 'Dynamic 1% sizing protects capital in cold streaks and compounds gains during growth.' }
            ],
            task: { title: 'Expectancy & 20-Trade Block Plan', instructions: 'Compute your target expectancy using realistic numbers (win rate, avg win R, avg loss R) and calculate the projected R return over 50 trades. Write how you will stay consistent through a 4-loss streak.', requireScreenshot: false }
          }
        ]
      },
      {
        id: 'ch4', number: 4,
        title: 'The Rover Trading Plan & Market Psychology',
        summary: 'Turn knowledge into execution: the 5-step checklist, journaling routine and mental discipline.',
        lessons: [
          {
            id: 'l4_1', title: 'The 5-Step Pre-Execution Checklist',
            duration: 15, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Bias → sweep → confirmation → zone → invalidation & targets. Every trade, every time.',
            notes: '<h3>The checklist</h3><ol><li><strong>Higher-Timeframe Bias:</strong> Daily & 4H direction. Trade only with HTF momentum.</li><li><strong>Liquidity Sweep:</strong> has price swept an external pool or rebalanced a key HTF FVG?</li><li><strong>LTF Confirmation:</strong> 15M/5M CHoCH confirming the shift.</li><li><strong>Execution Zone:</strong> refined OB or optimal trade entry (61.8–78.6% retracement).</li><li><strong>Invalidation & Targets:</strong> SL beyond structural invalidation; TP at the next opposing liquidity pool.</li></ol><p>If any step is missing, there is no trade. The checklist is the strategy.</p>',
            quiz: [
              { q: 'Step 1 of the checklist is…', options: ['Enter on the 1M chart', 'Establish the Daily/4H higher-timeframe bias', 'Check Twitter/X signals', 'Set maximum leverage'], answer: 1, explain: 'Everything is filtered through the HTF direction first.' },
              { q: 'Lower-timeframe confirmation means…', options: ['A 15M/5M CHoCH in the intended direction', 'A green candle on any timeframe', 'Three indicators agreeing', 'A news headline'], answer: 0, explain: 'The LTF character change confirms the sweep was absorption and the shift is real.' },
              { q: 'Your stop-loss belongs…', options: ['A random 10 pips away', 'Beyond the structural invalidation point', 'At the entry price', 'Nowhere — demos do not need stops'], answer: 1, explain: 'The stop goes where the setup is proven wrong — beyond structure, sized by the 1% rule.' }
            ],
            task: { title: 'Full Checklist Execution', instructions: 'On your JustMarkets demo account, find one setup and document ALL 5 checklist steps for it (HTF bias, sweep, LTF confirmation, zone, SL/TP). Attach an annotated chart screenshot and state whether you took the demo trade and why.', requireScreenshot: true }
          },
          {
            id: 'l4_2', title: 'Daily Routine & The Trading Journal Habit',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Pre-market prep, session rules, and the weekly journal loop that compounds skill.',
            notes: '<h3>The routine</h3><ul><li><strong>Pre-market (15 min):</strong> mark HTF bias, key pools and zones; check the economic calendar; write the day\'s plan.</li><li><strong>During session:</strong> only checklist setups; log every entry with a screenshot and your emotional state.</li><li><strong>Post-market (10 min):</strong> review each trade against the plan — not against the outcome.</li></ul><h3>The weekly loop</h3><p>Every week, submit your demo stats + screenshot in the <strong>Trading Journal</strong> tab. Your instructor reviews the numbers AND your notes. Consistency of reporting is graded before profitability.</p>',
            quiz: [
              { q: 'A trade should be reviewed against…', options: ['Whether it made money', 'Whether it followed the plan', 'What other traders said', 'The broker\'s opinion'], answer: 1, explain: 'Good process can lose; bad process can win. Grade the process.' },
              { q: 'The weekly Trading Journal submission requires…', options: ['Only your profit number', 'Stats, a screenshot and honest notes', 'A deposit receipt', 'Nothing until you are profitable'], answer: 1, explain: 'Balance/equity, trades, win rate, drawdown, screenshot and reflections — every week.' },
              { q: 'The pre-market routine includes…', options: ['Marking HTF bias, pools, zones and checking the calendar', 'Opening maximum positions', 'Copying signals', 'Skipping preparation on volatile days'], answer: 0, explain: 'Preparation defines the day\'s valid setups before emotions exist.' }
            ],
            task: { title: 'Routine + First Journal Week', instructions: 'Write your personal daily routine (pre-market, session, post-market) in 6–10 lines. Then complete your first weekly report in the Trading Journal tab and mention the submission date here. Attach a screenshot of your demo account history for the week.', requireScreenshot: true }
          },
          {
            id: 'l4_3', title: 'Trading Psychology — Discipline Over Emotion',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Revenge trading, FOMO and tilt: name the enemy, install the rule.',
            notes: '<h3>The three killers</h3><ul><li><strong>Revenge trading:</strong> increasing size after a loss to "win it back". Antidote: the daily circuit breaker.</li><li><strong>FOMO:</strong> entering late because the move is running. Antidote: no checklist, no trade — the market opens again tomorrow.</li><li><strong>Tilt:</strong> a chain of emotional decisions after frustration. Antidote: physical reset — stand up, walk, journal before the next click.</li></ul><h3>Identity shift</h3><p>You are not paid per trade; you are paid per <em>correctly executed process</em> over hundreds of trades. Judge yourself on execution quality, not on today\'s P/L.</p>',
            quiz: [
              { q: 'Revenge trading is…', options: ['Reporting a broker to the regulator', 'Oversizing after a loss to win it back', 'Trading two pairs at once', 'Taking a planned second entry'], answer: 1, explain: 'It is emotional oversizing — the fastest route to a blown account.' },
              { q: 'The antidote to FOMO is…', options: ['Entering half-size immediately', 'No checklist, no trade — wait for the next valid setup', 'Removing all stop-losses', 'Trading faster'], answer: 1, explain: 'A missed move costs nothing. A chased move costs money and discipline.' },
              { q: 'Professional consistency means being paid for…', options: ['Each winning trade', 'Correctly executed process over a large sample', 'Screen time', 'Number of trades per day'], answer: 1, explain: 'Edge plays out over hundreds of trades; the process is the product.' }
            ],
            task: { title: 'Emotional Audit', instructions: 'Describe one emotional mistake you have made on your demo account (revenge trade, FOMO entry, moved stop, overtrading…). Explain what triggered it, what it cost, and write the exact rule you are adding to your Risk Constitution to prevent it.', requireScreenshot: false }
          },
          {
            id: 'l4_4', title: 'Backtesting & Building Your Playbook',
            duration: 14, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Collect 50+ annotated setups before risking capital so trust in your edge comes from data, not hope.',
            notes: '<h3>Confidence comes from evidence</h3><ul><li>Replay historical price action on your core pair(s) during your chosen session window.</li><li>Log every valid 5-step checklist setup into a visual playbook: screenshot before & after, R:R, session, and whether rules were followed.</li></ul><h3>Why backtesting cures hesitation</h3><p>When you have seen your exact setup play out 50 times in historical data, pulling the trigger in live conditions becomes mechanical rather than emotional.</p>',
            quiz: [
              { q: 'What is the primary purpose of building a 50-trade backtest playbook?', options: ['To memorize past prices', 'To build data-backed confidence in your checklist edge before risking real money', 'To impress friends on social media', 'To avoid using a demo account'], answer: 1, explain: 'Evidence of positive expectancy removes hesitation and emotional second-guessing.' },
              { q: 'Which detail MUST be recorded for every backtested trade?', options: ['Only winning trades', 'Both wins and valid losses with checklist criteria, R:R and screenshots', 'Your favourite news channel', 'The broker logo'], answer: 1, explain: 'Cherry-picking winners invalidates your data; log every valid setup honestly.' },
              { q: 'Backtesting should be conducted on…', options: ['Your actual focus pair(s) and chosen trading session', 'Every random exotic pair at once', '1-second charts only', 'Without stop-losses'], answer: 0, explain: 'Specialization on 1–2 pairs during one session builds deep pattern recognition.' }
            ],
            task: { title: 'Playbook Case Study (3 Historical Setups)', instructions: 'Backtest your primary pair over the last 2 weeks and document 3 setups that met the 5-step Rover checklist (include both wins and losses if applicable). Attach screenshots with bias, sweep, CHoCH, zone, SL and TP marked.', requireScreenshot: true }
          },
          {
            id: 'l4_5', title: 'Transitioning from Demo to Funded & Live Consistency',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Readiness benchmarks, scaling rules, and protecting your mindset when real capital or prop evaluations begin.',
            notes: '<h3>The readiness gate</h3><p>Never rush to live capital or prop-firm challenges until your demo journal proves:</p><ul><li>At least <strong>4–8 consecutive weeks</strong> of verified weekly journal submissions.</li><li>Zero Risk Constitution violations (no oversized revenge trades, daily circuit breaker respected).</li><li>Positive net expectancy over a minimum <strong>30+ demo trades</strong>.</li></ul><h3>Starting live or funded</h3><p>Begin at <strong>0.5% risk per trade</strong> for the first 20 live/evaluation trades until emotional composure matches your demo execution.</p>',
            quiz: [
              { q: 'When are you ready to transition from demo to live or prop-challenge trading?', options: ['After one lucky winning day', 'After weeks of verified rule compliance and positive demo expectancy over 30+ trades', 'Immediately upon opening an account', 'Whenever you want to double your money fast'], answer: 1, explain: 'Consistency of process and proven demo data must precede real capital.' },
              { q: 'What risk adjustment is recommended for your first 20 live trades?', options: ['Triple your risk to grow faster', 'Reduce risk (e.g. 0.5%) while adapting to real-money emotions', 'Remove stop-losses', 'Trade 5 pairs simultaneously'], answer: 1, explain: 'Half-risk cushions the psychological transition from simulated money to live capital.' },
              { q: 'The ultimate measure of a Rover Trading graduate is…', options: ['One huge lottery win', 'Repeatable execution of the checklist, risk rules and weekly review loop', 'Predicting every candle', 'Trading 24 hours a day'], answer: 1, explain: 'Long-term profitability is the natural byproduct of repeatable, disciplined execution.' }
            ],
            task: { title: 'Graduation Readiness Plan', instructions: 'Review your Trading Journal history and write a final readiness statement: list your core pair, trading session, 5-step entry rule summary, Risk Constitution limits, and the exact benchmark you will hit before trading live capital.', requireScreenshot: false }
          }
        ]
      },
      {
        id: 'ch5', number: 5,
        title: 'Gold (XAUUSD) — Mastering a Single Market',
        summary: 'Deep-dive into Gold (XAUUSD) as a single specialized market: structure, strengths, risks, why people love it, why people fear it, and how anyone can master it.',
        lessons: [
          {
            id: 'l5_1', title: 'Gold (XAUUSD) Structure — Liquidity, Sessions & Institutional Moves',
            duration: 14, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'How Gold actually moves: session behaviour, liquidity sweeps, psychological $10/$25/$50 levels, and macro catalysts like DXY and US yields.',
            notes: '<h3>How Gold (XAUUSD) moves</h3><p>Gold is a unique commodity-currency hybrid priced per troy ounce in US Dollars. Mastering it starts with understanding its structural rhythm.</p><ul><li><strong>Session Personality:</strong> Asia frequently forms a clean consolidation range; <strong>London Open</strong> sweeps one side of that range; <strong>New York Open</strong> delivers the largest high-volume expansion (especially alongside US economic releases).</li><li><strong>Psychological Price Magnets:</strong> Big round numbers ending in <strong>.00, .25, .50, and .75</strong> (e.g., 2650, 2700) attract resting institutional orders and stop clusters.</li><li><strong>Macro Drivers:</strong> Gold typically reacts sharply to the <strong>US Dollar Index (DXY)</strong>, real Treasury yields, inflation prints (CPI/PCE), NFP, and geopolitical safe-haven flows.</li></ul><h3>Structural signature</h3><p>XAUUSD rarely reverses gently — it sweeps an obvious equal high or low first, then displaces rapidly into the opposing liquidity pool.</p>',
            quiz: [
              { q: 'Which session sequence commonly shapes Gold\'s daily directional move?', options: ['Asia builds a range, London sweeps liquidity, and New York delivers major expansion', 'Midnight creates the largest trend and New York is silent', 'Gold only moves on Sundays', 'Asian lunch has the highest volume'], answer: 0, explain: 'Liquidity builds during Asia, gets raided around the London/NY transitions, and fuels directional NY expansion.' },
              { q: 'Why do XAUUSD prices frequently react near round numbers like 2650 or 2700?', options: ['Brokers pause the feed there', 'Institutional resting orders and retail stop-losses cluster around key psychological handles', 'Charts cannot plot odd numbers', 'Spreads drop to zero'], answer: 1, explain: 'Round $10/$25/$50 levels act as high-density liquidity magnets.' },
              { q: 'Which macro asset often shows an inverse relationship with Gold (XAUUSD)?', options: ['The US Dollar Index (DXY) and rising real US yields', 'Local grocery prices', 'Weekly retail volume only', 'Weekend crypto closes'], answer: 0, explain: 'A strengthening US Dollar or surging real yields often puts downward pressure on Dollar-priced Gold.' }
            ],
            task: { title: 'Gold Session & Psychological Map', instructions: 'Open an XAUUSD 1H or 15M chart over 3 recent trading days. Mark the Asian session high/low, highlight where London or New York swept liquidity, and circle one reaction at a $10 or $25 psychological level. Attach your annotated screenshot.', requireScreenshot: true }
          },
          {
            id: 'l5_2', title: 'Strengths of Gold & Why People Love Trading XAUUSD',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Why Gold is a favourite single market worldwide: deep liquidity, clean technical reactions, fast R:R potential, and consistent daily opportunity.',
            notes: '<h3>Why traders fall in love with Gold</h3><ul><li><strong>Exceptional Liquidity &amp; Tight Execution:</strong> As one of the most actively traded instruments globally, XAUUSD offers deep order books and smooth fills on regulated brokers.</li><li><strong>Generous Daily Range (ADR):</strong> While many FX pairs grind 40–60 pips a day, Gold routinely travels $20–$50+ in a single day — allowing disciplined traders to hit 1:3 R:R targets inside a single session.</li><li><strong>Clean Institutional Footprints:</strong> XAUUSD respects higher-timeframe Order Blocks, Fair Value Gaps, and liquidity sweeps with remarkable precision once direction is established.</li><li><strong>Single-Market Simplicity:</strong> Studying one asset means learning every nuance of its spread, session timing, and reaction speed without flipping across 15 random pairs.</li></ul><p>Gold rewards patience because you only need one clean session move per week to grow consistently.</p>',
            quiz: [
              { q: 'Why do many single-market specialists prefer focusing exclusively on XAUUSD?', options: ['It never has losing trades', 'Deep liquidity, generous daily range, and clear respect for institutional zones when patient', 'It stays closed during New York hours', 'Lot sizes do not affect risk'], answer: 1, explain: 'Gold\'s daily range and clean technical reactions create strong R:R opportunities without monitoring dozens of pairs.' },
              { q: 'How does XAUUSD\'s Average Daily Range (ADR) benefit disciplined setups?', options: ['A single clean session swing can reach 1:2.5 to 1:3+ targets without holding for weeks', 'It eliminates the need for a Stop-Loss', 'It guarantees positive slippage', 'It removes spreads'], answer: 0, explain: 'Clean expansion phases reach opposing liquidity quickly once confirmation triggers.' },
              { q: 'What is the main advantage of mastering one single market like Gold?', options: ['You can ignore risk rules', 'Deep familiarity with its exact session timing, volatility, and institutional behaviour', 'You can trade every 1-minute candle', 'You never need to journal'], answer: 1, explain: 'Specialization builds sharp pattern recognition that scattered multi-pair trading delays.' }
            ],
            task: { title: 'Gold Strengths Case Study', instructions: 'Find two clean historical XAUUSD London or New York moves from the past 2 weeks where price swept a clear level, tapped an OB/FVG, and reached at least 1:3 R:R. Screenshot both and explain what made Gold\'s reaction clean.', requireScreenshot: true }
          },
          {
            id: 'l5_3', title: 'Risks of Gold & Why People Fear XAUUSD',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'The dark side of XAUUSD: violent stop-hunts, news spikes, wider spreads, and the over-leveraging trap that makes beginners blow accounts.',
            notes: '<h3>Why Gold has a scary reputation</h3><p>People rarely blow accounts because Gold is "rigged" — they blow accounts because they treat Gold like a slow currency pair.</p><ul><li><strong>Violent Speed &amp; Liquidity Wicks:</strong> During NFP, CPI, or NY open, Gold can spike $15–$35 in minutes — blowing through tight 10-pip retail stops before reversing in the original direction.</li><li><strong>The Lot-Size Mismatch Trap:</strong> A 1.00 lot on EURUSD risks $10 per pip; on Gold, a $5 move (50 points/pips depending on broker digits) costs <strong>$500</strong>. Traders copying FX lot sizes get wiped out immediately.</li><li><strong>Spread Expansion &amp; Slippage:</strong> Right at major news releases or market rollover, spreads widen sharply and market orders can fill far from the expected price.</li><li><strong>Emotional Whiplash:</strong> Rapid candles trigger panic-closing winners early and revenge-sizing after a fast stop-out.</li></ul><p>Fear of Gold comes from trading high volatility without mathematical sizing.</p>',
            quiz: [
              { q: 'What is the #1 reason beginners blow accounts quickly when moving from Forex pairs to Gold?', options: ['Using oversized FX lot sizes without adjusting for Gold\'s wider volatility and point value', 'Gold cannot be charted on MT5', 'Gold never trends', 'Brokers ban Stop-Losses on Gold'], answer: 0, explain: 'Failing to scale lot size down for XAUUSD\'s dollar value and wider stop distance turns normal noise into huge losses.' },
              { q: 'What commonly happens to XAUUSD spreads and price action seconds before and after CPI or NFP news?', options: ['Spreads tighten to zero and candles freeze', 'Spreads widen sharply and violent bidirectional wicks sweep both buyers and sellers', 'Gold switches to EURUSD pricing', 'Orders fill with zero slippage'], answer: 1, explain: 'High-impact US releases trigger thin order books, wider spreads, and sudden sweep spikes.' },
              { q: 'Why do overly tight stops often fail on Gold even when your directional bias is right?', options: ['Gold\'s normal session volatility breathes wider than low-volatility FX pairs', 'Technical analysis does not work on metals', 'Gold only obeys indicators', 'Stops are optional on XAUUSD'], answer: 0, explain: 'Stops must sit beyond true structural invalidation, sized down mathematically so risk remains 1%.' }
            ],
            task: { title: 'Gold Risk & Trap Audit', instructions: 'Find one example of a high-impact news spike or aggressive stop-hunt wick on XAUUSD (15M or 1H). Screenshot it and write 4–5 sentences explaining how an over-leveraged trader with a tight stop would be trapped — and how a Rover trader avoids it.', requireScreenshot: true }
          },
          {
            id: 'l5_4', title: 'Gold Risk Calibration & Emotional Control',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Turn fear into respect: exact XAUUSD lot-size math, structural stop placement, news filters, and keeping a calm mindset on fast candles.',
            notes: '<h3>Taming Gold with math and rules</h3><p>You do not eliminate Gold\'s volatility — you neutralize its danger through strict pre-trade sizing.</p><div style="background:rgba(163,230,53,0.08);border-left:4px solid #a3e635;padding:12px;border-radius:8px;margin:12px 0;"><strong>Gold Sizing Rule:</strong> Measure Stop-Loss in dollars ($ movement, e.g., $4.00 or $5.00 from entry). Always keep <em>Risk Amount = 0.5% to 1% of Equity</em> regardless of how wide the Gold stop must be.</div><ul><li><strong>Worked Example:</strong> $1,000 demo account, 1% max risk = <strong>$10</strong>. If structural invalidation requires a $5.00 stop ($2650 → $2645), your lot size is <strong>0.02 lots</strong> ($10 ÷ $5 = 2 micro-units where 0.01 = $1 per $1 move).</li><li><strong>News Protocol:</strong> Stand aside 15 minutes before red-folder USD news; wait for the spike, spread normalization, and a clean 15M/5M structure shift before considering entry.</li><li><strong>Circuit Breaker:</strong> Two Gold stops or −2% to −3% on the day = close the chart immediately. Gold will still be moving tomorrow.</li></ul>',
            quiz: [
              { q: 'On a $1,000 account risking 1% ($10), if your XAUUSD structural Stop-Loss is $5.00 wide (where 0.01 lot = $1 per $1 move), what lot size keeps risk at $10?', options: ['0.20 lots', '0.02 lots', '1.00 lot', '0.50 lots'], answer: 1, explain: '$5 move × $2/move (0.02 lots) = $10 max risk (1%).' },
              { q: 'What is the safest Rover rule around major red-folder USD news (CPI, NFP, FOMC) on Gold?', options: ['Place random market buys 10 seconds before release', 'Step aside before release, let spreads normalize, and wait for post-news displacement + structure', 'Double your lot size to catch the spike', 'Remove your Stop-Loss'], answer: 1, explain: 'Waiting for post-news structure avoids blind spread widening and bidirectional whipsaws.' },
              { q: 'Why does reducing risk to 0.5% per trade help when learning XAUUSD?', options: ['It removes emotional panic during fast candles so you execute your plan calmly', 'It makes charts move slower', 'It lowers broker commissions to zero', 'It predicts reversals'], answer: 0, explain: 'Smaller dollar variance keeps your nervous system calm and prevents tilt.' }
            ],
            task: { title: 'Gold Lot-Size Calculation Drill', instructions: 'Show step-by-step XAUUSD lot-size math (assuming 0.01 lot = $1 per $1 price move) for: (a) $1,000 account, 1% risk, $4.00 stop; (b) $2,500 account, 1% risk, $5.00 stop; (c) $500 account, 1% risk, $2.50 stop. Include one rule from your Gold News Protocol.', requireScreenshot: false }
          },
          {
            id: 'l5_5', title: 'How Anyone Can Master Gold (XAUUSD) — The Single-Market Blueprint',
            duration: 15, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'A practical, repeatable blueprint anyone can follow to master Gold: session focus, top-down checklist, 50-trade playbook, and weekly iteration.',
            notes: '<h3>The Single-Market Mastery Blueprint</h3><p>Mastering Gold is not reserved for prodigies — anyone with discipline can master XAUUSD by narrowing their focus:</p><ol><li><strong>Pick One Session Window:</strong> Trade only the London Open OR New York Open (2–3 hours daily). Stop watching Gold 16 hours a day.</li><li><strong>Run the 5-Step Rover Checklist:</strong> Daily/4H bias (plus DXY check) → Asia/session liquidity sweep → 15M/5M CHoCH → unmitigated OB/FVG in Discount/Premium → Stop beyond structure, target opposing pool (≥ 1:2.5 R:R).</li><li><strong>Cap Activity:</strong> Maximum 1–2 A+ Gold trades per day. Wait for the market to come to your zone — never chase candles mid-air.</li><li><strong>Build Your 50-Trade XAUUSD Playbook:</strong> Log every demo execution in the Trading Journal with before/after screenshots and review mistakes every Saturday.</li></ol><h3>The truth about mastery</h3><p>When you trade one market, one session, and one proven checklist with fixed 1% risk, Gold stops feeling scary and becomes predictable, structured, and calm.</p>',
            quiz: [
              { q: 'Why does limiting XAUUSD trading to ONE fixed session (London or New York Open) speed up mastery?', options: ['It prevents overtrading, fatigue, and low-volume chop while building deep session intuition', 'Gold only opens for 2 hours', 'You never take losses in London', 'Brokers disable charts outside NY'], answer: 0, explain: 'Repeating the exact same 2–3 hour window builds consistent pattern recognition and protects mental focus.' },
              { q: 'In the Rover XAUUSD Blueprint, when is an entry actually valid?', options: ['Whenever a candle looks huge', 'Only after HTF bias + liquidity sweep + LTF CHoCH + OB/FVG alignment + 1% sized SL/TP', 'Every time price crosses a round number', 'During Asian consolidation'], answer: 1, explain: 'Confluence across structure, liquidity, timing, and risk math turns Gold\'s volatility into an edge.' },
              { q: 'How does anyone transform fear of Gold into consistent skill?', options: ['By risking 20% on one trade', 'Through 50+ backtested/demo playbook setups, strict 1% risk, and weekly journal reviews', 'By switching to 10 other pairs after one loss', 'By removing Stop-Losses'], answer: 1, explain: 'Repetition on a single market backed by honest journal data builds lasting confidence.' }
            ],
            task: { title: 'Personal XAUUSD Mastery Blueprint', instructions: 'Write your complete 1-market Gold trading plan: (1) chosen session window, (2) HTF & DXY bias check, (3) exact entry confirmation trigger, (4) max % risk & daily circuit breaker, and (5) mark one textbook XAUUSD blueprint setup on a 15M/1H chart screenshot.', requireScreenshot: true }
          }
        ]
      }
    ]
  };

  var DEFAULT_SETTINGS = {
    partnerLink: '',
    partnerCode: '',
    suggestedDemoBalance: 1000,
    updatedAt: null
  };

  // ----------------------------------------------------------
  // IndexedDB media store (device-local video fallback)
  // ----------------------------------------------------------
  var DB_NAME = 'rover-academy-media';
  var DB_STORE = 'videos';
  function openMediaDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IndexedDB open failed')); };
    });
  }
  function idbPut(key, blob) {
    return openMediaDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(blob, key);
        tx.oncomplete = function () { db.close(); resolve(key); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }
  function idbGet(key) {
    return openMediaDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readonly');
        var rq = tx.objectStore(DB_STORE).get(key);
        rq.onsuccess = function () { db.close(); resolve(rq.result || null); };
        rq.onerror = function () { db.close(); reject(rq.error); };
      });
    });
  }
  function idbDelete(key) {
    return openMediaDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = function () { db.close(); resolve(); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  // Compress an image file to a JPEG dataURL (fits Firestore 1MB doc limit)
  function compressImage(file, maxDim, quality) {
    maxDim = maxDim || 1280; quality = quality || 0.72;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('Please choose an image file (PNG/JPG).'));
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
      img.src = url;
    });
  }

  function youtubeId(url) {
    if (!url) return '';
    var m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/);
    return m ? m[1] : '';
  }

  // ----------------------------------------------------------
  // AcademyCore public API
  // ----------------------------------------------------------
  var AcademyCore = {
    LS: LS,
    esc: esc,
    fmtDate: fmtDate,
    fmtMoney: fmtMoney,
    uid: uid,
    toast: toast,
    youtubeId: youtubeId,
    compressImage: compressImage,
    DEFAULT_CURRICULUM: DEFAULT_CURRICULUM,

    // ---------- access ----------
    currentUser: function () {
      return window.RoverStore ? window.RoverStore.getCurrentUser() : null;
    },
    canAccess: function (user) {
      user = user || this.currentUser();
      if (!user) return false;
      if (user.role === 'admin') return true;
      if (user.paymentStatus === 'paid') return true;
      try {
        var apps = window.RoverStore.getApplicationsForUser(user.id) || [];
        return apps.some(function (a) { return a.status === 'accepted'; });
      } catch (e) { return false; }
    },

    // ---------- curriculum ----------
    normalizeCurriculum: function (curr) {
      var def = DEFAULT_CURRICULUM;
      if (!curr || !Array.isArray(curr.chapters) || !curr.chapters.length) {
        return { curriculum: JSON.parse(JSON.stringify(def)), upgraded: true };
      }
      var copy = JSON.parse(JSON.stringify(curr));
      var upgraded = false;
      var byId = {};
      copy.chapters.forEach(function (ch) { if (ch && ch.id) byId[ch.id] = ch; });

      var LEGACY_CH1_TITLES = {
        l1_1: 'Candlestick Anatomy — Reading the Battle Between Buyers & Sellers',
        l1_2: 'Market Structure — HH/HL, Break of Structure & Change of Character',
        l1_3: 'The Four Phases of the Price Cycle',
        l1_4: 'Multi-Timeframe Alignment — Top-Down Analysis',
        l1_5: 'Premium vs. Discount & Key Session Timing'
      };
      var VIDEO_KEYS = ['videoType', 'videoUrl', 'videoPath', 'videoKey', 'videoDocId', 'videoName', 'videoSize', 'videoMimeType', 'videoChunkCount', 'videoUpdatedAt'];

      def.chapters.forEach(function (defCh) {
        var existing = byId[defCh.id];
        if (!existing) {
          copy.chapters.push(JSON.parse(JSON.stringify(defCh)));
          upgraded = true;
        } else {
          if (defCh.id === 'ch1') {
            if (existing.title === 'Market Structure & Candlestick Foundations') {
              existing.title = defCh.title;
              upgraded = true;
            }
            if (existing.summary === 'Read price like a language: candle anatomy, structural breaks and the four phases of the price cycle.') {
              existing.summary = defCh.summary;
              upgraded = true;
            }
          }
          if (!Array.isArray(existing.lessons)) { existing.lessons = []; upgraded = true; }
          var defByLessonId = {};
          defCh.lessons.forEach(function (dl) { defByLessonId[dl.id] = dl; });

          if (defCh.id === 'ch1') {
            existing.lessons = existing.lessons.map(function (l) {
              if (l && l.id && LEGACY_CH1_TITLES[l.id] && l.title === LEGACY_CH1_TITLES[l.id] && defByLessonId[l.id]) {
                var migrated = JSON.parse(JSON.stringify(defByLessonId[l.id]));
                VIDEO_KEYS.forEach(function (k) {
                  if (Object.prototype.hasOwnProperty.call(l, k) && l[k] !== undefined) {
                    migrated[k] = l[k];
                  }
                });
                upgraded = true;
                return migrated;
              }
              return l;
            });
          }

          // Seed bundled lesson videos for existing curricula that still have no source.
          // Also normalize legacy root-relative '/videos/...' paths for subpath hosting (GitHub Pages).
          existing.lessons.forEach(function (lesson) {
            var bundledLesson = defByLessonId[lesson && lesson.id];
            if (lesson && bundledLesson && lesson.videoType === 'url' && typeof lesson.videoUrl === 'string' &&
                lesson.videoUrl.charAt(0) === '/' &&
                lesson.videoUrl.replace(/^\/+/, '') === String(bundledLesson.videoUrl || '').replace(/^\/+/, '')) {
              lesson.videoUrl = String(bundledLesson.videoUrl).replace(/^\/+/, '');
              upgraded = true;
            }
            if (!lesson || !bundledLesson || bundledLesson.videoType !== 'url' || !bundledLesson.videoUrl) return;
            if (lesson.videoRemoved) return;
            var hasConfiguredVideo = !!(lesson.videoUrl || lesson.videoPath || lesson.videoKey || lesson.videoDocId);
            var hasNoVideoType = !lesson.videoType || lesson.videoType === 'none';
            if (!hasConfiguredVideo && hasNoVideoType) {
              VIDEO_KEYS.forEach(function (key) {
                if (Object.prototype.hasOwnProperty.call(bundledLesson, key)) lesson[key] = bundledLesson[key];
              });
              upgraded = true;
            }
          });

          var seen = {};
          existing.lessons.forEach(function (l) { if (l && l.id) seen[l.id] = true; });
          defCh.lessons.forEach(function (defLesson) {
            if (!seen[defLesson.id]) {
              existing.lessons.push(JSON.parse(JSON.stringify(defLesson)));
              upgraded = true;
            }
          });
        }
      });

      copy.chapters.sort(function (a, b) { return (a.number || 0) - (b.number || 0); });
      return { curriculum: copy, upgraded: upgraded };
    },
    getCurriculum: function () {
      var c = readLS(LS.curriculum, null);
      if (c && c.chapters && c.chapters.length) {
        var res = this.normalizeCurriculum(c);
        if (res.upgraded) writeLS(LS.curriculum, res.curriculum);
        return res.curriculum;
      }
      return JSON.parse(JSON.stringify(DEFAULT_CURRICULUM));
    },
    saveCurriculum: async function (curr) {
      curr.lastUpdated = new Date().toISOString();
      writeLS(LS.curriculum, curr);
      emit('roverAcademySync', { collection: 'curriculum' });
      try {
        await window.db.collection('learning_content').doc('academy_curriculum').set(curr);
        AcademyCore._lastCloudSynced = true;
        AcademyCore._lastCloudError = '';
      } catch (e) {
        AcademyCore._lastCloudSynced = false;
        var isQuota = (window.RoverQuota && window.RoverQuota.isQuotaError(e)) || /quota|resource-exhausted|429/i.test(String(e && e.message || e || ''));
        AcademyCore._lastCloudError = isQuota
          ? 'Firestore daily write quota exceeded. Changes are kept locally until quota resets or billing is enabled.'
          : ((e && e.message) || 'Cloud sync failed (kept locally).');
        console.warn('Curriculum cloud save note (kept locally):', e);
      }
      return curr;
    },
    resetCurriculum: async function () {
      var prev = this.allLessons();
      for (var i = 0; i < prev.length; i++) {
        var l = prev[i].lesson;
        if (l && l.videoType && l.videoType !== 'none') {
          await this.removeLessonVideo(l);
        }
      }
      var fresh = JSON.parse(JSON.stringify(DEFAULT_CURRICULUM));
      var nowIso = new Date().toISOString();
      for (var c = 0; c < fresh.chapters.length; c++) {
        var ch = fresh.chapters[c];
        for (var j = 0; j < ch.lessons.length; j++) {
          var les = ch.lessons[j];
          await this.syncVideoDoc(les.id, ch.id, Object.assign({}, les, { videoUpdatedAt: nowIso }));
        }
      }
      return this.saveCurriculum(fresh);
    },
    getLesson: function (lessonId) {
      var curr = this.getCurriculum();
      for (var i = 0; i < curr.chapters.length; i++) {
        var ch = curr.chapters[i];
        for (var j = 0; j < ch.lessons.length; j++) {
          if (ch.lessons[j].id === lessonId) return { chapter: ch, lesson: ch.lessons[j], index: j };
        }
      }
      return null;
    },
    allLessons: function () {
      var out = [];
      this.getCurriculum().chapters.forEach(function (ch) {
        ch.lessons.forEach(function (l) { out.push({ chapter: ch, lesson: l }); });
      });
      return out;
    },
    updateLesson: async function (lessonId, patch) {
      var curr = this.getCurriculum();
      for (var i = 0; i < curr.chapters.length; i++) {
        var ch = curr.chapters[i];
        for (var j = 0; j < ch.lessons.length; j++) {
          if (ch.lessons[j].id === lessonId) {
            ch.lessons[j] = Object.assign({}, ch.lessons[j], patch);
            if (patch && Object.prototype.hasOwnProperty.call(patch, 'videoType')) {
              await this.syncVideoDoc(lessonId, ch.id, ch.lessons[j]);
            }
            return this.saveCurriculum(curr);
          }
        }
      }
      return null;
    },

    // ---------- settings (JustMarkets partner link etc.) ----------
    getSettings: function () {
      return Object.assign({}, DEFAULT_SETTINGS, readLS(LS.settings, {}));
    },
    saveSettings: async function (patch) {
      var next = Object.assign({}, this.getSettings(), patch, { updatedAt: new Date().toISOString() });
      writeLS(LS.settings, next);
      emit('roverAcademySync', { collection: 'settings' });
      try {
        await window.db.collection('learning_content').doc('academy_settings').set(next);
        AcademyCore._lastCloudSynced = true;
        AcademyCore._lastCloudError = '';
      } catch (e) {
        AcademyCore._lastCloudSynced = false;
        AcademyCore._lastCloudError = (e && e.message) || 'Settings cloud sync failed.';
        console.warn('Settings cloud save note (kept locally):', e);
      }
      return next;
    },

    // ---------- lesson progress ----------
    getProgressMap: function () { return readLS(LS.progress, {}); },
    getProgress: function (userId) {
      var map = this.getProgressMap();
      return map[userId] || { userId: userId, lessons: {}, updatedAt: null };
    },
    saveLessonProgress: async function (userId, lessonId, patch) {
      var map = this.getProgressMap();
      var prog = map[userId] || { userId: userId, lessons: {} };
      var lp = Object.assign({}, prog.lessons[lessonId], patch);
      // completion rule: watched + quiz passed
      lp.completed = !!(lp.watched && lp.quizPassed);
      if (lp.completed && !lp.completedAt) lp.completedAt = new Date().toISOString();
      prog.lessons[lessonId] = lp;
      prog.updatedAt = new Date().toISOString();
      map[userId] = prog;
      writeLS(LS.progress, map);
      emit('roverAcademySync', { collection: 'progress' });
      try {
        await window.db.collection('academy_progress').doc(userId).set(prog);
      } catch (e) { console.warn('Progress cloud save note (kept locally):', e); }
      return lp;
    },
    computeStats: function (userId) {
      var lessons = this.allLessons();
      var prog = this.getProgress(userId);
      var total = lessons.length, completed = 0, watched = 0, quizSum = 0, quizCount = 0;
      var chapters = {};
      lessons.forEach(function (item) {
        var lp = prog.lessons[item.lesson.id] || {};
        var chId = item.chapter.id;
        if (!chapters[chId]) chapters[chId] = { total: 0, completed: 0, number: item.chapter.number, title: item.chapter.title };
        chapters[chId].total++;
        if (lp.completed) { completed++; chapters[chId].completed++; }
        if (lp.watched) watched++;
        if (typeof lp.quizBest === 'number') { quizSum += lp.quizBest; quizCount++; }
      });
      return {
        total: total,
        completed: completed,
        watched: watched,
        percent: total ? Math.round((completed / total) * 100) : 0,
        quizAvg: quizCount ? Math.round(quizSum / quizCount) : 0,
        chapters: chapters
      };
    },

    // ---------- task submissions ----------
    getSubmissions: function () { return readLS(LS.submissions, []); },
    getSubmissionsForUser: function (userId) {
      return this.getSubmissions().filter(function (s) { return s.userId === userId; });
    },
    getSubmissionForLesson: function (userId, lessonId) {
      var list = this.getSubmissionsForUser(userId).filter(function (s) { return s.lessonId === lessonId; });
      list.sort(function (a, b) { return (b.submittedAt || '').localeCompare(a.submittedAt || ''); });
      return list[0] || null;
    },
    submitTask: async function (data) {
      var user = this.currentUser();
      if (!user) throw new Error('Please log in first.');
      var found = this.getLesson(data.lessonId);
      var sub = {
        id: uid('task'),
        userId: user.id,
        studentName: (user.firstName || '') + ' ' + (user.lastName || ''),
        accountNumber: user.accountNumber || '',
        lessonId: data.lessonId,
        lessonTitle: found ? found.lesson.title : data.lessonId,
        chapterNumber: found ? found.chapter.number : 0,
        text: (data.text || '').trim(),
        screenshot: data.screenshot || null,
        status: 'pending',
        feedback: '',
        submittedAt: new Date().toISOString(),
        reviewedAt: null
      };
      var list = this.getSubmissions();
      list.unshift(sub);
      writeLS(LS.submissions, list);
      emit('roverAcademySync', { collection: 'submissions' });
      try { await window.db.collection('academy_submissions').doc(sub.id).set(sub); }
      catch (e) { console.warn('Task submission cloud note (kept locally):', e); }
      return sub;
    },
    reviewSubmission: async function (id, status, feedback) {
      var list = this.getSubmissions();
      var target = null;
      list = list.map(function (s) {
        if (s.id === id) { target = Object.assign({}, s, { status: status, feedback: feedback || '', reviewedAt: new Date().toISOString() }); return target; }
        return s;
      });
      writeLS(LS.submissions, list);
      emit('roverAcademySync', { collection: 'submissions' });
      if (target) {
        try { await window.db.collection('academy_submissions').doc(id).update({ status: target.status, feedback: target.feedback, reviewedAt: target.reviewedAt }); }
        catch (e) { console.warn('Review cloud note (kept locally):', e); }
      }
      return target;
    },

    // ---------- trading journal ----------
    getJournal: function () { return readLS(LS.journal, []); },
    getJournalForUser: function (userId) {
      return this.getJournal().filter(function (j) { return j.userId === userId; })
        .sort(function (a, b) { return (a.weekEnding || '').localeCompare(b.weekEnding || ''); });
    },
    submitJournalEntry: async function (data) {
      var user = this.currentUser();
      if (!user) throw new Error('Please log in first.');
      var trades = Number(data.trades) || 0;
      var wins = Number(data.wins) || 0;
      var entry = {
        id: uid('jrnl'),
        userId: user.id,
        studentName: (user.firstName || '') + ' ' + (user.lastName || ''),
        accountNumber: user.accountNumber || '',
        weekEnding: data.weekEnding,
        balance: Number(data.balance) || 0,
        equity: Number(data.equity) || 0,
        trades: trades,
        wins: wins,
        losses: Math.max(0, trades - wins),
        winRate: trades ? Math.round((wins / trades) * 100) : 0,
        drawdown: Number(data.drawdown) || 0,
        notes: (data.notes || '').trim(),
        screenshot: data.screenshot || null,
        status: 'pending',
        feedback: '',
        submittedAt: new Date().toISOString(),
        reviewedAt: null
      };
      var list = this.getJournal();
      list.unshift(entry);
      writeLS(LS.journal, list);
      emit('roverAcademySync', { collection: 'journal' });
      try { await window.db.collection('trading_journal').doc(entry.id).set(entry); }
      catch (e) { console.warn('Journal cloud note (kept locally):', e); }
      return entry;
    },
    reviewJournalEntry: async function (id, status, feedback) {
      var list = this.getJournal();
      var target = null;
      list = list.map(function (j) {
        if (j.id === id) { target = Object.assign({}, j, { status: status, feedback: feedback || '', reviewedAt: new Date().toISOString() }); return target; }
        return j;
      });
      writeLS(LS.journal, list);
      emit('roverAcademySync', { collection: 'journal' });
      if (target) {
        try { await window.db.collection('trading_journal').doc(id).update({ status: target.status, feedback: target.feedback, reviewedAt: target.reviewedAt }); }
        catch (e) { console.warn('Journal review cloud note (kept locally):', e); }
      }
      return target;
    },

    // ---------- JustMarkets partner accounts ----------
    getPartnerAccounts: function () { return readLS(LS.partners, {}); },
    getPartnerAccount: function (userId) { return this.getPartnerAccounts()[userId] || null; },
    savePartnerAccount: async function (data) {
      var user = this.currentUser();
      if (!user) throw new Error('Please log in first.');
      var existing = this.getPartnerAccount(user.id) || {};
      var acc = Object.assign({}, existing, {
        userId: user.id,
        studentName: (user.firstName || '') + ' ' + (user.lastName || ''),
        roverAccount: user.accountNumber || '',
        platform: data.platform || existing.platform || 'MT5',
        jmLogin: String(data.jmLogin || existing.jmLogin || '').trim(),
        jmServer: String(data.jmServer || existing.jmServer || '').trim(),
        startingBalance: Number(data.startingBalance || existing.startingBalance) || 0,
        currency: data.currency || existing.currency || 'USD',
        status: 'pending',
        feedback: '',
        submittedAt: new Date().toISOString(),
        reviewedAt: null
      });
      var map = this.getPartnerAccounts();
      map[user.id] = acc;
      writeLS(LS.partners, map);
      emit('roverAcademySync', { collection: 'partners' });
      try { await window.db.collection('partner_accounts').doc(user.id).set(acc); }
      catch (e) { console.warn('Partner account cloud note (kept locally):', e); }
      return acc;
    },
    reviewPartnerAccount: async function (userId, status, feedback) {
      var map = this.getPartnerAccounts();
      var target = map[userId];
      if (!target) return null;
      target = Object.assign({}, target, { status: status, feedback: feedback || '', reviewedAt: new Date().toISOString() });
      map[userId] = target;
      writeLS(LS.partners, map);
      emit('roverAcademySync', { collection: 'partners' });
      try { await window.db.collection('partner_accounts').doc(userId).update({ status: target.status, feedback: target.feedback, reviewedAt: target.reviewedAt }); }
      catch (e) { console.warn('Partner review cloud note (kept locally):', e); }
      return target;
    },

    // ---------- video media (Firestore synced + IndexedDB cache) ----------
    syncVideoDoc: async function (lessonId, chapterId, meta) {
      if (!window.db || !lessonId) return;
      try {
        var payload = {
          id: lessonId,
          lessonId: lessonId,
          chapterId: chapterId || '',
          videoType: (meta && meta.videoType) || 'none',
          videoUrl: (meta && meta.videoUrl) || '',
          videoPath: (meta && meta.videoPath) || '',
          videoKey: (meta && meta.videoKey) || '',
          videoDocId: (meta && meta.videoDocId) || '',
          videoName: (meta && meta.videoName) || '',
          videoSize: Number(meta && meta.videoSize) || 0,
          videoMimeType: (meta && meta.videoMimeType) || '',
          videoChunkCount: Number(meta && meta.videoChunkCount) || 0,
          videoRemoved: !!(meta && meta.videoRemoved),
          updatedAt: (meta && meta.videoUpdatedAt) || new Date().toISOString()
        };
        await window.db.collection('academy_videos').doc(lessonId).set(payload);
      } catch (e) {
        console.warn('Video metadata Firestore sync note:', e);
      }
    },
    // Upload: tries Firebase Storage when authenticated, otherwise uploads chunked payload directly to Firestore.
    uploadLessonVideo: async function (file, lessonId, onProgress) {
      var isVideo = file && (/^video\//.test(file.type) || /\.(mp4|webm|mov|m4v|ogg|mkv)$/i.test(file.name || ''));
      if (!isVideo) throw new Error('Please choose a video file (MP4/WebM).');
      var found = this.getLesson(lessonId);
      var chapterId = found && found.chapter ? found.chapter.id : '';
      var nowIso = new Date().toISOString();
      var safeName = file.name.replace(/[^\w.\-]+/g, '_');
      var path = 'academy/videos/' + lessonId + '/' + Date.now() + '_' + safeName;

      // Try Firebase Storage only if Storage is available AND Firebase Auth session exists
      if (window.RoverStorage && window.RoverStorage.available() && window.auth && window.auth.currentUser) {
        try {
          var res = await window.RoverStorage.uploadVideo(file, path, function (p) {
            if (onProgress) onProgress(Math.min(0.95, p * 0.95));
          });
          var storageMeta = {
            videoType: 'storage',
            videoUrl: res.url,
            videoPath: res.path,
            videoKey: '',
            videoDocId: '',
            videoName: file.name,
            videoSize: file.size,
            videoMimeType: file.type || 'video/mp4',
            videoChunkCount: 0,
            videoUpdatedAt: nowIso
          };
          await this.syncVideoDoc(lessonId, chapterId, storageMeta);
          if (onProgress) onProgress(1);
          return storageMeta;
        } catch (e) {
          console.warn('Firebase Storage upload skipped/failed — syncing video to Firestore instead:', e);
        }
      }

      // Firestore chunked upload (works for all signed-in admins & syncs across all devices)
      var MAX_BYTES = 50 * 1024 * 1024;
      if (file.size > MAX_BYTES) {
        throw new Error('Video is larger than 50 MB for Firestore sync. Compress it under 50 MB or paste a YouTube / direct video URL.');
      }

      if (window.db) {
        var CHUNK_BYTES = 360000; // multiple of 3 for clean base64 encoding (~480 KB per Firestore doc)
        var videoDocId = 'vid_' + lessonId + '_' + Date.now();
        var totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_BYTES));
        var mimeType = file.type || 'video/mp4';

        function bufferToBase64(buf) {
          var bytes = new Uint8Array(buf);
          var binary = '';
          var step = 0x8000;
          for (var offset = 0; offset < bytes.length; offset += step) {
            binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + step));
          }
          return btoa(binary);
        }

        if (onProgress) onProgress(0.03);
        var uploadedChunks = 0;
        var BATCH = 4;
        var videoDocRef = window.db.collection('academy_videos').doc(videoDocId);
        var chunksColRef = videoDocRef.collection('chunks');

        for (var start = 0; start < totalChunks; start += BATCH) {
          var batchPromises = [];
          for (var idx = start; idx < Math.min(totalChunks, start + BATCH); idx++) {
            (function (chunkIdx) {
              var byteStart = chunkIdx * CHUNK_BYTES;
              var byteEnd = Math.min(file.size, byteStart + CHUNK_BYTES);
              var slice = file.slice(byteStart, byteEnd);
              var p = slice.arrayBuffer().then(function (buf) {
                var b64 = bufferToBase64(buf);
                return chunksColRef.doc('chunk_' + chunkIdx).set({
                  index: chunkIdx,
                  data: b64,
                  bytes: buf.byteLength
                });
              }).then(function () {
                uploadedChunks++;
                if (onProgress) onProgress(0.05 + 0.85 * (uploadedChunks / totalChunks));
              });
              batchPromises.push(p);
            })(idx);
          }
          await Promise.all(batchPromises);
        }

        var fsMeta = {
          videoType: 'firestore',
          videoUrl: '',
          videoPath: '',
          videoKey: videoDocId,
          videoDocId: videoDocId,
          videoName: file.name,
          videoSize: file.size,
          videoMimeType: mimeType,
          videoChunkCount: totalChunks,
          videoUpdatedAt: nowIso
        };

        await videoDocRef.set({
          id: videoDocId,
          lessonId: lessonId,
          chapterId: chapterId,
          videoType: 'firestore',
          videoDocId: videoDocId,
          videoName: file.name,
          videoSize: file.size,
          videoMimeType: mimeType,
          videoChunkCount: totalChunks,
          updatedAt: nowIso
        });
        await this.syncVideoDoc(lessonId, chapterId, fsMeta);

        try { await idbPut(videoDocId, file); } catch (e) {}
        if (onProgress) onProgress(1);
        return fsMeta;
      }

      // Offline fallback when Firestore is unavailable
      var key = 'vid_' + lessonId + '_' + Date.now();
      await idbPut(key, file);
      if (onProgress) onProgress(1);
      return {
        videoType: 'local',
        videoUrl: '',
        videoPath: '',
        videoKey: key,
        videoDocId: '',
        videoName: file.name,
        videoSize: file.size,
        videoMimeType: file.type || 'video/mp4',
        videoChunkCount: 0,
        videoUpdatedAt: nowIso
      };
    },
    removeLessonVideo: async function (lesson) {
      if (!lesson) return;
      try {
        if (lesson.videoType === 'storage' && lesson.videoPath && window.RoverStorage) await window.RoverStorage.remove(lesson.videoPath);
        if (lesson.videoType === 'local' && lesson.videoKey) await idbDelete(lesson.videoKey);
        if (lesson.videoType === 'firestore') {
          var cacheKey = lesson.videoDocId || lesson.videoKey;
          if (cacheKey) await idbDelete(cacheKey).catch(function () {});
          if (window.db && lesson.videoDocId) {
            var vRef = window.db.collection('academy_videos').doc(lesson.videoDocId);
            var cRef = vRef.collection('chunks');
            var count = Number(lesson.videoChunkCount) || 0;
            if (count > 0) {
              for (var s = 0; s < count; s += 6) {
                var dels = [];
                for (var k = s; k < Math.min(count, s + 6); k++) {
                  dels.push(cRef.doc('chunk_' + k).delete().catch(function () {}));
                }
                await Promise.all(dels);
              }
            }
            await vRef.delete().catch(function () {});
          }
        }
      } catch (e) { console.warn('Video cleanup note:', e); }
    },
    invalidateVideoCache: async function (lesson) {
      if (!lesson) return;
      var keys = [lesson.videoDocId, lesson.videoKey].filter(Boolean);
      for (var i = 0; i < keys.length; i++) {
        try { await idbDelete(keys[i]); } catch (e) {}
      }
    },
    resolveCloudFallback: async function (lesson, onProgress) {
      if (!lesson || !lesson.id || !window.db) return null;
      try {
        var snap = await window.db.collection('academy_videos').doc(lesson.id).get();
        if (!snap || !snap.exists()) return null;
        var v = snap.data();
        if (!v || !v.videoType || v.videoType === 'none') return null;
        if (v.videoType === 'local') return null;
        var sameAsCurrent = (v.videoType === lesson.videoType) &&
          ((v.videoDocId || '') === (lesson.videoDocId || '')) &&
          ((v.videoUrl || '') === (lesson.videoUrl || ''));
        if (sameAsCurrent && lesson.videoType !== 'firestore') return null;
        var merged = Object.assign({}, lesson, {
          videoType: v.videoType,
          videoUrl: v.videoUrl || '',
          videoPath: v.videoPath || '',
          videoKey: v.videoKey || '',
          videoDocId: v.videoDocId || '',
          videoName: v.videoName || '',
          videoSize: Number(v.videoSize) || 0,
          videoMimeType: v.videoMimeType || '',
          videoChunkCount: Number(v.videoChunkCount) || 0,
          videoUpdatedAt: v.updatedAt || lesson.videoUpdatedAt || ''
        });
        try {
          var curr = this.getCurriculum();
          var updated = false;
          curr.chapters.forEach(function (ch) {
            ch.lessons.forEach(function (l, idx) {
              if (l.id === lesson.id) { ch.lessons[idx] = merged; updated = true; }
            });
          });
          if (updated) {
            writeLS(LS.curriculum, curr);
            emit('roverAcademySync', { collection: 'curriculum', source: 'video-fallback' });
          }
        } catch (e) {}
        return await this.resolveVideo(merged, onProgress);
      } catch (e) {
        console.warn('Cloud video fallback note:', e);
        return null;
      }
    },
    // Resolve a playable source for a lesson. Returns { kind, src } or null.
    resolveVideo: async function (lesson, onProgress) {
      if (!lesson || !lesson.videoType || lesson.videoType === 'none') return null;
      if (lesson.videoType === 'youtube') {
        var id = youtubeId(lesson.videoUrl);
        return id ? { kind: 'youtube', src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0' } : null;
      }
      if (lesson.videoType === 'storage' || lesson.videoType === 'url') {
        if (!lesson.videoUrl) return null;
        var rawUrl = String(lesson.videoUrl).trim();
        // Resolve relative / repo-local video URLs across both Vite dev/build (public/ served at /)
        // and GitHub Pages subpath hosting (/Rover-Trading-Update/ where assets may live at videos/ or public/videos/).
        if (lesson.videoType === 'url' && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl) && rawUrl.indexOf('//') !== 0) {
          var cleanRel = rawUrl.replace(/^\/+/, '');
          var candidates = [];
          if (cleanRel.indexOf('public/') === 0) {
            candidates.push(cleanRel, cleanRel.replace(/^public\//, ''), '/' + cleanRel.replace(/^public\//, ''));
          } else {
            candidates.push(cleanRel, 'public/' + cleanRel, '/' + cleanRel);
          }
          if (typeof fetch === 'function') {
            for (var cIdx = 0; cIdx < candidates.length; cIdx++) {
              try {
                var headRes = await fetch(candidates[cIdx], { method: 'HEAD' });
                if (headRes && headRes.ok) {
                  return { kind: 'file', src: candidates[cIdx] };
                }
              } catch (e) {}
            }
          }
          return { kind: 'file', src: candidates[0] };
        }
        return { kind: 'file', src: rawUrl };
      }
      if (lesson.videoType === 'firestore') {
        var docId = lesson.videoDocId || lesson.videoKey;
        var chunkCount = Number(lesson.videoChunkCount) || 0;
        var mimeType = lesson.videoMimeType || 'video/mp4';

        // If metadata is incomplete locally, query single-doc metadata first (uses SDK + REST fallback)
        if ((!docId || chunkCount <= 0) && window.db) {
          try {
            var metaSnap = await window.db.collection('academy_videos').doc(docId || lesson.id).get();
            if ((!metaSnap || !metaSnap.exists()) && docId && docId !== lesson.id) {
              metaSnap = await window.db.collection('academy_videos').doc(lesson.id).get();
            }
            if (metaSnap && metaSnap.exists()) {
              var m = metaSnap.data() || {};
              if (m.videoType && m.videoType !== 'firestore' && m.videoType !== 'none') {
                return await this.resolveVideo(Object.assign({}, lesson, m), onProgress);
              }
              docId = m.videoDocId || m.videoKey || docId;
              chunkCount = Number(m.videoChunkCount) || chunkCount;
              mimeType = m.videoMimeType || mimeType;
            }
          } catch (e) { console.warn('Video metadata fetch note:', e); }
        }

        if (!docId) return null;
        try {
          var cached = await idbGet(docId);
          if (cached && cached.size > 0) {
            return { kind: 'file', src: URL.createObjectURL(cached), firestoreSynced: true, isObjectUrl: true, docId: docId };
          }
          if (cached && cached.size === 0) {
            await idbDelete(docId).catch(function () {});
          }
        } catch (e) {}

        if (!window.db) return null;
        try {
          var cRef = window.db.collection('academy_videos').doc(docId).collection('chunks');
          var orderedChunks = [];

          var fetchChunkWithRetry = async function (ci) {
            var lastErr;
            for (var attempt = 0; attempt < 3; attempt++) {
              try {
                var snap = await cRef.doc('chunk_' + ci).get();
                if (snap && snap.exists() && snap.data() && snap.data().data) {
                  return snap.data().data;
                }
              } catch (err) {
                lastErr = err;
              }
              if (attempt < 2) {
                await new Promise(function (r) { setTimeout(r, 250 * (attempt + 1)); });
              }
            }
            if (lastErr) throw lastErr;
            return null;
          };

          if (chunkCount > 0) {
            var loadedCount = 0;
            if (onProgress) onProgress(0, chunkCount);
            for (var start = 0; start < chunkCount; start += 6) {
              var gets = [];
              for (var idx = start; idx < Math.min(chunkCount, start + 6); idx++) {
                (function (ci) {
                  gets.push(fetchChunkWithRetry(ci).then(function (data) {
                    orderedChunks[ci] = data;
                    loadedCount++;
                    if (onProgress) onProgress(loadedCount, chunkCount);
                  }));
                })(idx);
              }
              await Promise.all(gets);
            }
          } else {
            var allSnap = await cRef.get();
            var list = [];
            allSnap.forEach(function (d) { list.push(d.data()); });
            list.sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
            orderedChunks = list.map(function (c) { return c.data; });
          }

          if (!orderedChunks.length) return null;
          var expectedCount = chunkCount > 0 ? chunkCount : orderedChunks.length;
          var parts = [];
          for (var p = 0; p < expectedCount; p++) {
            var b64 = orderedChunks[p];
            if (!b64) {
              throw new Error('Missing video chunk ' + p + ' of ' + expectedCount);
            }
            var bin = atob(b64);
            var bytes = new Uint8Array(bin.length);
            for (var bi = 0; bi < bin.length; bi++) bytes[bi] = bin.charCodeAt(bi);
            parts.push(bytes);
          }
          if (!parts.length) return null;
          var blob = new Blob(parts, { type: mimeType });
          if (!blob.size) return null;
          try { await idbPut(docId, blob); } catch (e) {}
          return { kind: 'file', src: URL.createObjectURL(blob), firestoreSynced: true, isObjectUrl: true, docId: docId };
        } catch (e) {
          console.warn('Firestore video load note:', e);
        }
        return null;
      }
      if (lesson.videoType === 'local' && lesson.videoKey) {
        try {
          var localBlob = await idbGet(lesson.videoKey);
          if (localBlob && localBlob.size > 0) {
            return { kind: 'file', src: URL.createObjectURL(localBlob), localOnly: true, isObjectUrl: true };
          }
        } catch (e) { console.warn('Local video read note:', e); }
        return await this.resolveCloudFallback(lesson, onProgress);
      }
      return null;
    },

    // ---------- misc ----------
    statusBadge: function (status) {
      var map = {
        pending: { label: 'Pending review', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
        approved: { label: 'Approved', color: '#a3e635', bg: 'rgba(163,230,53,0.12)' },
        linked: { label: 'Linked ✓', color: '#a3e635', bg: 'rgba(163,230,53,0.12)' },
        revision: { label: 'Needs revision', color: '#ff7777', bg: 'rgba(255,119,119,0.12)' },
        rejected: { label: 'Rejected', color: '#ff7777', bg: 'rgba(255,119,119,0.12)' }
      };
      var m = map[status] || map.pending;
      return '<span style="display:inline-block;font-size:11px;font-weight:700;color:' + m.color + ';background:' + m.bg + ';border:1px solid ' + m.color + '33;padding:3px 10px;border-radius:20px;white-space:nowrap;">' + m.label + '</span>';
    }
  };

  window.AcademyCore = AcademyCore;

  // ----------------------------------------------------------
  // Background cloud sync (non-blocking, with one-shot REST fallback)
  // ----------------------------------------------------------
  function applyCloudCurriculumDoc(data) {
    if (!data || !data.chapters) return;
    var res = AcademyCore.normalizeCurriculum(data);
    writeLS(LS.curriculum, res.curriculum);
    emit('roverAcademySync', { collection: 'curriculum' });
  }

  function applyCloudVideosSnap(snap) {
    if (!snap) return;
    var bundledVideoLessons = {};
    AcademyCore.DEFAULT_CURRICULUM.chapters.forEach(function (chapter) {
      chapter.lessons.forEach(function (lesson) {
        if (lesson && lesson.videoType === 'url' && lesson.videoUrl) bundledVideoLessons[lesson.id] = true;
      });
    });
    var byLesson = {};
    snap.forEach(function (d) {
      var v = d.data();
      if (v && v.lessonId && d.id === v.lessonId) {
        // An empty legacy video record (not explicitly removed) should not hide a bundled lesson asset.
        if (bundledVideoLessons[v.lessonId] && (v.videoType || 'none') === 'none' &&
            v.videoRemoved !== true &&
            !(v.videoUrl || v.videoPath || v.videoKey || v.videoDocId)) return;
        byLesson[v.lessonId] = v;
      }
    });
    var lessonIds = Object.keys(byLesson);
    if (!lessonIds.length) return;
    var curr = AcademyCore.getCurriculum();
    var changed = false;
    curr.chapters.forEach(function (ch) {
      ch.lessons.forEach(function (l) {
        var v = byLesson[l.id];
        if (!v) return;
        var same = (l.videoType || 'none') === (v.videoType || 'none') &&
          (l.videoUrl || '') === (v.videoUrl || '') &&
          (l.videoDocId || '') === (v.videoDocId || '') &&
          (l.videoKey || '') === (v.videoKey || '') &&
          (Number(l.videoChunkCount) || 0) === (Number(v.videoChunkCount) || 0) &&
          (!!l.videoRemoved) === (v.videoRemoved === true) &&
          (l.videoUpdatedAt || '') === (v.updatedAt || '');
        if (!same) {
          l.videoType = v.videoType || 'none';
          l.videoUrl = v.videoUrl || '';
          l.videoPath = v.videoPath || '';
          l.videoKey = v.videoKey || '';
          l.videoDocId = v.videoDocId || '';
          l.videoName = v.videoName || '';
          l.videoSize = Number(v.videoSize) || 0;
          l.videoMimeType = v.videoMimeType || '';
          l.videoChunkCount = Number(v.videoChunkCount) || 0;
          l.videoRemoved = v.videoRemoved === true;
          l.videoUpdatedAt = v.updatedAt || '';
          changed = true;
        }
      });
    });
    if (changed) {
      writeLS(LS.curriculum, curr);
      emit('roverAcademySync', { collection: 'curriculum', source: 'videos' });
    }
  }

  function startSync() {
    if (!window.db) return;
    try {
      var currRef = window.db.collection('learning_content').doc('academy_curriculum');
      var videosRef = window.db.collection('academy_videos');
      var settingsRef = window.db.collection('learning_content').doc('academy_settings');
      var progressRef = window.db.collection('academy_progress');
      var subsRef = window.db.collection('academy_submissions');
      var journalRef = window.db.collection('trading_journal');
      var partnersRef = window.db.collection('partner_accounts');

      var handleCurrDoc = function (d) {
        if (d && d.exists()) applyCloudCurriculumDoc(d.data());
      };
      var handleSettingsDoc = function (d) {
        if (d && d.exists()) {
          writeLS(LS.settings, d.data());
          emit('roverAcademySync', { collection: 'settings' });
        }
      };
      var handleProgressSnap = function (snap) {
        if (!snap) return;
        var map = {};
        snap.forEach(function (d) { map[d.id] = Object.assign({ userId: d.id }, d.data()); });
        if (Object.keys(map).length) {
          writeLS(LS.progress, map);
          emit('roverAcademySync', { collection: 'progress' });
        }
      };
      var handleSubsSnap = function (snap) {
        if (!snap) return;
        var list = [];
        snap.forEach(function (d) { list.push(Object.assign({ id: d.id }, d.data())); });
        list.sort(function (a, b) { return (b.submittedAt || '').localeCompare(a.submittedAt || ''); });
        writeLS(LS.submissions, list);
        emit('roverAcademySync', { collection: 'submissions' });
      };
      var handleJournalSnap = function (snap) {
        if (!snap) return;
        var list = [];
        snap.forEach(function (d) { list.push(Object.assign({ id: d.id }, d.data())); });
        list.sort(function (a, b) { return (b.submittedAt || '').localeCompare(a.submittedAt || ''); });
        writeLS(LS.journal, list);
        emit('roverAcademySync', { collection: 'journal' });
      };
      var handlePartnersSnap = function (snap) {
        if (!snap) return;
        var map = {};
        snap.forEach(function (d) { map[d.id] = Object.assign({ userId: d.id }, d.data()); });
        writeLS(LS.partners, map);
        emit('roverAcademySync', { collection: 'partners' });
      };

      // Immediate one-shot reads (use REST fallback automatically if WebChannel is blocked on GitHub Pages / Edge)
      currRef.get().then(handleCurrDoc).catch(function () {});
      videosRef.get().then(applyCloudVideosSnap).catch(function () {});

      // Real-time listeners (strictly read-only — never write inside onSnapshot) with REST .get() fallbacks
      currRef.onSnapshot(handleCurrDoc, function (err) {
        console.warn('Academy curriculum sync note:', err && err.message);
        currRef.get().then(handleCurrDoc).catch(function () {});
      });

      videosRef.onSnapshot(applyCloudVideosSnap, function (err) {
        console.warn('Academy videos sync note:', err && err.message);
        videosRef.get().then(applyCloudVideosSnap).catch(function () {});
      });

      settingsRef.onSnapshot(handleSettingsDoc, function (err) {
        console.warn('Academy settings sync note:', err && err.message);
        settingsRef.get().then(handleSettingsDoc).catch(function () {});
      });

      progressRef.onSnapshot(handleProgressSnap, function (err) {
        console.warn('Academy progress sync note:', err && err.message);
        progressRef.get().then(handleProgressSnap).catch(function () {});
      });

      subsRef.onSnapshot(handleSubsSnap, function (err) {
        console.warn('Academy submissions sync note:', err && err.message);
        subsRef.get().then(handleSubsSnap).catch(function () {});
      });

      journalRef.onSnapshot(handleJournalSnap, function (err) {
        console.warn('Trading journal sync note:', err && err.message);
        journalRef.get().then(handleJournalSnap).catch(function () {});
      });

      partnersRef.onSnapshot(handlePartnersSnap, function (err) {
        console.warn('Partner accounts sync note:', err && err.message);
        partnersRef.get().then(handlePartnersSnap).catch(function () {});
      });
    } catch (e) {
      console.warn('Academy cloud sync unavailable — running in local mode:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(startSync, 20); });
  } else {
    setTimeout(startSync, 20);
  }
})();
