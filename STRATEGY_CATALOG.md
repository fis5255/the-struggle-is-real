# Strategy catalog: everything tested so far

Paper research only. None of this is financial advice. Results are backtests on
past Coinbase/Binance.US prices; real trading can do worse.

**Live today:** the V52 ETH swing bot (hourly 24h-high breakout on 2x volume,
trailing stop, only while ETH is above its 50-day average), on Binance.US spot.

**How every test since about V36 is judged:** rules fixed before running; two cost
levels (BASE 0.05%, STRESS 0.10% per trade); separate time periods (usually
2017-2020, 2021-2024, 2025-now); and a luck check (the signal shifted in time,
shuffled histories, random picks or random rules). "Luck 99%" means the real
result beat 99% of the random copies.

---

## Scoreboard

| Status | Strategy | Notes |
|---|---|---|
| **LIVE, idle (from 2026-12-17)** | V52 ETH swing bot (no cash of its own) | 24h breakout + 2x volume + trailing stop + 50-day filter; still runs hourly but skips signals while V68 holds 100% |
| **LIVE (from 2026-12-17)** | V68 trend ensemble (whole account) | runs once a day in the same job; 100% of the account since PR #7 (was 50/50); re-split on new month, share change or a $5+ deposit; `V68_SHARE` variable overrides |
| **Best overall** | V68 trend ensemble | ETH vs its 20/50/100/150/200-day averages, sized to 50% volatility. 2017-20 +2,776%, 2021-24 +231%, 2025-now +17%; worst fall -37% |
| Passed | V71-F BTC agreement for the live bot | live bot only buys when BTC is above its 50-day average. $178.60 vs $163.34 since 2021; just beat luck |
| Withdrawn (failed robustness) | V79-MO mood-swing filter on V68 | passed in V79, but in V80 only 2 of 27 nearby settings beat V68 and it hurt V68 on BTC: a lucky setting, not an edge |
| Passed (weaker than V68) | V72-D Flock | buy ETH when most coins turn up together |
| Passed vs holding (not vs V68) | V132 Tillson T3 (robust, luck 100%; 1.86/1.06/0.13 v V68 2.19/1.00/0.41, -2.0% since 2025, -48% worst drop), V125 Elder ray (robust, luck 100%; nearly ties V68: 2.12/0.94/0.48 v 2.19/1.00/0.43, beats it since 2025), V120 overhead supply (robust, luck 99.5%; beats V68 only since 2025), V113 chandelier exit (robust; beats V68 2021-24 and since 2025, not 2017-20), V109 chess material (robust; ties V68 since 2025), V101 flow-through (robust), V87 two-scale 3-6-9 vote, V78 crossover vote, gap acceleration, EMA version of V68 | trend-followers like V68. Adaptive crossover's 2025-now win failed robustness in V84 |
| Near miss | V124 weekly pivot (beat holding every period, luck 100%, one neighbour failed), V123 perfect order (beat holding every period, both neighbours, luck 97%), V122 last month green (beat holding every period, luck 97.5%), V119 volume profile (beat holding every period, luck 98%), V117 ETH+BTC split and stronger score (beat V68 every period, luck 100%, x1.3 neighbour failed), V116 dual-coin score and V115 ATR sizing (beat V68 every period, luck 100%, one neighbour failed), V114 V68 x supertrend (beat V68 every ETH period, failed BTC 2025-now), V112 smooth trend (luck 100%, lost to holding 2021-24), V106/V108 tantrum (luck 100%; 17/27 grid settings beat holding, bar was 18), V97 manifest (96.5%), V92 pi (luck 100%, lost 2021-24), V89 Oracle (97%), V89 Phoenix (89%, never fired 2021-24), V88 escape velocity (97%), V86 ETH-vs-BTC momentum ranking, V86 V68 + BTC-trend layer, V81 positive-skew filter on V68 (98.5%, neighbours failed), V81 turtle breakout, V80 Tao lag-6 echo (luck 96%), V80 Morse code (luck 99.5%, lost to holding in 2021-24), V69-B ETH/BTC relative trend, V70 steady coins, V74-K1 options fear filter, V76 breakout pyramid, V76 volume clock, V77 exponential acceleration | beat chance but failed a period or the comparison |
| Everything else | about 60 versions / 200+ rule variants | no edge after costs and luck checks |

---

## Early research (V1-V35): intraday ETH and XRP

| Version | Idea | Outcome |
|---|---|---|
| V1 | ETH: SMA20 > SMA50 and RSI crosses 40 | not adopted |
| V2-V2.1 | ETH 5-minute entries with 15-minute trend confirmation | not adopted |
| V3 | ETH "rise only" long-only intraday | not adopted |
| V4-V6.1 | ETH strategy research, market regimes, strong candles | not adopted |
| V7 | ETH VWAP strategy | not adopted |
| V8 | ETH strategy tournament | not adopted |
| V9 | ETH breakout + news research | not adopted |
| V11 | ETH trading-session research | not adopted |
| V12 | multi-crypto portfolio | not adopted |
| V13-V35 | XRP: paper backtests, dip/rally accumulation, profit taking, pattern discovery, time windows, momentum, regimes, capped martingale, swing, multi-strategy, long vs inverted short, corrected regime research | none held up in later periods |

## Trend, rotation and the road to the live bot (V36-V58)

