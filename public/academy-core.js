// ==========================================================
// ROVER TRADING — VIDEO ACADEMY CORE (shared data layer)
// Loaded after firebase.js on academy.html, dashboard.html, admin.html
// Handles: curriculum, lesson progress, quizzes, task submissions,
//          demo trading journal, JustMarkets partner linking, media.
// Cloud: Firestore (via window.db) with localStorage mirror fallback.
// Videos: Firebase Storage when available, IndexedDB device fallback.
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
  // 4 chapters x 5 lessons (20 lessons). Admin can edit everything in the portal.
  // videoType: 'none' | 'url' | 'youtube' | 'storage' | 'local'
  // ----------------------------------------------------------
  var DEFAULT_CURRICULUM = {
    id: 'academy_curriculum',
    version: 2,
    title: 'Rover Trading Video Academy',
    subtitle: 'Structured video lessons, quizzes & practical tasks by Lethabo Loate',
    passMark: 60,
    lastUpdated: null,
    chapters: [
      {
        id: 'ch1', number: 1,
        title: 'Market Structure & Candlestick Foundations',
        summary: 'Read price like a language: candle anatomy, structural breaks and the four phases of the price cycle.',
        lessons: [
          {
            id: 'l1_1', title: 'Candlestick Anatomy — Reading the Battle Between Buyers & Sellers',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Bodies, wicks and displacement: what each candle tells you about institutional participation.',
            notes: '<h3>What a candle really shows</h3><p>Every candlestick records the struggle between buyers (bids) and sellers (asks) over one timeframe.</p><ul><li><strong>Body:</strong> open → close. Green/bullish means close &gt; open; red/bearish means close &lt; open.</li><li><strong>Wicks:</strong> rejection. A long upper wick = aggressive selling at resistance. A long lower wick = buyers absorbing supply at support.</li><li><strong>Displacement:</strong> a large-body candle signals significant institutional volume moving price toward liquidity.</li></ul><h3>Practical habit</h3><p>Before every session, open the Daily chart and describe the last 5 candles out loud: who won, who was rejected, and where.</p>',
            quiz: [
              { q: 'A long lower wick on a candle most often signals…', options: ['Buyers absorbing supply and rejecting lower prices', 'Sellers in full control of the session', 'The market is closed', 'A guaranteed reversal'], answer: 0, explain: 'The lower wick shows price traded down but buyers pushed it back up before the close — absorption/rejection.' },
              { q: 'A bullish candle closes…', options: ['Below its open', 'Above its open', 'Exactly at its open', 'At its low'], answer: 1, explain: 'Bullish = close > open. The body shows buyers won the session.' },
              { q: 'A large-body displacement candle usually indicates…', options: ['Low participation and noise', 'Significant institutional volume moving price', 'A broker error', 'Time to always enter immediately'], answer: 1, explain: 'Displacement is the footprint of large participants aggressively repricing the market.' }
            ],
            task: { title: 'Candle Annotation Drill', instructions: 'Open any liquid market (e.g. EURUSD or US30) on the 1H chart. Screenshot a section and annotate 5 candles: label the body, upper/lower wicks, and circle any displacement candle. Add one sentence per candle explaining who won the session.', requireScreenshot: true }
          },
          {
            id: 'l1_2', title: 'Market Structure — HH/HL, Break of Structure & Change of Character',
            duration: 15, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Identify trend direction objectively and spot the first signs of reversal before the crowd.',
            notes: '<h3>Structure is your map</h3><ul><li><strong>Bullish:</strong> consecutive Higher Highs (HH) and Higher Lows (HL). The trend is intact until the most recent HL is broken with a <em>body close</em>.</li><li><strong>Bearish:</strong> consecutive Lower Lows (LL) and Lower Highs (LH).</li><li><strong>BOS (Break of Structure):</strong> price breaks the prior structural high/low in the direction of the trend — continuation.</li><li><strong>CHoCH (Change of Character):</strong> the first structural break against the trend — early reversal warning.</li></ul><p>Wicks through a level are not breaks. Wait for the body close.</p>',
            quiz: [
              { q: 'A bullish trend is defined by…', options: ['Lower lows and lower highs', 'Higher highs and higher lows', 'Random swings', 'Equal highs only'], answer: 1, explain: 'HH + HL sequences define bullish structure.' },
              { q: 'The bullish trend remains intact until…', options: ['Any wick dips below a low', 'The most recent Higher Low is broken with a body close', 'Three red candles appear', 'The RSI is above 70'], answer: 1, explain: 'Only a decisive body close beyond the last HL invalidates the structure.' },
              { q: 'A Change of Character (CHoCH) is…', options: ['A continuation signal', 'The first structural indication the trend may be reversing', 'A candlestick pattern', 'A type of order'], answer: 1, explain: 'CHoCH is the first break against the prevailing trend — momentum is shifting.' }
            ],
            task: { title: 'Structure Mapping Exercise', instructions: 'On a 1H chart, mark the recent swing points (HH/HL or LH/LL). Label one Break of Structure (BOS) and one Change of Character (CHoCH). Screenshot the annotated chart and write 2–3 sentences explaining why you labelled each break.', requireScreenshot: true }
          },
          {
            id: 'l1_3', title: 'The Four Phases of the Price Cycle',
            duration: 10, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Expansion, retracement, consolidation, reversal — know which phase you are trading in.',
            notes: '<h3>Price moves in cycles</h3><ol><li><strong>Expansion:</strong> impulsive displacement in the trend direction.</li><li><strong>Retracement:</strong> price pulls back to rebalance — this is where professionals prepare entries.</li><li><strong>Consolidation:</strong> balance/range; both sides agree on price temporarily. Liquidity builds above and below.</li><li><strong>Reversal:</strong> structure shifts (CHoCH → BOS against the old trend).</li></ol><p>Most losing trades come from entering during expansion (chasing) instead of waiting for the retracement.</p>',
            quiz: [
              { q: 'Which phase offers the professional entry preparation window?', options: ['Expansion — chase the move', 'Retracement — wait for price to come back', 'Any phase, it does not matter', 'Only consolidation'], answer: 1, explain: 'Retracements let you enter at refined zones with tight invalidation instead of chasing.' },
              { q: 'During consolidation, liquidity typically…', options: ['Disappears completely', 'Builds above and below the range', 'Only builds above', 'Moves to another broker'], answer: 1, explain: 'Stops cluster above range highs and below range lows — future fuel for the next expansion.' },
              { q: 'Entering during expansion usually means…', options: ['The best risk-to-reward', 'Chasing price with poor invalidation placement', 'Guaranteed profit', 'Lower spreads'], answer: 1, explain: 'Chasing expansion forces wide stops and poor R:R — the classic retail mistake.' }
            ],
            task: { title: 'Cycle Phase Hunt', instructions: 'On a Daily or 4H chart find one clear example of each phase: expansion, retracement, consolidation and reversal. Screenshot the chart with all four phases labelled, and note which phase the market is in RIGHT NOW.', requireScreenshot: true }
          },
          {
            id: 'l1_4', title: 'Support & Resistance — Drawing Levels That Repeat',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Structural levels, retests and the discipline of waiting for price to come back to you.',
            notes: '<h3>What is a level?</h3><ul><li><strong>Support:</strong> a price zone where demand has historically absorbed selling. <strong>Resistance:</strong> where supply has historically absorbed buying.</li><li>Levels are drawn from <strong>multiple touching swing points</strong>, not from single wicks — the more touches, the stronger the level.</li><li>A level only earns your attention once price <strong>retests</strong> it. Markets return to levels repeatedly; banks do not leave money on tables.</li></ul><h3>Retest discipline</h3><ul><li>Never pre-place orders on a level — wait for price to return and <em>react</em> (bounce, break, or sweep).</li><li>A level strengthens with each retest, and with structure alignment (BOS, order block or FVG overlap).</li></ul>',
            quiz: [
              { q: 'A strong support/resistance level is drawn from…', options: ['A single wick touch', 'Multiple touching swing points', 'The day\'s open price', 'The spread size'], answer: 1, explain: 'Repeated touches prove the market respects that zone — one touch is just a coincidence.' },
              { q: 'Before trading a level, you should…', options: ['Place pending orders immediately', 'Wait for price to return and react at the level', 'Wait for a news event', 'Skip the chart'], answer: 1, explain: 'Price must return and react — a level without a retest is just a guess.' },
              { q: 'The strongest levels usually…', options: ['Have no history', 'Overlap structure, liquidity and imbalance', 'Only appear on 1M charts', 'Are drawn from news headlines'], answer: 1, explain: 'Convergence of structure, liquidity and imbalance makes a level magnetic for price.' }
            ],
            task: { title: 'Level Mapping', instructions: 'On a 1H or 4H chart, draw 3 support and 3 resistance levels from multiple touching swing points. Mark which levels have already been retested. Screenshot the chart, and state which level you would trade next and why.', requireScreenshot: true }
          },
          {
            id: 'l1_5', title: 'Higher-Timeframe Context — The Direction That Governs Every Trade',
            duration: 14, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Top-down analysis: how the Daily and 4H bias filters every lower-timeframe setup.',
            notes: '<h3>Top-down workflow</h3><ol><li>Start on the <strong>Daily</strong>: direction, major liquidity pools and key levels.</li><li>Drop to the <strong>4H</strong>: where is price within that bias right now — expansion, retracement or consolidation?</li><li>Only then go to the <strong>1H/15M</strong> to find checklist setups <em>with</em> the HTF bias.</li></ol><h3>Why context beats signal</h3><ul><li>A perfect LTF setup against the HTF bias is still a losing trade.</li><li>The bias is your filter: aligned = tradeable setups; against = no trade or expert fade only.</li><li>Write the HTF bias into your pre-market plan every single day.</li></ul>',
            quiz: [
              { q: 'Which timeframe should you analyse FIRST?', options: ['The 1M chart', 'The Daily chart', 'The 5M chart', 'Any chart is fine'], answer: 1, explain: 'Daily context sets the bias that every lower-timeframe setup must obey.' },
              { q: 'An excellent 15M setup against the Daily bias is…', options: ['Always a winner', 'A trade to skip until the bias aligns', 'A signal to trade bigger', 'Irrelevant to the plan'], answer: 1, explain: 'Bias filters setups: fighting the HTF direction is fighting the odds.' },
              { q: 'The HTF bias belongs in…', options: ['Your pre-market plan', 'Only your broker notes', 'Your emotional log', 'Nowhere — it is optional'], answer: 0, explain: 'Bias is written down daily so decisions in the session stay objective.' }
            ],
            task: { title: 'Context Filter Drill', instructions: 'Take 3 setups from the last 3 days on your demo (or reconstruct them from screenshots). Label the Daily bias for each and state whether the setup passed or failed the HTF filter, and what happened next. Screenshot the charts with bias annotations.', requireScreenshot: true }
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
            id: 'l2_4', title: 'Trendlines & Channels — Maps of Supply and Demand',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Draw trendlines that actually mean something: swing connections, retests and channel breaks.',
            notes: '<h3>What a trendline is</h3><ul><li>A trendline connects <strong>multiple swing highs or lows</strong> on the same timeframe — it is a visual representation of a supply or demand slope.</li><li>Connect swing <strong>closes</strong>, not wicks, unless price reacted from the wick.</li><li>A trendline is only valid after <strong>two touches</strong>; a third successful retest confirms it.</li></ul><h3>Trading with trendlines</h3><ul><li>In an uptrend, the trendline (demand) acts as support — buy retests that hold with LTF confirmation.</li><li>A clean <strong>body close</strong> through the line signals slope failure — the channel is broken.</li><li>Channels show where expansion is exhausting: the upper channel line = the target zone for longs.</li></ul>',
            quiz: [
              { q: 'A trendline connects…', options: ['Random candles of any colour', 'Multiple swing highs or lows of the same timeframe', 'The high and low of one candle', 'Only the closes of green candles'], answer: 1, explain: 'Swing-point connections show the slope of supply or demand over time.' },
              { q: 'A trendline is treated as confirmed after…', options: ['One touch', 'Two touches (a third retest strengthens it)', 'Five wick touches', 'A news event'], answer: 1, explain: 'Two connections prove market respect; the third retest is the confirmation test.' },
              { q: 'A trendline break is confirmed when…', options: ['A wick pokes through', 'Price closes through the line with body', 'The colour changes once', 'The spread widens'], answer: 1, explain: 'Only a body close through the line invalidates the slope — wicks are noise.' }
            ],
            task: { title: 'Trendline Drawing Drill', instructions: 'On a 1H chart draw one uptrend and one downtrend trendline, each connecting at least 2 swing points. Mark every retest of each line. Screenshot and state whether each line still holds or has broken, with evidence.', requireScreenshot: true }
          },
          {
            id: 'l2_5', title: 'Volume & Momentum — Confirming Supply and Demand Moves',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'Use volume and momentum to confirm which supply/demand moves are real and which are noise.',
            notes: '<h3>Volume confirms the move</h3><ul><li><strong>Displacement with high volume</strong> = institutional participation; low volume displacement is weak and often reversed.</li><li>Volume should <strong>expand in the direction of the trend</strong> and contract during retracements — this is healthy structure.</li><li>A retracement on rising volume against the trend is a warning of trend weakness.</li></ul><h3>Momentum check</h3><ul><li>Compare the strength of each displacement leg: a weaker push to the same zone means momentum is fading.</li><li>Use momentum to filter FVGs/OBs: trade zones supported by expanding volume in the intended direction.</li><li>Volume is confirmation, never the entry trigger itself — structure still rules.</li></ul>',
            quiz: [
              { q: 'A displacement on LOW volume is…', options: ['Strong institutional participation', 'A weak move likely to reverse or fade', 'Always a breakout', 'Irrelevant to price'], answer: 1, explain: 'Without volume, the move lacks participation and frequently fails.' },
              { q: 'Healthy trend volume looks like…', options: ['Expanding volume with the trend, contracting on retracements', 'Constant volume every candle', 'Volume only on red candles', 'No volume at all'], answer: 0, explain: 'Energy in the direction of the move and rest during pullbacks = sustainable structure.' },
              { q: 'Volume should be used as…', options: ['The entry trigger itself', 'Confirmation alongside structural analysis', 'A stop-loss level', 'A trade-size calculator'], answer: 1, explain: 'Volume confirms or warns — the checklist and structure still decide.' }
            ],
            task: { title: 'Volume Confirmation Audit', instructions: 'Review three recent swings on your chart. For each: label whether volume expanded with the move or not, and state whether volume confirms or contradicts the structural read. Screenshot with volume annotations.', requireScreenshot: true }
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
            id: 'l3_4', title: 'Leverage, Margin & Trading Costs — The Hidden Drains',
            duration: 11, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'How leverage magnifies risk, how costs compound, and why sizing beats leverage every time.',
            notes: '<h3>Leverage is a multiplier, not a strategy</h3><ul><li>Leverage multiplies <strong>both gains and losses</strong> — 100:1 on a full 1%-risk position does not increase risk, but it tempts you to size up.</li><li>Margin keeps a small slice of equity as collateral; a deep adverse move triggers a margin call long before your stop is hit if position size is wrong.</li><li>With correct 1–2% sizing, leverage is harmless — the danger is always <strong>position sizing</strong>, not the leverage number itself.</li></ul><h3>The cost drag</h3><ul><li><strong>Spread + commission + swap</strong> are charged on every trade — they are a real, repeating cost.</li><li>High-frequency overtrading turns small costs into a monthly bleed; a low-frequency plan keeps costs proportional to edge.</li><li>Always know your round-trip cost per lot before entering.</li></ul>',
            quiz: [
              { q: 'Leverage magnifies…', options: ['Only gains', 'Both gains and losses equally', 'Only your margin', 'Only the spread'], answer: 1, explain: 'Leverage scales every outcome — it is neutral, the sizing decision is not.' },
              { q: 'A margin call is triggered by…', options: ['A winning trade', 'A deep adverse move depleting required margin', 'The daily circuit breaker', 'The economic calendar'], answer: 1, explain: 'Losses shrink free margin; once collateral is insufficient, the broker closes positions.' },
              { q: 'The hidden cost drag consists of…', options: ['Only the spread', 'Spread, commission and swap on every trade', 'Only overnight fees', 'Only deposit fees'], answer: 1, explain: 'Every round trip pays spread + commission + swap — overtrading multiplies these costs.' }
            ],
            task: { title: 'Cost Awareness Check', instructions: 'Check your JustMarkets demo account for the current spread, commission and swap cost on one major pair. Calculate the round-trip cost for a 0.10 lot trade. State whether your average winning move covers it, and write one rule in your constitution about trade frequency to control costs.', requireScreenshot: false }
          },
          {
            id: 'l3_5', title: 'Building an Edge — Expectancy, Sample Size & Consistency',
            duration: 12, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'What makes a strategy profitable over the long run: positive expectancy and enough trades to prove it.',
            notes: '<h3>Expectancy</h3><p><strong>Expectancy = (Win% × Avg Win) − (Loss% × Avg Loss)</strong> in R multiples. A positive expectancy over a large sample is an edge.</p><ul><li>At 1:3 R:R and a 35% win rate, expectancy is positive: 0.35×3 − 0.65×1 = +0.4R per trade.</li><li>Negative expectancy means losing on average — no amount of effort fixes a negative edge.</li></ul><h3>Sample size matters</h3><ul><li>Short samples are luck; <strong>100+ executed trades</strong> start to reveal whether your process has a real edge.</li><li>Consistency of <em>execution</em> (following the checklist) is what you can control — outcomes will vary.</li><li>Judge the academy path on process stats in your Trading Journal: win rate, R:R realised, expectancy, drawdown — all tracked weekly.</li></ul>',
            quiz: [
              { q: 'Expectancy is calculated as…', options: ['(Win% × Avg Win) − (Loss% × Avg Loss)', 'Total P/L only', 'Profit factor alone', 'Number of trades × R:R'], answer: 0, explain: 'It combines win rate with average win and loss sizes in R multiples.' },
              { q: 'At 1:3 R:R and a 35% win rate, the expectancy is…', options: ['Negative', 'Positive (+0.4R)', 'Exactly zero', 'Impossible to know'], answer: 1, explain: '0.35×3 − 0.65×1 = +0.4R — profitable even while losing most trades.' },
              { q: 'A meaningful sample to judge an edge is roughly…', options: ['5 trades', '10–20 trades', '100+ executed trades', '1000 trades minimum always'], answer: 2, explain: 'Small samples are noise; 100+ trades of consistent execution reveal real expectancy.' }
            ],
            task: { title: 'Expectancy Calculation', instructions: 'Calculate the expectancy in R for: (a) 40% win rate, 1:3 R:R. (b) 55% win rate, 1:1 R:R. (c) 30% win rate, 1:2 R:R. State which setup has the best expectancy and whether each is a positive edge. Attach your working.', requireScreenshot: false }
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
            id: 'l4_4', title: 'The Trading Plan Document — Written Before the Market Opens',
            duration: 14, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'A written plan turns your knowledge into rules: markets, bias, setups, risk and execution.',
            notes: '<h3>What a trading plan contains</h3><ol><li><strong>Markets & sessions:</strong> which pairs you trade and which sessions (e.g. London + New York).</li><li><strong>Bias rules:</strong> how you define the HTF direction and when you trade with or against it.</li><li><strong>Setup criteria:</strong> the exact checklist conditions that trigger an entry (sweep, CHoCH, zone).</li><li><strong>Risk rules:</strong> 1–2% per trade, 1:2.5 minimum R:R, daily circuit breaker, weekly review.</li><li><strong>Execution rules:</strong> entry, stop placement, targets, and what you do if a trade is stopped or price stalls.</li></ol><h3>The rule</h3><p>A plan written before the session is the contract with yourself. Trades not in the plan are not trades — they are impulses.</p>',
            quiz: [
              { q: 'A trading plan should define…', options: ['Only your profit target', 'Markets, bias, setup criteria, risk and execution rules', 'Your broker\'s margin rate', 'The economic calendar only'], answer: 1, explain: 'The plan is the full rulebook — every trading decision is pre-decided.' },
              { q: 'A trade that is not part of your plan is…', options: ['Fine if it looks good', 'An impulse, not a trade', 'A discounted trade', 'A free trade'], answer: 1, explain: 'Unplanned trades are impulses — the main source of discipline failures.' },
              { q: 'Risk rules in a plan include…', options: ['1–2% per trade and the daily circuit breaker', 'Only the take-profit', 'Leverage only', 'No rules — it is a demo'], answer: 0, explain: 'Position sizing, R:R and daily limits are the non-negotiable core.' }
            ],
            task: { title: 'Your Trading Plan Document', instructions: 'Write a one-page trading plan for your demo account following the 5 sections (markets, bias rules, setup criteria, risk rules, execution rules). Attach it (screenshot or typed), and state the single rule you find hardest to follow in practice.', requireScreenshot: false }
          },
          {
            id: 'l4_5', title: 'From Demo to Mastery — Review, Consistency & the Readiness Checklist',
            duration: 13, videoType: 'none', videoUrl: '', videoKey: '', videoName: '',
            summary: 'The final stretch: weekly review discipline and the checklist that proves demo readiness.',
            notes: '<h3>The weekly review ritual</h3><ul><li>Every week, review your journal: trades taken, setups followed or missed, mistakes repeated, and stats (win rate, expectancy, drawdown).</li><li>Ask two questions per mistake: <strong>what did I do</strong>, and <strong>what rule prevents it</strong>?</li><li>Weekly improvement is measured in process, not in P/L — a bad week with perfect execution is a good week.</li></ul><h3>Demo readiness checklist</h3><ol><li>All 20 video lessons completed (watched + quiz passed).</li><li>All practical tasks submitted and approved.</li><li>4+ consecutive submitted journal weeks with executed checklist setups.</li><li>No breach of the daily circuit breaker for 4+ weeks.</li><li>Positive expectancy over your sample — demonstrated in the stats.</li></ol><p>No student moves to real-money trading without the instructor confirming this checklist.</p>',
            quiz: [
              { q: 'The weekly review should measure…', options: ['P/L only', 'Process: setups followed, mistakes repeated, stats, drawdown', 'Screen time', 'Number of trades only'], answer: 1, explain: 'Process stats reveal edge and discipline; P/L alone is too short-term.' },
              { q: 'A bad-week trader with perfect execution is…', options: ['Failing', 'Actually succeeding on process', 'Revenge-trading', 'Overtrading'], answer: 1, explain: 'You are graded on the plan you execute, not on a single week\'s P/L.' },
              { q: 'Demo readiness requires…', options: ['A big profit in one week', 'All lessons, tasks, journal weeks, no circuit-breaker breaches and positive expectancy', 'Just a passing quiz', 'A funded real account'], answer: 1, explain: 'The checklist is the gate — the instructor confirms it before real-money trading.' }
            ],
            task: { title: 'Readiness Self-Assessment', instructions: 'Complete the demo readiness checklist for yourself: list each of the 5 items and state your current status (done / in progress / not started) with evidence from your journal stats. Attach your honest self-assessment.', requireScreenshot: false }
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
    getCurriculum: function () {
      var def = JSON.parse(JSON.stringify(DEFAULT_CURRICULUM));
      var c = readLS(LS.curriculum, null);
      // Accept a stored copy only if it is at least as new as the default.
      // This auto-migrates stale cloud/local copies (e.g. the old 12-lesson
      // curriculum) to the current default without a manual reset.
      if (c && c.chapters && c.chapters.length && !(def.version && Number(c.version) < Number(def.version))) return c;
      writeLS(LS.curriculum, def);
      return def;
    },
    saveCurriculum: async function (curr) {
      curr.version = curr.version || DEFAULT_CURRICULUM.version;
      curr.lastUpdated = new Date().toISOString();
      writeLS(LS.curriculum, curr);
      emit('roverAcademySync', { collection: 'curriculum' });
      try {
        await window.db.collection('learning_content').doc('academy_curriculum').set(curr);
      } catch (e) { console.warn('Curriculum cloud save note (kept locally):', e); }
      return curr;
    },
    resetCurriculum: async function () {
      var fresh = JSON.parse(JSON.stringify(DEFAULT_CURRICULUM));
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
      } catch (e) { console.warn('Settings cloud save note (kept locally):', e); }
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

    // ---------- video media ----------
    // Upload: Firebase Storage first (all devices), IndexedDB fallback (this device only).
    uploadLessonVideo: async function (file, lessonId, onProgress) {
      if (!file || !/^video\//.test(file.type)) throw new Error('Please choose a video file (MP4/WebM).');
      var safeName = file.name.replace(/[^\w.\-]+/g, '_');
      var path = 'academy/videos/' + lessonId + '/' + Date.now() + '_' + safeName;
      if (window.RoverStorage && window.RoverStorage.available()) {
        try {
          var res = await window.RoverStorage.uploadVideo(file, path, onProgress);
          return { videoType: 'storage', videoUrl: res.url, videoPath: res.path, videoKey: '', videoName: file.name, videoSize: file.size };
        } catch (e) {
          console.warn('Cloud video upload failed — storing on this device only:', e);
        }
      }
      var key = 'vid_' + lessonId + '_' + Date.now();
      await idbPut(key, file);
      if (onProgress) onProgress(1);
      return { videoType: 'local', videoUrl: '', videoKey: key, videoName: file.name, videoSize: file.size };
    },
    removeLessonVideo: async function (lesson) {
      if (!lesson) return;
      try {
        if (lesson.videoType === 'storage' && lesson.videoPath && window.RoverStorage) await window.RoverStorage.remove(lesson.videoPath);
        if (lesson.videoType === 'local' && lesson.videoKey) await idbDelete(lesson.videoKey);
      } catch (e) { console.warn('Video cleanup note:', e); }
    },
    // Resolve a playable source for a lesson. Returns { kind, src } or null.
    resolveVideo: async function (lesson) {
      if (!lesson || !lesson.videoType || lesson.videoType === 'none') return null;
      if (lesson.videoType === 'youtube') {
        var id = youtubeId(lesson.videoUrl);
        return id ? { kind: 'youtube', src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0' } : null;
      }
      if (lesson.videoType === 'storage' || lesson.videoType === 'url') {
        return lesson.videoUrl ? { kind: 'file', src: lesson.videoUrl } : null;
      }
      if (lesson.videoType === 'local' && lesson.videoKey) {
        try {
          var blob = await idbGet(lesson.videoKey);
          if (blob) return { kind: 'file', src: URL.createObjectURL(blob), localOnly: true };
        } catch (e) { console.warn('Local video read note:', e); }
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
  // Background cloud sync (non-blocking, mirrors firebase.js style)
  // ----------------------------------------------------------
  function startSync() {
    if (!window.db) return;
    try {
      // Curriculum doc
      window.db.collection('learning_content').doc('academy_curriculum').onSnapshot(function (d) {
        var def = JSON.parse(JSON.stringify(DEFAULT_CURRICULUM));
        if (d && d.exists()) {
          var data = d.data();
          if (data && data.chapters && !(def.version && Number(data.version) < Number(def.version))) {
            writeLS(LS.curriculum, data);
            emit('roverAcademySync', { collection: 'curriculum' });
          } else if (data && data.chapters) {
            // Cloud copy is stale (older version) — migrate to the new default.
            window.db.collection('learning_content').doc('academy_curriculum').set(def).catch(function () {});
            writeLS(LS.curriculum, def);
            emit('roverAcademySync', { collection: 'curriculum' });
          }
        } else {
          window.db.collection('learning_content').doc('academy_curriculum').set(def).catch(function () {});
        }
      }, function (err) { console.warn('Academy curriculum sync note:', err && err.message); });

      // Settings doc
      window.db.collection('learning_content').doc('academy_settings').onSnapshot(function (d) {
        if (d && d.exists()) {
          writeLS(LS.settings, d.data());
          emit('roverAcademySync', { collection: 'settings' });
        } else {
          window.db.collection('learning_content').doc('academy_settings').set(DEFAULT_SETTINGS).catch(function () {});
        }
      }, function (err) { console.warn('Academy settings sync note:', err && err.message); });

      // Progress collection
      window.db.collection('academy_progress').onSnapshot(function (snap) {
        var map = {};
        snap.forEach(function (d) { map[d.id] = Object.assign({ userId: d.id }, d.data()); });
        if (Object.keys(map).length) {
          writeLS(LS.progress, map);
          emit('roverAcademySync', { collection: 'progress' });
        }
      }, function (err) { console.warn('Academy progress sync note:', err && err.message); });

      // Task submissions
      window.db.collection('academy_submissions').onSnapshot(function (snap) {
        var list = [];
        snap.forEach(function (d) { list.push(Object.assign({ id: d.id }, d.data())); });
        list.sort(function (a, b) { return (b.submittedAt || '').localeCompare(a.submittedAt || ''); });
        writeLS(LS.submissions, list);
        emit('roverAcademySync', { collection: 'submissions' });
      }, function (err) { console.warn('Academy submissions sync note:', err && err.message); });

      // Trading journal
      window.db.collection('trading_journal').onSnapshot(function (snap) {
        var list = [];
        snap.forEach(function (d) { list.push(Object.assign({ id: d.id }, d.data())); });
        list.sort(function (a, b) { return (b.submittedAt || '').localeCompare(a.submittedAt || ''); });
        writeLS(LS.journal, list);
        emit('roverAcademySync', { collection: 'journal' });
      }, function (err) { console.warn('Trading journal sync note:', err && err.message); });

      // Partner accounts
      window.db.collection('partner_accounts').onSnapshot(function (snap) {
        var map = {};
        snap.forEach(function (d) { map[d.id] = Object.assign({ userId: d.id }, d.data()); });
        writeLS(LS.partners, map);
        emit('roverAcademySync', { collection: 'partners' });
      }, function (err) { console.warn('Partner accounts sync note:', err && err.message); });
    } catch (e) {
      console.warn('Academy cloud sync unavailable — running in local mode:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(startSync, 120); });
  } else {
    setTimeout(startSync, 120);
  }
})();