| Version | Idea | Outcome |
|---|---|---|
| V36 | 4-hour trend following (XRP + ETH), plus robustness check | passed on ETH at default settings; neighbours checked |
| V37 | buy short dips inside uptrends (ETH, BTC, XRP) | no edge |
| V38 | weekly coin rotation (momentum) | no edge (0/9) |
| V39 | funding-rate carry (spot long + perp short) | measured; small, not pursued |
| V40 | invert the most consistent losers | no edge |
| V41 | intraday time-of-day patterns | no edge |
| V42 | daily candle patterns + $100/month deposit plan | patterns no edge; deposit plan studied |
| V43 | multi-coin edge scan with luck check | no reliable coin edge |
| V44 | Coinbase leads, Binance.US lags | no edge after costs |
| V45 | buy below VWAP, hold up to 4 hours | no edge |
| V46 | Fear & Greed index | no edge (0/9 on BTC and ETH) |
| V47 | 100-day trend rule stress test | real but modest: beat luck 96.6%; beat holding on 10/17 coins |
| V48 | deep-discount buying, lessons of 2018-2022 | did not hold outside that cycle |
| V49 | "near the lows" playbook with deposits | no candidate passed |
| V50 | zero-fee maker grid (limit orders) | no edge |
| V51 | outside markets (FRED, stocks, commodities) predicting crypto | no edge |
| **V52** | **ETH momentum swing: 24h breakout + volume + trailing stop + trend filter** | **passed: 4 of 24 vs luck max 3 -> became the live bot** |
| V53 | 5/10/20/50-day trend filter lengths | 50-day kept |
| V54 | more trades without weakening the rule; other coins | no improvement |
| V55-V56 | live rule returns, ETH only, with deposits | reference numbers |
| V57 | fixed $1,500 price bar instead of 50-day | not better |
| V58 | bear-market bounce buying | no edge (1/12) |

## This research stretch (V59-V78)

| Version | Idea | Outcome |
|---|---|---|
| V59 | RSI + moving average on 8 candle sizes | no edge (5/24 vs luck max 7) |
| V60 | 3-day average filter for the live bot | about the same as no filter |
| V61 | prior-day average filter | worse than 50-day in 2026 |
| V62 | coins up 48h; rotate through winners | nothing beat the live bot |
| V63 | yesterday's best coin, 2 random hours, +2% target | lost almost everything |
| V64 | volume plays (spike, capitulation, OBV, VWAP, quiet breakout) | no edge |
| V65 | panic-volume early exit for the live bot | within luck; not adopted |
| V66 | short side of the live rule (futures) | within luck; does not pass |
| V67 | +1% a day target, then stop | every version lost |
| **V68** | **trend ensemble (5 averages, volatility-scaled)** | **best overall; failed only "beat holding in bull runs"** |
| V69 | options-expiry Friday reversal; ETH/BTC relative trend | A no edge; B near miss |
| V70 | avoid lottery coins (steadiest third) | beat high-skew coins; failed vs equal weight |
| V71 | squeeze, AGREE, crash re-entry, volume-weighted, cross-coin; **F BTC agreement** | **F passed**; others failed |
| V72 | pairs, snapback, chaos filter, regime warning, **flock**, evolved rules, on-chain addresses | **flock passed**; evolved rules overfit |
| V73 | probability cloud, entropy, superposition (HMM), entanglement | all failed |
| V74 | options skew fear filter, fear contrarian, ETH dominance | fear filter near miss (only 2 years of data) |
| V75 | 9 position-sizing rules | none passed; calmer sizing halves the worst fall |
| V76 | gas fees, attention (Wikipedia), squeeze+BTC, calendar hours/days, volume clock, failed-breakout short, breakout pyramid, intraday momentum | none passed; pyramid and volume clock near misses |
| V77 | flanking, ambush, supply-line cut, shrinking trade size, exponential acceleration, two-sided reversion | none passed; acceleration near miss |
| V78 | adaptive crossover, crossover vote, gap acceleration, EMA trend, flipped losers, weekend drift | 4 trend variants passed vs holding, none beat V68 overall |
| V79 | blend of 6 near-winners, majority, immune system, tournament, regret minimizer, disagreement, **mood-swing**, heartbeat, sensitive dependence, wide-stop parabolic, Einstein diffusion, Tesla resonance, Tesla 3-6-9, Maya calendar, lunar/digits/coin-flip controls | **mood-swing filter passed vs V68**; blends were smoother but did not beat V68 every period; 3-6-9 passed vs holding but any 3 short lengths do as well; all 3 nonsense controls failed (good: the test isn't leaking luck) |
| V80 | mood-filter robustness grid, Tao hidden lags, Fibonacci retracement, letter code, Morse code | **mood filter withdrawn** (2/27 settings, fails on BTC); Tao found one echo (6 days, +) - 96% luck, not a pass; Fibonacci levels no better than random levels (44%); letter code 78%; Morse code beat luck but lost to holding in 2021-24 and moves after the pattern were no bigger than usual |
| V81 | turtle breakout, near 1-year high, NR7 squeeze, strong close on volume, Bollinger band walk, round-number breakout, halving cycle; filters: vol-of-vol, efficiency ratio, volume participation, positive skew, variance ratio | none passed. Turtle (luck 99.5%) and halving cycle (99%) beat holding but failed at nearby settings; positive-skew filter beat V68 every period (2025-now +31% vs +17%) but luck 98.5% and neighbours failed; round numbers don't matter |
| V82 | V68 with zero-fee limit orders (fallback 1/3/never days), faster V68 versions with free trading | limit orders filled 99% of the time but gained only ~$200 on $7,200 deposited since 2021 and tied/lost in 2017-20; with a worse queue spot they lose. No-band V68 beat V68 at the main setting but not with a worse queue -> not worth changing |
| V83 | Bitcoin lead (BTC breaks out first), skip Fed/jobs-report days, ETH/BTC ratio filter on V68, drawdown recovery | none passed. Bitcoin lead 98.5% luck but trailed holding in 2021-24; skipping macro days hurt (event days averaged +0.54% vs +0.24%); ratio filter +80% in 2025-now but +23% vs +231% in 2021-24; recovery buying lost 52% in 2025-now |
| V84 | adaptive crossover robustness grid, two-sided squeeze (paper shorts), Bitcoin dominance filter, funding crowding filter (Deribit), month seasonality | none passed. **Adaptive crossover withdrawn as a contender**: only 2/9 nearby settings beat holding and 4/9 beat V68 in 2025-now (range -34% to +49%); squeeze lost in 2021-24; dominance filter -29% in 2021-24; funding filter cut 2021-24 gains in half; best months (Jan-May, Dec) beat only 72.5% of random month sets |
| V85 | liquidity sweep, exchange-inflow spikes (CoinMetrics), V68 trading on one weekday, ETH/BTC laggard | none passed. Sweeps were followed by FALLS (lost 48-60% in each period, luck 0%); inflow filter cut 2021-24 gains in half; Monday-only V68 ranked 4th of 7 days; laggard lost 36% in 2025-now |
| V86 | RSI-2 mean reversion, ETH-vs-BTC momentum ranking, own-volatility target, crash stop, layered build on V68 | none passed. Momentum ranking beat holding with luck 100% (+6,066% in 2017-20) but failed the 84-day neighbour and was +7% in 2025-now; layered build kept only 'BTC above its 50-day average' (the V71-F idea, found again independently): 2023-now +151% vs V68 +134%, smaller fall, but luck 83% |
| V87 | Tesla 3-6-9 reshaped: combine (3-6-9 + 30-60-90 vote), invert (buy 3-6-9 dips above the 90-day avg), switch by volatility | **combine beat holding in every period (luck 100%, neighbours held)** and beat V68 in 2021-24 (+340% vs +231%), but only beat 90% of random length sets (3-6-9 itself isn't special) and made +4.5% in 2025-now vs +16.5%; invert +66% in 2025-now but +17% in 2021-24; switch -39% in 2025-now |
| V88 | geomagnetic storms (Kp index, GFZ), escape velocity (orbital physics), sunspots | storms: ETH did NOT fall after storms (+1.55% over 6 days vs +1.45% normal), filter luck 58.5%; **escape velocity beat holding every period with luck 97% (promising, not a pass)**, +31% in 2025-now with a -13% worst fall, failed the 260-day neighbour; sunspots: high-sunspot months averaged 0% vs +17% (under one solar cycle - not tradeable) |
| V89 | mythical: Phoenix (buy the rebirth after a 40%+ crash: reclaim of the 20-day average on 1.5x volume, out below it), Oracle (hold only while trend, rising volume and calm volatility all agree) | Phoenix: 13 rebirths, in the market 5% of days, never fired in 2021-24 so it failed that period, luck 89%, worst fall -12%, 2025-now +38% vs V68 +16.5%, neighbours failed; Oracle (3 of 3): luck 97% (promising, not a pass) but only +5.5% in 2021-24, neighbours failed; follow-up depth sweep (20-day avg and 1.5x volume fixed): 30% crash fired 17 times, +15.8% in 2021-24 but far below holding, luck 82%; 40% luck 88%; 50% luck 91% and +45% in 2025-now - deeper is better lately, but none pass; Oracle luck 98.5% on the rerun; diagnostic 2-of-3 Oracle beat holding every period (luck 99.5%) but trailed V68's Sharpe in 2017-20 and 2025-now - not adopted |
| V90 | anti-reversal: fade the breakdown (buy when an uptrend closes below its 20-day avg, hold 10 days, out below the 100-day) and fade the bounce (V68 stays out 10 days after a downtrend closes above its 20-day avg) | fake turns are NOT reliable: 10 days after a breakdown ETH averaged +3.7% vs +2.5% on all days, but rose only 48% of the time; after a bounce +2.1% (no worse than normal). Fade the breakdown: luck 82%, +17% in 2021-24 vs holding +352%; fade the bounce: cost V68 (2021-24 +130% vs +231%), luck 65.5% - neither passes |
| V91 | blend: half V68 + half escape velocity (and a 'bigger of the two' diagnostic) | escape velocity is only ever in the market when V68 already is (100% overlap), so it adds no new coverage; the blend just changes position size: steadier since 2025 (+24.9%, worst fall -15% vs V68 +16.5%, -23.5%) but well behind V68 in 2017-20 (+261% vs +447%), luck 88%, one neighbour failed; 'bigger of the two' was almost identical to V68 (luck 92.5%) - neither passes |
| V92 | nine ideas: multiverse (average of 100 V68s with random lengths), alternate reality (V68 length scale picked on 100 reshuffled histories each year), radio wave (FFT dominant cycle), wavelength (zigzag trough-to-trough), pi (3-day and 14-day moves up), random-number benchmark, network congestion (ETH fees), price congestion (tight-range breakout), alternate days | **multiverse PASSES vs holding (luck 99.5%, both neighbours held)** but trails V68 itself (2017-20 Sharpe 2.09 vs 2.21, 2025-now +8.9% vs +16.5%) - its value is as proof that V68's exact lengths are not lucky: random lengths work almost as well; **random benchmark: V68 beat all 2,000 coin-flip and all 2,000 random-spell strategies** (average random Sharpe 0.76 vs V68 1.42); pi luck 100% but lost to holding in 2021-24, one neighbour failed; alternate reality lost to plain V68; radio wave 1.5%, wavelength 39.5%, network congestion 64.5% (-33% in 2025-now), price congestion 84.5%, alternate days 2% (fees) - none adopted |
| V93 | V89-V92 re-run on XRP (Binance public XRP/USDT daily from May 2018; Coinbase has a 2021-23 delisting gap) | nothing passes on XRP. **V68 is weak on XRP**: -2% since 2025, beats only 81% of random-spell strategies (on ETH: 100%). Phoenix does better on XRP than on ETH: 22 rebirths, luck 97.5%, neighbours YES/no; the 30% depth version beat holding every period (+84% / +215% / +15% vs V68 +82% / +146% / -2%) with a -18% worst fall, luck 98.5% (promising - but that depth was chosen after the ETH results); pi beat holding every period with luck 99% but both neighbours failed; Oracle 96.5%, price congestion 91.5%, blend 88.5%, multiverse 76%, anti-reversal 0% / 18% |
| V94 | every daily/hourly ETH strategy V48-V88 re-run on XRP (36 scripts; ETH prices swapped for Binance XRP/USDT, ETH-only data blocked) | V68 on XRP: from 2021 $10,733 vs buying $7,566 (on $7,200 deposited), since 2025 $2,240 vs $1,048 (on $2,400) - beats buying but loses money lately. **Passes on XRP, but from scripts that predate the neighbour check (V81), so unconfirmed:** V72 flock (coin breadth turns up, luck 100%), V78 gap acceleration (100%), V79 disagreement filter (100%), V79 3-6-9 (100%; V87 showed random lengths do as well), V69 XRP/BTC relative trend, V76 best-2-weekdays (95% bar). V52 swing: 5 of 24 variants pass on 2025-26 hourly XRP, not the live configuration. Promising (95-99%): Bollinger band walk, Bitcoin lead, escape velocity, ETH+BTC risk parity (+0.46 Sharpe vs V68), momentum ranking. About 150 tests on XRP, so 1-2 passes are expected by chance alone. Not run: V46 (own ETH fetch, blocked), V51 (outside data unreachable) |
| V95 | sunrise by region: hold ETH for the first 4 hours after sunrise in Tokyo, London and New York (sunrise computed daily) | fees destroy it: about 2,000 buys and sells a year, -81% in 2021-24 and -82% since 2025; luck 59.5%; 3/5-hour neighbours failed. Before fees the timing beat 89.5% of random-hour windows (not enough). Tokyo's morning stood out: +5.0 basis points an hour vs +1.25 for all hours (London +0.07, New York +0.84) - a diagnostic only |
| V96 | dry powder: V68 only while USDT + USDC supply grew over 30 days (CoinMetrics) | **strong diagnostic**: ETH's next 30 days averaged +13.6% (up 57% of the time) when stablecoin supply grew vs -3.7% (up 40%) when it shrank; but as a V68 filter it lost in 2025-now (+5.7% vs +16.5%), luck 95%, both neighbours failed - does not pass. Supply is shrinking now ($241B vs $245B a month ago) |
| V97 | manifest (hold while the three famous signals agree: above the 200-day, golden cross, above the 21-week EMA), fair value by network usage (Metcalfe: market value vs active addresses), fair value by stretch (distance from the 200-day in standard deviations), bad mood turning (extreme fear in the last 10 days + close back above the 20-day) | **manifest: beat holding every period, luck 96.5% (promising, not a pass), one neighbour failed**; network fair value 48.5%; stretch 0%; bad mood turning 55.5%. Mood check: ETH's next 10 days averaged +1.5% after extreme fear and +5.4% after extreme greed (all days +1.1%) - fear is not a reliable buy signal. Today: Fear & Greed 8 (extreme fear); ETH 0.58x its network fair value, -1.17 sd stretched |
| V98 | robustness checks (current standard + neighbours) for the six V94 XRP passes, and the Tokyo-morning effect | **flock PASSES on XRP (luck 100%, both neighbours held)**; **disagreement filter PASSES vs V68 on XRP (luck 100%, both neighbours)**; XRP/BTC relative trend 97% with both neighbours (promising); gap acceleration and 3-6-9 fail robustness (3-6-9 beats only 85.5% of random lengths); best-2-weekdays 93.5%, neighbours failed. Tokyo morning before fees beats the same window at other hours: ETH 100%, BTC 95.5%, XRP 27.5% - on ETH it is fading (+9.5 bp/hour in 2017-20, +2.6 in 2021-24, +0.5 since 2025) and fees make it untradeable anyway |
| V99 | flock on ETH under the current standard | **PASSES vs holding ETH (luck 99.5%, both neighbours held)** - the only rule to pass the full standard on both ETH and XRP. But it does not beat V68 on ETH: 2025-now -6.8% vs V68 +16.5%; half flock + half V68 had the best full-history Sharpe (1.16 vs 1.04) but also lost to V68 since 2025. Not adopted; now on paper (Flock paper tracker) |
| V100 | deja vu (analog forecasting): find the 20 past 30-day shapes most like today, hold ETH if what followed them averaged up | does NOT pass. Standalone luck 83% (2017-20 Sharpe 0.73 vs hold 0.79; 2025-now -43%); as a V68 filter luck 74.5%, -19.5% since 2025 vs V68 +16.5%. Up forecasts were followed by +0.9% over 10 days vs -0.5% after down forecasts, direction right 52% of the time |
| V101 | squeeze release (Bollinger inside Keltner), crowded shorts (Deribit funding in its bottom 10%), total-market flow (CoinMetrics caps of 23 coins, chained): flow filter on V68 and flow-through (market up over 30 days but ETH lagging -> buy, sell when the market 30-day change turns down) | **FLOW-THROUGH PASSES vs holding ETH (luck 100%, both neighbours held)**: 2017-20 Sharpe 2.33 vs 1.57, 2021-24 1.35 vs 0.87, but 2025-now -14.7% vs V68 +16.5%, so it does not beat V68. Flow filter on V68 luck 100% and beat V68 2017-24 but lost 2025-now (+3.0% vs +16.5%) - does not pass. ETH next 30 days +14.7% after market inflow vs +1.9% after outflow. Squeeze 98.5%, lost 2021-24; crowded shorts 32% (only 15 entries). Today: market -25% over 30 days, all three flow/squeeze rules out |
| V102 | the combination: average of the 9 passed rules (C1), of those plus 10 near misses with luck >= 95% (C2, 19 rules), and a majority vote of all 19 (C3), judged against V68 | none beats V68 in every period, though all beat holding with luck 99.5-100%. **C2 everything blend is right on the line**: Sharpe 2.37 / 1.24 / 0.39 vs V68 2.19 / 1.00 / 0.42, worst fall -24% vs -37%, 2025-now +12.3% vs +16.5%; dropping any one of 15 rules tips it to a narrow win in every period, so it is a coin flip, not an edge (and the rules were picked on this same history). C1 2025-now +12.4%, C3 +8.0%. Best single rule since 2025: skew filter on V68 (+31.2%, but failed neighbours in V81). Today 18 of 19 rules are out of ETH |
| V103 | unfairly beaten down: buy (3 slots, 20 days) big coins that fell 20%+ and lagged the basket median by 15+ points over 30 days while active addresses held up (27 coins with CoinMetrics activity) | **fails badly**: luck 17%, full Sharpe -0.01 vs equal-weight basket 0.60; 2021-24 -51% vs basket +178%, 2025-now -66%. Beaten-down coins beat the basket over the next 20 days only 39% of the time (42% without the usage check): laggards keep lagging (momentum, not snap-back) |
| V104 | market denominator (ETH priced in total-market units: 1a buy when cheap, z <= -1 vs 365 days; 1b hold while the ratio is above its 50-day average), trendline breakout (falling line through swing highs, support line through swing lows), V68 with weighted averages (3a linear WMA, 3b volume-weighted) | none passed. Cheap luck 33% (-2% in 2017-20); ratio trend 59% (-16% in 2021-24, but +83% since 2025); trendline 84.5% (+36% vs hold +352% in 2021-24). WMA V68 is a near twin of V68 (full Sharpe 1.44 vs 1.44; 2025-now +18.8% vs +16.5% but 2021-24 Sharpe 0.97 vs 1.00, neighbours failed); VWMA 1.43 |
| V105 | fairy tales: A dragon slain (40%+ crash within 120 days, volume under 60% of normal within 30 days, then close above the 50-day average -> buy; sell below the 100-day); B1 Goldilocks fit (best single moving average on 2017-2020, used unchanged from 2021); B2 walk-forward (each year the best average of the previous 3 years) | none passed. Dragon luck 68%, -20% in 2021-24 vs hold +352%. **Goldilocks is the textbook fantasy**: the 25-day average scored Sharpe 2.40 on 2017-2020 but 0.60 from 2021, ranked 48th of 60 lengths (V68 0.84). Walk-forward luck 92.5%, -5% since 2025. Lesson: the best-looking past setting is usually just luck |
| V106 | spoiled little brat: A "I want it now" (hold tomorrow only after an up day); B tantrum (buy a new 20-day high; sell at -5% from entry, +15%, or after 10 days) | A fails (luck 55.5%, ~200 trades a year, -31% since 2025; the next day after an up day averaged +0.23% vs +0.25% after a down day). **B tantrum: beat holding every period with luck 100% but the x0.7 neighbour failed** (x1.3 held) - near miss. Sharpe 2.12 / 1.20 / 0.42 vs V68 2.19 / 1.00 / 0.42; worst fall -36%; 2025-now +13.6% vs V68 +16.5%. Endings: 37% tantrum, 34% got it, 29% bored |
| V107 | contagion: a coin is sick when down 10%+ over 7 days; infection = 7-day average share of 42 coins sick; spreading = infection higher than a week ago and above 10%. C1 hold ETH while not spreading; C2 V68 only while not spreading | none passed. C1 luck 48.5% (-42% since 2025); C2 luck 56.5% (2025-now -1% vs V68 +16.5%). ETH next 10 days +1.4% while spreading vs +1.6% otherwise - no real difference; by the time a selloff is visibly spreading, it is mostly priced in. Today: 13% of coins sick, down from 77% a week ago |
| V108 | tantrum robustness grid: stop 3.5/5/6.5% x target 10.5/15/19.5% x bored 7/10/13 days (27 settings, 20-day-high entry) + 14/26-day entries | **17 of 27 beat holding in every period - one short of the pre-set 18, so NOT robust**; only 2/27 beat V68 every period (target 15%, bored 13 days, stop 3.5% or 5%). Full-history Sharpe 1.10-1.69 across the grid (V68 1.44), but 2025-now ranges from -10% to +52% depending on the setting, and the 14- and 26-day entries both failed. A genuine breakout-plus-time-exit family, but too setting-sensitive to trust |
| V109 | FOMO (ETH +20% in 10 days with volume 2x normal): A1 join the crowd for 20 days, A2 V68 out for 20 days after; chess: B1 material count (queen 9 above 200-day avg, rooks 5+5 above 100-day and rising 50-day, bishop 3 positive 30-day return, knight 3 calm volatility, pawn 1 BTC above 50-day; hold when >= 13/26, sized by material), B2 one move ahead (V68 scored after a typical bad day tomorrow) | **B1 CHESS MATERIAL PASSES vs holding ETH (luck 100%, both neighbours held)**: Sharpe 1.48 / 1.20 / 0.41 vs V68 1.45 / 1.00 / 0.42 over the same days, worst fall -33%, 2025-now +15.7% vs V68 +16.5% - ties V68 since 2025, so does not beat V68 every period. B2 one move ahead luck 99.5% but trails V68 (2025-now +11.0%). A1 luck 84% (only 9 FOMO moments; ETH averaged +31.7% in the 20 days after one); A2 98.5%, hurt V68 in 2017-24 |
| V110 | overnight run 1: steady climb (55%+ up days in 30 -> buy, < 50% -> sell), close location (20-day average of where the close sits in the daily range > +0.1 -> buy, < 0 -> sell), 12-month momentum (hold while the 365-day return is positive) | none passed. Steady climb luck 92% (beat V68 only in 2021-24; +1.4% since 2025); close location 77% (+24% in 2021-24 vs hold +352%); 12-month momentum 77.5% (-73% worst fall in 2017-20, -14% since 2025; the luck test is weak for it because it is in the market most of the time) |
| V111 | Overnight 2: calm vs BTC filter on V68 / ETH-BTC decoupling / range expansion | Calm filter luck 80%, hurts V68 (Sharpe 1.65/1.17/-0.34 vs 2.19/1.00/0.42); decoupling luck 44.5% (+82.7% since 2025 but -58% drop, Sharpe 0.47/0.24 earlier); range expansion luck 95.5%, loses to hold 2021-24 and V68 everywhere | Fails (none) |
| V112 | Eight at once: turn-of-month filter, Dow theory (higher highs/lows), buyers in control (candle bodies), wick warning filter, smooth trend (efficiency ratio), up-day share, bounce from a fresh low, not too stretched (vs 200-day) | Smooth trend luck 100% but lost to holding 2021-24 (Sharpe 0.42 v 0.87); buyers in control 99.5% but -32.6% since 2025; Dow 92%, stretch 88.5%, turn of month 86%, up-day share 85%, bounce 39.5%, wick warning 1% | Fails (none); smooth trend joins near misses |
| V113 | Twelve chart indicators: MACD, Ichimoku, Supertrend, Aroon, chandelier exit, Heikin-Ashi, regression slope, all-time-high zone, ADX, stochastic, choppiness filter, variance-ratio filter | **Chandelier PASSES robust vs holding** (luck 100%; Sharpe 1.95/1.08/0.66 vs V68 2.19/1.00/0.42 - beats V68 2021-24 and since 2025 but not 2017-20; worst drop -46%). Supertrend, regression slope and ADX beat holding with luck 99-100% but a neighbour failed; MACD 99.5%, Ichimoku/Aroon 99%, Heikin-Ashi 100% (lost to holding); ATH zone 90.5%, stochastic 92%, choppiness 30%, variance ratio 26.5% | Chandelier passes vs holding, not vs V68 |
| V114 | Hunt round 1 (bar: beat V68 every period, luck 99%+, neighbours, AND beat V68 on BTC): V68 x chandelier, half V68 + half chandelier/supertrend, vote of five, score squared, momentum vote, channel score, ADX boost, downside sizing, wide score, V68 x supertrend, smoothed V68 | **V68 x supertrend passed every ETH test** (Sharpe 2.41/1.06/0.71 v 2.19/1.00/0.42, worst drop -32% v -37%, neighbours held) **but failed the BTC check** (lost since 2025: -0.08 v 0.14). Vote of five and ADX boost beat V68 every period but neighbours failed. Others trailed V68 somewhere | No GOOD rule; V68 x supertrend = ETH only |
| V115 | Hunt round 2 (same GOOD bar; on/off filters now get the strict switch-sliding luck test): cloud, Aroon, MACD, slope, chandelier-stop, deep-bear and strong-downtrend filters on V68; ATR, EWMA, smooth-price and two-speed sizing; double trailing-stop check | none GOOD. Aroon filter 2.61 v 2.19 in 2017-20 (luck 100%) but lost 2021-24; no-strong-downtrend beat V68 every period but luck 94.5%; ATR sizing beat V68 every period, luck 100%, x1.3 neighbour failed | No GOOD rule |
| V116 | Hunt round 3: dual-coin score (ETH+BTC average), persistent score, asymmetric band, full-trend boost, cautious vol, hysteresis, slope score, median score, risk by trend, drawdown brake, re-entry delay, euphoria trim | none GOOD. Dual-coin score beat V68 every period (2.29/1.16/0.51 v 2.19/1.00/0.42, luck 100%) but x1.3 neighbour failed; persistent/boost/median 99-99.5% but trailed V68 somewhere; brake 52.5%, euphoria trim 18.5% | No GOOD rule |
| V117 | Hunt round 4: ETH+BTC portfolios vs V68 on ETH (split half/half, stronger score takes all, idle cash to BTC, 70/30 momentum tilt); luck slides both coins' weights together; confirmation on BTC+LTC | none GOOD. Split (2.53/1.08/0.48 v 2.19/1.00/0.42) and stronger score (2.31/1.12/0.49) beat V68 every period with luck 100% but the x1.3 neighbour failed; idle cash and tilt trailed V68 in one period | No GOOD rule |
| V118 | Overnight 3: jump-day filter on V68 (off after 2+ moves over 3 sd in 60 days), summer doldrums filter (V68 off June-August), down-day resilience (ETH falls less than BTC on BTC's down days) | jump filter luck 65.5%, summer 59.5%, resilience 74% (+32.6% since 2025 but -81% worst drop). Filter smoke tests had low power: V68 already avoids planted losing spells | Fails (none) |
| V119 | Twelve new ideas: learning machine (logistic regression retrained yearly), volume-divergence filter, RSI bullish divergence, ribbon expansion, opening-range breakout day, volume profile (180-day point of control), anchored VWAP from the 365-day low, triple screen, renko 5%, weekly-open and monthly-open filters on V68, last month's range breakout | none passed. Volume profile beat holding every period but luck 98% (PROMISING; -77% worst drop); ribbon 98% (lost to holding 2021-24); monthly open 97%, weekly open 94.5%, last month's range 93.5% (beat holding, x1.3 failed); learning machine 81% (-32.5% since 2025); renko 85.5%, triple screen 84%, anchored VWAP 60.5%, opening-range 42%, RSI divergence 25.5%, volume divergence 5.5% | Fails (none); volume profile joins near misses |
| V120 | Overnight 4: overhead supply (share of 90-day volume traded above today's close; buy under 30% above the 50-day avg, sell over 60%), breakout frequency (new 20-day highs in 60 days: buy at 6+, sell at 1 or fewer), money flow index (volume-weighted RSI: buy over 60, sell under 40) | **Overhead supply PASSES robust vs holding** (luck 99.5%, both neighbours; Sharpe 1.77/0.91/0.68 vs V68 2.19/1.00/0.41 - beats V68 only since 2025, +34.1% v +16.2%; worst drop -52%). Money flow luck 100% but lost to holding 2021-24 (x1.3 failed); breakout frequency 85.5% (-50.8% since 2025) | Overhead supply passes vs holding, not vs V68 |
| V121 | Twenty-four DAY-TRADING ideas on hourly ETH (2016-06 on), judged at 0.10% per side: Asia range breakout, US open momentum, RSI bounce, band reversion/breakout, yesterday's high, three red hours, big-hour follow/fade, volume spike, EMA 9/21, MACD, stochastic cross, inside-hour, hammer, engulfing, Heikin-Ashi, supertrend, zigzag, trend + hourly dip, 48h z-score, walk-forward best hours, volatility breakout, 24h momentum | **none passed; fees kill day trading.** Several have a real edge BEFORE fees: volatility breakout gross Sharpe 3.13/1.18/0.58 (luck 100%) but 2.65/0.43/-0.16 at 0.10%; yesterday's high gross 1.69/1.25/0.73 -> 1.09/0.28/-0.27; Asia breakout, zigzag, band breakout, EMA 9/21 similar. Every rule lost money since 2025 at 0.10%. Mean-reversion ideas (RSI bounce, bands, hammer, engulfing, z-score) lost even before fees | Fails (none) |
| V122 | Overnight 5: intraday chop filter on V68 (Parkinson range vol / close-to-close vol above its 365-day median -> off), fresh highs (365-day high set within 30 days -> buy, older than 90 -> sell), last month green (hold all month after a green calendar month) | none passed. Last month green beat holding every period, luck 97.5% (PROMISING; Sharpe 1.70/0.89/0.56, +26.4% since 2025 v V68 +16.8%; the -2% neighbour failed); fresh highs 95% (-25.6% since 2025); chop filter 40% | Fails (none); last month green joins near misses |
| V123 | Overnight 6: all timeframes green (day, week and month all up -> buy; two of three down -> sell), perfect order (20 > 50 > 100 > 200-day averages stacked, close above the 20-day -> buy; 20 under 50 -> sell), market dispersion filter on V68 (cross-coin spread of 7-day returns above its 365-day median -> off) | none passed. Perfect order beat holding every period with both neighbours, luck 97% (PROMISING; Sharpe 1.74/1.01/-0.06, -6.3% since 2025); all timeframes green luck 99.5% but lost to holding in a period (x0.7 failed); dispersion filter 15% | Fails (none); perfect order joins near misses |
| V124 | Overnight 7: weekly pivot points (above last week's R1 -> buy, below the pivot -> sell), Coppock curve (daily version: 304-day weighted average of 425+335-day rate of change; hold while above 0 and rising), vortex indicator (VI+ crosses above VI- -> buy) | none passed. Weekly pivot beat holding every period with luck 100% (Sharpe 2.12/0.93/0.08) but the lower-level neighbour failed and it is -1.9% since 2025; vortex 99% but lost to holding 2021-24 (+21.3% since 2025); Coppock 87.5% (smoke test had low power on this very slow rule) | Fails (none) |
| V125 | Overnight 8: TRIX (triple-smoothed EMA rate of change crossing its signal above 0), Know Sure Thing (weighted smoothed ROCs crossing a signal), Elder ray (buy a bear-power dip that is recovering while the 13-day EMA rises; sell when the EMA turns down) | **Elder ray PASSES robust vs holding** (luck 100%, both neighbours; Sharpe 2.12/0.94/0.48 v V68 2.19/1.00/0.43, worst drop -34% v -37%, +23.0% since 2025 v +17.2% - close to V68 but not ahead in every period). TRIX luck 100% but lost to holding 2021-24; KST 93% | Elder ray passes vs holding, not vs V68 |
| V126 | Overnight 9: True Strength Index (crossing its signal above 0), Mass index bulge (above 27 then below 26.5, close above the 9-day EMA -> buy; below the 50-day -> sell), Ultimate oscillator (buy above 60, sell below 45) | none passed. TSI and Mass index luck 98.5%, Ultimate 97.5%, but all three lost to holding in 2021-24 and trail V68 since 2025 (TSI +6.0%, Mass -4.6%, Ultimate -2.7% v +17.1%). Mass-index smoke test had low power (rare signal) | Fails (none) |
| V127 | Overnight 10: Chaikin money flow (20-day; buy above +0.10, sell below -0.05), Hull moving average (55-day; buy when it turns up with the close above it, sell when it turns down), force index (13-day EMA of price change x volume crossing 0 above the 50-day average) | none passed. Hull MA luck 100% and beat V68 in 2017-20 and since 2025 (2.23/0.62/0.65 v 2.19/1.00/0.42, +33.9% since 2025) but lost to holding 2021-24; force index 99.5% but lost to holding 2021-24; Chaikin 89.5% (-71% worst drop) | Fails (none) |
| V128 | Overnight 11: Schaff trend cycle (double-stochastic MACD rising through 25 -> buy, falling through 75 -> sell), Fisher transform (turn up below 0 -> buy, turn down above 0 -> sell), ease of movement (14-day crossing 0 above the 50-day average) | none passed. Ease of movement beat holding every period with luck 100% (2.01/1.04/0.17) but both neighbours failed and it is +2.0% since 2025; Schaff 98% but -45.4% since 2025; Fisher 9.5% | Fails (none) |
| V129 | Overnight 12: Williams alligator (lips > teeth > jaw with the close above the lips -> buy; lips under teeth -> sell), balance of power (14-day average of (close-open)/(high-low): buy above +0.10, sell below -0.05), accumulation/distribution line (above its 50-day EMA with the close above the 50-day average) | none passed. Alligator luck 100% and balance of power 99.5% but both lost to holding 2021-24 (+26.6% and +34.6% since 2025 v V68 +16.7%); A/D line 97% and lost to holding 2017-20 (-61% worst drop) | Fails (none) |
| V130 | Overnight 13: detrended price oscillator (causal 20-day; crosses above 0 over the 100-day average -> buy, below -2% -> sell), price volume trend (crossing its 30-day EMA above the 50-day average), Klinger oscillator (34/55 volume force crossing its 13-day signal above 0) | none passed. Klinger luck 100%, worst drop only -23%, Sharpe 1.15 and +64.6% since 2025 (v V68 0.43 / +17.3%), but lost to holding 2021-24 (0.69 v 0.87) and both neighbours failed; DPO 97.5% (lost 2021-24); PVT 81% | Fails (none) |
| V131 | Overnight 14: Elder impulse (13-day EMA and MACD histogram both rising -> buy, both falling -> sell), negative volume index (index moving only on lower-volume days, above its 255-day EMA), Qstick (20-day average of (close-open)/close: buy above +0.2%, sell below -0.1%) | none passed. Elder impulse beat holding every period with luck 99.0% but the x0.7 neighbour failed and it is -18.1% since 2025; Qstick luck 100% and +35.3% since 2025 but lost to holding 2021-24 (0.30 v 0.87); NVI 50.5% | Fails (none) |
| V132 | Overnight 15: McGinley dynamic (20-day self-adjusting average: close above it and rising -> buy, below -> sell), Connors RSI (3-day RSI + streak RSI + 100-day return rank below 15 above the 200-day average -> buy; above 70 or below the 200-day -> sell), Tillson T3 (8-day six-EMA blend turning up/down) | **Tillson T3 PASSES robust vs holding** (luck 100%, both neighbours; Sharpe 1.86/1.06/0.13, worst drop -48%) but trails V68 (2.19/1.00/0.41) and is -2.0% since 2025 v V68 +16.4%. McGinley 74.5%, Connors 63.5% (both had low smoke-test power) | T3 passes vs holding, not vs V68 |

## Since 2025 (STRESS costs, ETH -59%, BTC -53%)

From `since2025.py` (2026-12-17). Leaders here mostly FAILED other periods, so this is a look back, not a pick list.

| Strategy | Return | Worst fall | $100+$100/mo ($2,400 in) |
|---|---|---|---|
| V68 long/short (paper futures) | +97% | -27% | $3,864 |
| V68 + ETH/BTC ratio (failed 2021-24) | +78% | -17% | $3,285 |
| V52 live swing bot rule | +34% | -17% | $2,731 |
| V68 + mood filter (withdrawn) | +33% | -19% | $2,655 |
| V78 adaptive crossover (failed robustness) | +35% | -26% | $2,429 |
| V68 (live) | +15% | -24% | $2,543 |
| V68 on ETH+BTC 50/50 | +8% | -23% | $2,497 |
| Hold ETH | -59% | -73% | $1,353 |
| Hold BTC | -53% | -66% | $1,270 |

## Paper trackers running

| Tracker | What it does |
|---|---|
| BTC paper bot (daily) | 100-day trend, monthly buying, zero-fee grid side by side |
| ETH short tracker (twice an hour) | paper shorts on Coinbase US futures prices using the live rule mirrored |
| V68 paper tracker (daily 00:41 UTC, from 2026-12-17) | V68 trend ensemble on ETH vs plain monthly buying, $100 + $100/month each |
| V68 long/short paper tracker (daily 00:47 UTC, from 2026-12-17) | V68 with paper shorts on Coinbase US futures prices vs long-only, $100 + $100/month each; opened 69% short at $1,421 |
| Flock paper tracker (daily 00:53 UTC, from 2026-12-18) | Flock, half Flock + half V68, V101 flow-through and the V102 19-rule everything blend vs plain monthly buying, $100 + $100/month each (flow-through and the blend added once PR #9 is merged) |

---

## What we learned (patterns across all 88 versions)

1. **Trend-following on daily candles is the only thing that keeps working**: 100-day rule, V68,
   flock, adaptive crossover, vote, EMA. They all make money mostly by stepping
   aside during crashes.
2. **Buying dips loses** in crypto: RSI dips, reversion, ambush, deep discounts, fear
   buying, bear bounces.
3. **Fast trading loses to fees**: intraday, daily targets, hour-of-day, scalps.
   0.1-0.2% per round trip every day is 35-70% a year.
4. **Outside data rarely helps**: sentiment, attention, fees, on-chain, outside
   markets, options skew (too little history to judge).
5. **Sizing is a dial, not an edge**: bigger bets = bigger gains and bigger falls.
6. **Single lucky settings don't survive**: the V79 mood filter looked great at one
   setting and failed at its neighbours. Any new pass must be checked on nearby
   settings and on BTC before it's trusted.
7. **Nothing reached 1% a day** or 1-2% a week steadily. The best (V68) averages
   very roughly 0.1-0.2% a day in good years, with long flat stretches in cash.

## What we're missing (gaps worth filling)

1. **Real out-of-sample proof.** Every test reuses the same 2017-2026 ETH history.
   After ~200 variants some "passes" are luck. The only clean test left is
   *forward paper trading*: V68 paper tracker added 2026-12-17 and V68 is live on half the account; the BTC-agreement add-on is not on paper yet.
2. **Earning something while in cash.** Trend strategies sit in cash 50-65% of the
   time. A few percent a year on idle cash (where your account allows it) would add
   more, more reliably, than most signals tested.
3. **Cheaper execution.** Tested in V82: zero-fee limit orders barely help V68
   (it trades too rarely for fees to matter) and faster versions don't gain enough.
4. **The short side of V68** in bear markets via Coinbase US futures (long/short V68
   made +115% in 2025-now in V68's own test) has not been paper-tracked.
5. **Diversifying the trend book**: V68 on ETH+BTC 50/50 gave the best deposit result
   ($12,718 vs $11,547 ETH only). A wider basket with the same rule is untested.
6. **Combining the near-winners** (V79): blends cut the worst fall (-16% to -31%) but made less money than V68.
7. **Order-book data** and **liquidation data**: no free history, so these can't be
   tested honestly yet.

Last updated 2026-12-20 after V132.
