// Tidemarket — Hold or Sell?
// A complete fishing game whose twist is a LIVE FISH MARKET: every species
// has a price that ticks up and down all day. Catching is only half the game;
// the other half is deciding, for every fish in your basket, whether to sell
// now or hold and gamble on the next tick — while the fish slowly go stale.
// Cast with aim+power from three spots (shallows, reed beds, deep channel —
// where you stand changes what bites and how hard it fights), hook on the
// bite, fight with a tension meter (hold to reel, release through surges or
// the line snaps), fill the basket, watch the ticker, sell into a spike, and
// spend the coins on rod / lure / ice basket.
import { SPECIES, UPGRADES, SPOTS, DAY_SECONDS, TICK_SECONDS, FRESH_SECONDS } from './config.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { drawFish } from './fish-art.js';
import { nextPrice, hottestSpecies, ratioLabel, sellAdvice, nextMarketEvent, applyMarketEvent, forecastLabel } from './market.js';
import { drawStoneWall, drawPierProps, drawUnderwaterLife, drawForegroundReeds, drawSailboats } from './scenery.js';

const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 1280, H = 720, PANEL_X = 952, WATER_Y = 452;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = 1234567;
for (const c of (params.get('seed') || 'tidemarket')) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const rr = (a, b) => a + rnd() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------- state ----------------
const S = {
  mode: 'title',           // title | aim | cast | wait | bite | fight | caught | summary
  paused: false, t: 0, day: 1, dayT: 0,
  coins: 40, caught: 0, soldToday: 0, earnedToday: 0, biggest: null,
  basket: [],              // {sp, kg, fresh}
  log: [],                 // strings, newest first
  prices: {}, prevPrices: {}, tickT: TICK_SECONDS, flash: {}, history: {},
  upgrades: { rod: 0, lure: 0, basket: 0 },
  power: 0, powerDir: 1, charging: false,
  bobber: null, biteT: 0, waitT: 0, shadow: null,
  fight: null, lastCatch: null, msg: '', msgT: 0,
  particles: [], ripples: [], holding: false, reelClickT: 0,
  buttons: [], spot: 1, // index into SPOTS: where along the wall you fish
  journal: [],           // species ids ever landed: the collection log
  forecast: null,        // next market event, named ticks ahead
  newSpecies: false,     // last catch was a first for the journal
};
const spot = () => SPOTS[S.spot];
for (const sp of SPECIES) { S.prices[sp.id] = sp.base; S.prevPrices[sp.id] = sp.base; S.history[sp.id] = [sp.base]; }
S.forecast = nextMarketEvent(SPECIES, rnd);
const basketCap = () => 6 + S.upgrades.basket * 4;
const tensionCap = () => 1 + S.upgrades.rod * 0.35;
const freshLimit = () => FRESH_SECONDS * (1 + S.upgrades.basket * 0.7);
const fightLen = (f) => 152 + f.kg * 34;
const fishValue = (f) => Math.round(f.kg * S.prices[f.sp.id] * (f.fresh > 0 ? 1 : 0.35));
const basketValue = () => S.basket.reduce((a, f) => a + fishValue(f), 0);
function say(m) { S.msg = m; S.msgT = 3.2; document.getElementById('status').textContent = m; }
function addLog(m) { S.log.unshift(m); S.log = S.log.slice(0, 6); }

// ---------------- market ----------------
function marketTick() {
  // the forecast event counts down each tick and lands as a real shock:
  // reading it is how a held basket becomes a planned sale
  if (!S.forecast) S.forecast = nextMarketEvent(SPECIES, rnd);
  S.forecast.ticks--;
  let landed = null;
  if (S.forecast.ticks <= 0) { landed = S.forecast; S.forecast = nextMarketEvent(SPECIES, rnd); }
  for (const sp of SPECIES) {
    S.prevPrices[sp.id] = S.prices[sp.id];
    S.prices[sp.id] = nextPrice(sp, S.prices[sp.id], rnd);
    if (landed && landed.id === sp.id) S.prices[sp.id] = applyMarketEvent(sp, S.prices[sp.id], landed);
    S.flash[sp.id] = S.prices[sp.id] > S.prevPrices[sp.id] ? 1 : S.prices[sp.id] < S.prevPrices[sp.id] ? -1 : 0;
    S.history[sp.id].push(S.prices[sp.id]);
    if (S.history[sp.id].length > 24) S.history[sp.id].shift();
  }
  if (landed) {
    say(landed.dir > 0
      ? `🔥 ${landed.name} demand lands — $${S.prices[landed.id]}/kg! Sell into it!`
      : `📉 ${landed.name} glut hits — $${S.prices[landed.id]}/kg. Hold or cut losses?`);
    sfx.tick(landed.dir > 0);
    addLog(landed.dir > 0 ? `🔥 ${landed.name} demand ▲ $${S.prices[landed.id]}/kg` : `📉 ${landed.name} glut ▼ $${S.prices[landed.id]}/kg`);
    return;
  }
  const hot = hottestSpecies(SPECIES, S.prices);
  if (S.prices[hot.id] / hot.base > 1.7) { say(`🔥 ${hot.name} demand spikes — $${S.prices[hot.id]}/kg! Sell now?`); sfx.tick(true); }
}

// ---------------- fishing flow ----------------
function pickSpecies(power) {
  // Longer cast, better lure and a deeper spot all pull rarer species up;
  // the shallows mostly serve sprat and mullet, however hard you cast.
  const lureBoost = 1 + S.upgrades.lure * 1.1, deepBoost = (0.6 + power) * spot().rareBias;
  let total = 0; const w = SPECIES.map((sp, i) => {
    const rare = i / (SPECIES.length - 1);
    const v = sp.rarity * (rare > 0.45 ? lureBoost * deepBoost : 1 / Math.max(0.4, spot().rareBias));
    total += v; return v;
  });
  let x = rnd() * total;
  for (let i = 0; i < SPECIES.length; i++) { x -= w[i]; if (x <= 0) return SPECIES[i]; }
  return SPECIES[0];
}
function startCharge() { if (S.mode === 'aim') { S.charging = true; S.power = 0; S.powerDir = 1; } }
function releaseCast() {
  if (S.mode !== 'aim' || !S.charging) return;
  S.charging = false; S.mode = 'cast';
  const tx = 330 + S.power * 520, ty = WATER_Y + 26 + S.power * 120;
  S.bobber = { x: 238, y: 300, tx, ty, t: 0, power: S.power };
  sfx.cast();
}
function landBobber() {
  S.mode = 'wait';
  S.waitT = rr(1.6, 4.2) / ((1 + S.upgrades.lure * 0.25) * spot().biteSpeed);
  S.shadow = { x: S.bobber.tx + rr(-260, 260), y: S.bobber.ty + rr(14, 60), sp: pickSpecies(S.bobber.power) };
  splash(S.bobber.tx, S.bobber.ty, 14); sfx.splash();
  say('The lure settles… watch the shadow. Hook the instant it strikes!');
}
function startBite() {
  S.mode = 'bite'; S.biteT = 1.15; sfx.bite();
  splash(S.bobber.x, S.bobber.y, 22); say('!! STRIKE — hook it NOW (Space / click) !!');
}
function hook() {
  if (S.mode === 'bite') {
    const sp = S.shadow.sp, kg = +rr(sp.kg[0], sp.kg[1]).toFixed(1);
    S.mode = 'fight';
    S.fight = { sp, kg, dist: 1, tension: 0.25, surge: 0, surgeT: rr(1, 2), slackT: 0,
      x: S.bobber.x, y: S.bobber.y, leap: 0, leapT: rr(0.6, 1.4), fightScale: spot().fightScale };
    sfx.hook(); splash(S.bobber.x, S.bobber.y, 30, true);
    say(`Hooked a ${sp.name} (${kg} kg)! HOLD to reel, RELEASE through surges.`);
  } else if (S.mode === 'wait') {
    S.mode = 'aim'; S.bobber = null; say('Too soon — you yanked the lure away. Cast again.');
  }
}
function landFish() {
  const f = S.fight; S.fight = null; S.bobber = null;
  S.caught++; S.lastCatch = { sp: f.sp, kg: f.kg, fresh: freshLimit() };
  S.newSpecies = !S.journal.includes(f.sp.id);
  if (S.newSpecies) { S.journal.push(f.sp.id); addLog(`📖 New species: ${f.sp.name} (${S.journal.length}/${SPECIES.length})`); }
  if (!S.biggest || f.kg > S.biggest.kg) S.biggest = { name: f.sp.name, kg: f.kg };
  S.mode = 'caught'; sfx.caught(); splash(300, WATER_Y + 10, 36, true);
  say(`${f.sp.name} landed! Worth $${fishValue(S.lastCatch)} right now.`);
}
function keepCatch() {
  if (!S.lastCatch) return;
  if (S.basket.length >= basketCap()) { say('Basket is full! Sell something first (S).'); return; }
  S.basket.push(S.lastCatch);
  addLog(`🧺 ${S.lastCatch.sp.name} ${S.lastCatch.kg}kg → basket`);
  S.lastCatch = null; S.mode = 'aim';
  say('In the basket. Hold for a price rise — but it will go stale…');
}
function sellCatchNow() {
  if (!S.lastCatch) return;
  const v = fishValue(S.lastCatch);
  S.coins += v; S.earnedToday += v; S.soldToday++;
  addLog(`💰 ${S.lastCatch.sp.name} ${S.lastCatch.kg}kg sold $${v}`);
  S.lastCatch = null; S.mode = 'aim'; sfx.coin();
  say(`Sold on the spot for $${v}.`);
}
function sellAll() {
  if (!S.basket.length) { say('Basket is empty — nothing to sell.'); return; }
  const v = basketValue(), n = S.basket.length;
  S.coins += v; S.earnedToday += v; S.soldToday += n; S.basket = [];
  addLog(`💰 Sold ${n} fish for $${v}`);
  sfx.coin(); say(`Sold the whole basket: +$${v}. Coins: $${S.coins}.`);
}
function buy(id) {
  const up = UPGRADES.find(u => u.id === id), lvl = S.upgrades[id];
  if (lvl >= 3) { say(`${up.name} is maxed out.`); return; }
  const cost = up.costs[lvl];
  if (S.coins < cost) { say(`Need $${cost} for ${up.name} — you have $${S.coins}. Sell fish!`); return; }
  S.coins -= cost; S.upgrades[id]++;
  addLog(`🛠 ${up.name} → Lv${S.upgrades[id]}`);
  sfx.coin(); say(`${up.name} upgraded to level ${S.upgrades[id]}.`);
}
function changeSpot(dir) {
  if (S.mode !== 'aim') { say('Finish this cast first — then move along the wall.'); return; }
  S.spot = (S.spot + dir + SPOTS.length) % SPOTS.length;
  sfx.tick(false);
  say(`🎯 ${spot().name} — ${spot().tag}. Cast when ready.`);
}
function endDay() {
  S.mode = 'summary'; S.fight = null; S.bobber = null;
  if (S.basket.length) { const v = basketValue(); S.coins += v; S.earnedToday += v; S.soldToday += S.basket.length; S.basket = []; }
}
function nextDay() {
  S.day++; S.dayT = 0; S.soldToday = 0; S.earnedToday = 0; S.caught = 0; S.biggest = null;
  for (const sp of SPECIES) { S.prices[sp.id] = Math.max(2, Math.round(sp.base * rr(0.8, 1.25))); S.history[sp.id] = [S.prices[sp.id]]; }
  S.mode = 'aim'; say(`Day ${S.day} — the market bell rings. Prices reset overnight.`);
}
function splash(x, y, n, big = false) {
  for (let i = 0; i < n; i++) S.particles.push({ x, y, vx: rr(-130, 130), vy: rr(-260, -60) * (big ? 1.4 : 1), life: rr(0.4, 0.9), r: rr(2, big ? 7.5 : 4) });
  S.ripples.push({ x, y, r: 6, life: 1 });
}

// ---------------- update ----------------
function update(dt) {
  if (S.paused) return;
  S.t += dt; if (S.msgT > 0) S.msgT -= dt;
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const r of S.ripples) { r.r += 46 * dt; r.life -= dt * 0.8; }
  S.ripples = S.ripples.filter(r => r.life > 0);
  if (S.mode === 'title' || S.mode === 'summary') return;

  S.dayT += dt;
  if (S.dayT >= DAY_SECONDS) { endDay(); return; }
  S.tickT -= dt;
  if (S.tickT <= 0) { S.tickT = TICK_SECONDS; marketTick(); }
  for (const f of S.basket) f.fresh -= dt;

  if (S.mode === 'aim' && S.charging) {
    S.power += S.powerDir * dt * 1.15;
    if (S.power > 1) { S.power = 1; S.powerDir = -1; }
    if (S.power < 0) { S.power = 0; S.powerDir = 1; }
  }
  if (S.mode === 'cast' && S.bobber) {
    const b = S.bobber; b.t += dt / 0.75;
    b.x = lerp(238, b.tx, b.t);
    b.y = lerp(300, b.ty, b.t) - Math.sin(Math.min(1, b.t) * Math.PI) * 190;
    if (b.t >= 1) { b.x = b.tx; b.y = b.ty; landBobber(); }
  }
  if (S.mode === 'wait' && S.bobber) {
    S.bobber.y = S.bobber.ty + Math.sin(S.t * 2.4) * 3;
    if (S.shadow) { S.shadow.x += (S.bobber.x - S.shadow.x) * dt * 0.55; S.shadow.y += (S.bobber.ty + 26 - S.shadow.y) * dt * 0.55; }
    S.waitT -= dt; if (S.waitT <= 0) startBite();
  }
  if (S.mode === 'bite') {
    S.biteT -= dt;
    if (S.biteT <= 0) { S.mode = 'aim'; S.bobber = null; say('It spat the hook. Cast again — deeper water, rarer fish.'); }
  }
  if (S.mode === 'fight' && S.fight) {
    const f = S.fight;
    f.surgeT -= dt;
    if (f.surgeT <= 0) { f.surge = rr(0.7, 1.3) * f.sp.fight * (f.fightScale || 1); f.surgeT = rr(1.1, 2.4); }
    f.surge = Math.max(0, f.surge - dt * 1.1);
    if (S.holding) {
      f.tension += dt * (0.55 + f.surge * 0.85);
      f.dist -= dt * (0.16 - f.surge * 0.05) * (f.tension < 0.75 ? 1 : 0.45);
      f.slackT = 0;
      S.reelClickT -= dt; if (S.reelClickT <= 0) { S.reelClickT = 0.09; sfx.reel(); }
    } else {
      f.tension -= dt * 0.85;
      f.dist += dt * 0.028 * f.sp.fight;      // it swims back out
      f.slackT += dt;
    }
    f.tension = clamp(f.tension, 0, tensionCap() + 0.25);
    f.dist = clamp(f.dist, 0, 1.15);
    const anchorX = 300 + f.dist * 520;
    f.x += (anchorX - f.x) * dt * 3;
    f.leapT -= dt;
    if (f.leapT <= 0) { f.leap = 1; f.leapT = rr(1.2, 2.6); splash(f.x, WATER_Y + 30 + f.dist * 90, 18, true); sfx.splash(true); }
    f.leap = Math.max(0, f.leap - dt * 1.6);
    f.y = WATER_Y + 30 + f.dist * 90 - Math.sin(f.leap * Math.PI) * 130;
    if (rnd() < dt * 6) splash(f.x + rr(-30, 30), WATER_Y + 30 + f.dist * 90, 3);
    if (f.tension >= tensionCap()) {
      S.fight = null; S.bobber = null; S.mode = 'aim'; sfx.snap();
      addLog(`💥 Line snapped — ${f.sp.name} escaped`);
      say('SNAP! The line broke. Release during surges, or buy a stronger rod.');
    } else if (f.slackT > 2.6) {
      S.fight = null; S.bobber = null; S.mode = 'aim';
      addLog(`🌊 ${f.sp.name} shook free (slack line)`);
      say('Too much slack — it shook the hook free.');
    } else if (f.dist <= 0.02) landFish();
  }
}

// ---------------- drawing helpers ----------------
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function mixHex(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}
function skyColors() {
  // Smooth dawn -> bright midday -> dusk, interpolated so midday is
  // unmistakably daylight and the light visibly travels all day.
  const p = clamp(S.dayT / DAY_SECONDS, 0, 1);
  const stops = [
    [0.0, ['#2f6da3', '#f08a4b', '#ffc46b']],
    [0.22, ['#2e7fb8', '#8fd0e8', '#ffe9c4']],
    [0.5, ['#1f8ac0', '#a8e0f0', '#fff6da']],
    [0.78, ['#3a6ea8', '#e8a37c', '#ffd9a0']],
    [1.0, ['#2b2d5c', '#c94f6d', '#ffb35c']],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const t = (p - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      return stops[i][1].map((c, j) => mixHex(stops[i - 1][1][j], c, t));
    }
  }
  return stops[stops.length - 1][1];
}
function drawScene() {
  const [top, mid, low] = skyColors();
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PANEL_X, WATER_Y);
  // sun low over the water
  const p = clamp(S.dayT / DAY_SECONDS, 0, 1);
  const sunX = lerp(180, 800, p), sunY = WATER_Y - 60 - Math.sin(p * Math.PI) * 210;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  sg.addColorStop(0, 'rgba(255,236,170,.95)'); sg.addColorStop(0.25, 'rgba(255,190,90,.55)'); sg.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = sg; ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 7); ctx.fill();
  // clouds: soft lit puffs with shaded bellies, drifting slowly
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 290 + S.t * (3 + i)) % 1150) - 110, cy = 62 + i * 42;
    const puffs = [[0, 0, 46], [42, 8, 34], [-44, 10, 30], [10, -16, 32], [-18, -10, 26]];
    ctx.fillStyle = p < 0.25 || p > 0.72 ? 'rgba(240,140,110,.35)' : 'rgba(90,110,140,.16)';
    for (const [dx, dy, r] of puffs) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy + 9, r * 1.45, r * 0.5, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,252,246,.95)';
    for (const [dx, dy, r] of puffs) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.45, r * 0.52, 0, 0, 7); ctx.fill();
    }
  }
  // layered headlands: far ridge pale, near ridge dark, lighthouse on top
  ctx.fillStyle = 'rgba(70,110,140,.45)';
  ctx.beginPath(); ctx.moveTo(380, WATER_Y);
  ctx.quadraticCurveTo(560, WATER_Y - 96, 730, WATER_Y - 62);
  ctx.quadraticCurveTo(860, WATER_Y - 38, PANEL_X, WATER_Y - 52);
  ctx.lineTo(PANEL_X, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(20,82,92,.85)';
  ctx.beginPath(); ctx.moveTo(560, WATER_Y); ctx.quadraticCurveTo(720, WATER_Y - 120, 860, WATER_Y - 46);
  ctx.lineTo(PANEL_X, WATER_Y - 30); ctx.lineTo(PANEL_X, WATER_Y); ctx.closePath(); ctx.fill();
  // pine silhouettes on the near ridge
  ctx.fillStyle = 'rgba(8,42,52,.9)';
  for (let i = 0; i < 9; i++) {
    const tx = 620 + i * 34, ty = WATER_Y - 62 - Math.sin(i * 1.3) * 16, th = 22 + (i % 3) * 7;
    ctx.beginPath(); ctx.moveTo(tx, ty - th); ctx.lineTo(tx - 8, ty); ctx.lineTo(tx + 8, ty);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f4f1de'; ctx.fillRect(806, WATER_Y - 128, 20, 66);
  ctx.fillStyle = '#e63946'; ctx.fillRect(806, WATER_Y - 112, 20, 13); ctx.fillRect(806, WATER_Y - 86, 20, 13);
  ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(816, WATER_Y - 134, 7, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,10,.16)';
  ctx.beginPath(); ctx.moveTo(816, WATER_Y - 134); ctx.lineTo(560, WATER_Y - 60); ctx.lineTo(580, WATER_Y - 6); ctx.closePath(); ctx.fill();
  // birds
  ctx.strokeStyle = 'rgba(8,40,54,.8)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const bx = 300 + i * 130 + Math.sin(S.t * 0.4 + i) * 22, by = 92 + i * 26 + Math.cos(S.t + i) * 5, f = Math.sin(S.t * 6 + i * 2) * 5;
    ctx.beginPath(); ctx.moveTo(bx - 13, by + f); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + f); ctx.stroke();
  }
  // water
  const wg = ctx.createLinearGradient(0, WATER_Y, 0, H);
  wg.addColorStop(0, '#1ba8b8'); wg.addColorStop(0.35, '#0d7f92'); wg.addColorStop(1, '#07586e');
  ctx.fillStyle = wg; ctx.fillRect(0, WATER_Y, PANEL_X, H - WATER_Y);
  // depth bands so the water darkens in steps toward the harbour floor
  ctx.fillStyle = 'rgba(4,60,84,.16)'; ctx.fillRect(0, WATER_Y + 92, PANEL_X, H - WATER_Y - 92);
  ctx.fillStyle = 'rgba(3,44,66,.20)'; ctx.fillRect(0, WATER_Y + 178, PANEL_X, H - WATER_Y - 178);
  drawSailboats(ctx, S.t, WATER_Y);
  // sun glitter path
  for (let i = 0; i < 70; i++) {
    const gy = WATER_Y + 8 + (i * 37) % (H - WATER_Y - 16);
    const spread = 30 + (gy - WATER_Y) * 0.55;
    const gx = sunX + Math.sin(i * 12.9898) * spread + Math.sin(S.t * 2 + i) * 6;
    ctx.fillStyle = `rgba(255,220,140,${0.16 + 0.3 * Math.abs(Math.sin(S.t * 1.7 + i * 1.3))})`;
    ctx.fillRect(gx, gy, 16 + (i % 4) * 9, 3);
  }
  // wave lines
  ctx.strokeStyle = 'rgba(205,248,255,.38)'; ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    ctx.beginPath();
    for (let x = 0; x <= PANEL_X; x += 24) {
      const y = WATER_Y + 16 + row * 36 + Math.sin(x * 0.02 + S.t * 1.6 + row * 1.7) * 3.4;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // underwater silhouettes drifting
  for (let i = 0; i < 6; i++) {
    const fx = ((i * 197 + S.t * (9 + i * 3)) % (PANEL_X + 160)) - 80;
    const fy = WATER_Y + 70 + (i * 53) % 170;
    drawFish(ctx, fx, fy, 60 + (i % 3) * 24, SPECIES[i % SPECIES.length], 0, false, 0.22);
  }
  drawUnderwaterLife(ctx, S.t, WATER_Y, H, PANEL_X);
  drawSpotScenery();
  // ripples + particles
  for (const r of S.ripples) {
    ctx.strokeStyle = `rgba(220,250,255,${r.life * 0.7})`; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,252,255,.92)';
  for (const p of S.particles) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
}
function drawSpotScenery() {
  // The three spots are places, not menu rows: pale sand in the shallows,
  // reed beds mid-harbour, a channel buoy over dark deep water. The spot
  // you are fishing gets a gold ring and a sign so the choice reads.
  // shallows: sunlit sand patch
  ctx.fillStyle = 'rgba(240,220,160,.35)';
  ctx.beginPath(); ctx.ellipse(SPOTS[0].x, WATER_Y + 120, 130, 34, 0, 0, 7); ctx.fill();
  // reed beds: swaying stems with seed heads
  for (let i = 0; i < 16; i++) {
    const rx = SPOTS[1].x - 70 + i * 9, sway = Math.sin(S.t * 1.4 + i * 0.9) * 6;
    const rh = 40 + (i % 4) * 10;
    ctx.strokeStyle = i % 2 ? '#2d6a4f' : '#40916c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(rx, WATER_Y + 44);
    ctx.quadraticCurveTo(rx + sway * 0.4, WATER_Y + 44 - rh * 0.6, rx + sway, WATER_Y + 44 - rh);
    ctx.stroke();
    ctx.fillStyle = '#7f4f24';
    ctx.beginPath(); ctx.ellipse(rx + sway, WATER_Y + 40 - rh, 4.5, 11, sway * 0.02, 0, 7); ctx.fill();
  }
  // deep channel: dark trench + bobbing buoy
  ctx.fillStyle = 'rgba(2,30,48,.3)';
  ctx.beginPath(); ctx.ellipse(SPOTS[2].x, WATER_Y + 130, 110, 44, 0, 0, 7); ctx.fill();
  const buoyY = WATER_Y + 34 + Math.sin(S.t * 2) * 4;
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.moveTo(SPOTS[2].x - 16, buoyY); ctx.lineTo(SPOTS[2].x + 16, buoyY);
  ctx.lineTo(SPOTS[2].x + 8, buoyY - 26); ctx.lineTo(SPOTS[2].x - 8, buoyY - 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(SPOTS[2].x - 12, buoyY - 14, 24, 7);
  ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(SPOTS[2].x, buoyY - 32, 6, 0, 7); ctx.fill();
  // active-spot ring on the water
  const ax = spot().x;
  ctx.strokeStyle = 'rgba(255,214,10,.85)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.ellipse(ax, WATER_Y + 96, 104, 26, 0, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
}
function drawPierAndAngler() {
  // harbour wall of shaded stone blocks + wooden pier deck on posts
  drawStoneWall(ctx, H);
  // posts down into the water with foam collars
  for (const px of [262, 318]) {
    ctx.fillStyle = '#5b3a1e'; ctx.fillRect(px, 500, 17, 190);
    ctx.fillStyle = '#75502c'; ctx.fillRect(px, 500, 6, 190);
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(px + 8, WATER_Y + 118, 34, 8, 0, 0, 7); ctx.fill();
  }
  // deck planks
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#8a5a2b' : '#9c6a36';
    ctx.fillRect(28 + i * 54, 482 - i * 2, 50, 17);
    ctx.strokeStyle = 'rgba(60,36,14,.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(28 + i * 54, 482 - i * 2, 50, 17);
  }
  ctx.fillStyle = '#6e4520'; ctx.fillRect(24, 499, 332, 10);
  // wood grain + nail heads on the deck planks
  ctx.strokeStyle = 'rgba(70,42,16,.5)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(34 + i * 54, 489 - i * 2);
    ctx.quadraticCurveTo(56 + i * 54, 486 - i * 2, 74 + i * 54, 490 - i * 2); ctx.stroke();
    ctx.fillStyle = '#3b2a16';
    ctx.beginPath(); ctx.arc(36 + i * 54, 487 - i * 2, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(70 + i * 54, 487 - i * 2, 2.2, 0, 7); ctx.fill();
  }
  drawPierProps(ctx, S.t, WATER_Y);
  // basket prop with fish tails
  ctx.fillStyle = '#8a5a2b'; rr2(58, 452, 74, 52, 8); ctx.fill();
  ctx.fillStyle = '#a9713a'; for (let i = 0; i < 4; i++) ctx.fillRect(58, 458 + i * 12, 74, 5);
  const shown = Math.min(3, S.basket.length);
  for (let i = 0; i < shown; i++) drawFish(ctx, 78 + i * 20, 446, 44, S.basket[i].sp, -1.15 + i * 0.35, false, 0.95);
  text(`${S.basket.length}/${basketCap()}`, 95, 528, 17, '#dff6ff', 'center', 800);

  // angler: leaning back while fighting
  const lean = S.mode === 'fight' ? -0.16 - S.fight.tension * 0.12 : S.charging ? -0.08 : 0.03;
  const ax = 196, ay = 492;
  ctx.fillStyle = 'rgba(30,18,6,.35)';
  ctx.beginPath(); ctx.ellipse(ax + 6, ay + 4, 52, 9, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(ax, ay); ctx.scale(1.16, 1.16); ctx.rotate(lean);
  ctx.strokeStyle = '#17324a'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(-16, -4); ctx.moveTo(0, -64); ctx.lineTo(24, -6); ctx.stroke(); // legs
  ctx.fillStyle = '#10222b';                                                                // boots
  ctx.fillRect(-28, -8, 26, 9); ctx.fillRect(14, -10, 28, 9);
  ctx.fillStyle = '#e4572e'; rr2(-17, -128, 36, 70, 13); ctx.fill();                       // jacket
  ctx.fillStyle = '#c7431f'; rr2(-17, -128, 13, 70, 6); ctx.fill();                         // shaded side
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(-17, -96, 36, 9);                                 // belt stripe
  ctx.strokeStyle = 'rgba(90,30,10,.6)'; ctx.lineWidth = 2.4;                               // vest pockets
  ctx.strokeRect(-12, -122, 12, 14); ctx.strokeRect(4, -122, 12, 14);
  ctx.strokeStyle = '#d14e26'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(4, -108); ctx.lineTo(34, -80); ctx.stroke();                  // rear arm
  ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(8, -116); ctx.lineTo(44, -92); ctx.stroke();                  // arm to rod
  ctx.fillStyle = '#f4c08a'; ctx.beginPath(); ctx.arc(44, -92, 7, 0, 7); ctx.fill();         // hand
  ctx.fillStyle = '#f4c08a'; ctx.beginPath(); ctx.arc(2, -146, 17, 0, 7); ctx.fill();       // head
  ctx.fillStyle = '#8a5a3b'; ctx.beginPath(); ctx.arc(8, -136, 10, 0.2, 2.6); ctx.fill();   // beard
  ctx.fillStyle = '#10222b'; ctx.beginPath(); ctx.arc(11, -148, 2.6, 0, 7); ctx.fill();     // eye
  ctx.strokeStyle = 'rgba(90,30,10,.55)'; ctx.lineWidth = 2.2;                               // jacket zip
  ctx.beginPath(); ctx.moveTo(9, -126); ctx.lineTo(9, -62); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; rr2(-6, -134, 24, 11, 5); ctx.fill();                          // scarf
  ctx.fillStyle = '#d9a62e'; rr2(-14, -126, 10, 26, 4); ctx.fill();                         // scarf tail
  ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.ellipse(2, -158, 27, 8, -0.08, 0, 7); ctx.fill(); // hat brim
  ctx.beginPath(); ctx.ellipse(2, -166, 16, 11, 0, Math.PI, 0); ctx.fill();                 // hat top
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(-14, -161, 32, 5);                                // hat band
  ctx.restore();
  // rod: bends with tension / charge
  const bend = S.mode === 'fight' ? S.fight.tension * 46 : S.charging ? S.power * 26 : 6;
  const handX = ax + 54, handY = ay - 109 + lean * 70;
  const tipX = handX + 186 - bend * 0.7, tipY = handY - 142 + bend;
  ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(handX - 26, handY + 16);
  ctx.quadraticCurveTo(handX + 92, handY - 96, tipX, tipY); ctx.stroke();
  ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(handX + 6, handY + 8, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#17324a'; ctx.beginPath(); ctx.arc(handX + 6, handY + 8, 4, 0, 7); ctx.fill();
  return { tipX, tipY };
}
function drawLine(tip) {
  let target = null;
  if (S.mode === 'fight' && S.fight) {
    // line ends AT the fish's mouth, with a visible hook — the connection
    // the whole frame is about must never look like two separate drawings
    const mouthX = S.fight.x + fightLen(S.fight) * 0.48;
    target = { x: mouthX, y: S.fight.y + 4 };
  }
  else if (S.bobber) target = { x: S.bobber.x, y: S.bobber.y };
  else target = { x: tip.tipX + 26, y: tip.tipY + 74 + Math.sin(S.t * 2) * 4 };
  const taut = S.mode === 'fight';
  const sag = taut ? 8 : 46;
  for (const [style, width] of [['rgba(6,40,54,.55)', taut ? 7 : 5], [taut && S.fight.tension > 0.78 ? '#ff5964' : '#ffffff', taut ? 4 : 2.6]]) {
    ctx.strokeStyle = style; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo((tip.tipX + target.x) / 2, (tip.tipY + target.y) / 2 + sag, target.x, target.y);
    ctx.stroke();
  }
  if (S.mode === 'fight') { // hook + red bead at the mouth
    ctx.strokeStyle = '#e8f4f8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(target.x + 3, target.y + 7, 7, -0.4, 2.6); ctx.stroke();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(target.x, target.y, 5, 0, 7); ctx.fill();
  }
  if (!S.bobber && S.mode !== 'fight') { // dangling lure
    ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.ellipse(target.x, target.y + 8, 6, 11, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(target.x, target.y, 4, 0, 7); ctx.fill();
  }
}
function drawActors() {
  if ((S.mode === 'wait' || S.mode === 'bite') && S.shadow) {
    drawFish(ctx, S.shadow.x, S.shadow.y, 138, S.shadow.sp, Math.sin(S.t * 3) * 0.08, S.shadow.x > S.bobber.x, 0.55);
  }
  if (S.bobber && S.mode !== 'fight') {
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(S.bobber.x, S.bobber.y, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(S.bobber.x, S.bobber.y, 9, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#17324a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.bobber.x, S.bobber.y, 9, 0, 7); ctx.stroke();
    if (S.mode === 'bite') {
      ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(S.bobber.x, S.bobber.y - 66, 27, 0, 7); ctx.fill(); ctx.stroke();
      text('!', S.bobber.x, S.bobber.y - 64, 40, '#7c2d12', 'center', 900);
    }
  }
  if (S.mode === 'fight' && S.fight) {
    const f = S.fight, len = fightLen(f);
    const ang = f.leap > 0 ? -0.55 + f.leap * 0.5 : Math.sin(S.t * 7) * 0.14;
    // shadow on the water under the leaping fish sells its height
    ctx.fillStyle = 'rgba(3,40,56,.35)';
    ctx.beginPath(); ctx.ellipse(f.x, WATER_Y + 44 + f.dist * 80, len * 0.42, 13, 0, 0, 7); ctx.fill();
    // foam crown where the fish broke the surface — weight you can see
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 7; i++) {
      const fx = f.x - len * 0.32 + i * len * 0.11;
      ctx.beginPath(); ctx.ellipse(fx, WATER_Y + 34 + (i % 2) * 8, 24 - Math.abs(i - 3) * 3, 8, 0, 0, 7); ctx.fill();
    }
    drawFish(ctx, f.x, f.y, len, f.sp, ang, false, 1);
    // tension meter over the fish: named, with a red SNAP zone, so the
    // danger reads in the frame without knowing the game
    const mw = 300, mx = clamp(f.x - mw / 2, 24, PANEL_X - mw - 16), my = 130;
    ctx.fillStyle = 'rgba(4,34,46,.85)'; rr2(mx - 14, my - 44, mw + 28, 98, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,10,.65)'; ctx.lineWidth = 2.4; rr2(mx - 14, my - 44, mw + 28, 98, 14); ctx.stroke();
    text(`${f.sp.name} · ${f.kg} kg · $${Math.round(f.kg * S.prices[f.sp.id])}`, mx + mw / 2, my - 22, 24, '#ffffff', 'center', 900);
    ctx.fillStyle = '#123c4d'; rr2(mx, my, mw, 24, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,89,100,.6)'; rr2(mx + mw * 0.8, my, mw * 0.2, 24, 12); ctx.fill();
    const frac = clamp(f.tension / tensionCap(), 0, 1);
    ctx.fillStyle = frac > 0.8 ? '#ff5964' : frac > 0.55 ? '#ffb703' : '#2ec4b6';
    if (frac > 0.02) { rr2(mx, my, mw * frac, 24, 12); ctx.fill(); }
    text('TENSION', mx + 6, my + 12, 14, '#04222e', 'left', 900);
    text('SNAP!', mx + mw - 6, my + 12, 14, '#ffffff', 'right', 900);
    text(f.surge > 0.35 ? '⚠ SURGE — RELEASE!' : S.holding ? 'REELING…' : 'HOLD to reel', mx + mw / 2, my + 40, 19, f.surge > 0.35 ? '#ff8fa3' : '#bdefff', 'center', 900);
    // distance bar
    ctx.fillStyle = 'rgba(4,34,46,.6)'; rr2(mx, my + 54, mw, 8, 4); ctx.fill();
    ctx.fillStyle = '#ffd60a'; rr2(mx, my + 54, mw * (1 - clamp(f.dist, 0, 1)), 8, 4); ctx.fill();
  }
  if (S.mode === 'aim') {
    // aim arc + power meter
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.setLineDash([4, 9]); ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, pw = S.charging ? S.power : 0.55;
      const x = lerp(238, 330 + pw * 520, t), y = lerp(300, WATER_Y + 26 + pw * 120, t) - Math.sin(t * Math.PI) * 190;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    const mx = 330, my = 596, mw = 330;
    ctx.fillStyle = 'rgba(4,34,46,.78)'; rr2(mx - 14, my - 40, mw + 28, 84, 14); ctx.fill();
    text(S.charging ? 'RELEASE to cast!' : `🎯 ${spot().name} — HOLD to charge (A/D move)`, mx + mw / 2, my - 18, 18, '#ffffff', 'center', 800);
    ctx.fillStyle = '#123c4d'; rr2(mx, my, mw, 20, 10); ctx.fill();
    const pw = S.charging ? S.power : 0;
    const pg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    pg.addColorStop(0, '#2ec4b6'); pg.addColorStop(0.7, '#ffd60a'); pg.addColorStop(1, '#ff5964');
    ctx.fillStyle = pg; if (pw > 0.02) { rr2(mx, my, mw * pw, 20, 10); ctx.fill(); }
    text('shallow · common', mx, my + 34, 14, '#9fd8e8', 'left', 600);
    text('deep · RARE', mx + mw, my + 34, 14, '#ffd60a', 'right', 800);
  }
  if (S.mode === 'caught' && S.lastCatch) {
    const c = S.lastCatch, v = fishValue(c);
    ctx.fillStyle = 'rgba(4,34,46,.16)'; ctx.fillRect(0, 0, PANEL_X, H);
    ctx.fillStyle = 'rgba(30,18,6,.25)'; rr2(282, 218, 396, 276, 22); ctx.fill();
    ctx.fillStyle = '#fff8e7'; rr2(276, 210, 396, 276, 22); ctx.fill();
    ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 4; rr2(276, 210, 396, 276, 22); ctx.stroke();
    text('🎣 CAUGHT!', S.newSpecies ? 418 : 474, 246, 33, '#17324a', 'center', 900);
    if (S.newSpecies) {
      ctx.fillStyle = '#1a936f'; rr2(528, 228, 132, 34, 17); ctx.fill();
      text(`📖 NEW · ${S.journal.length}/${SPECIES.length}`, 594, 246, 16, '#ffffff', 'center', 900);
    }
    drawFish(ctx, 474, 318, 196, c.sp, -0.06, false, 1);
    text(`${c.sp.name} · ${c.kg} kg`, 474, 378, 26, '#17324a', 'center', 800);
    const ratio = S.prices[c.sp.id] / c.sp.base;
    text(`$${S.prices[c.sp.id]}/kg ${ratioLabel(c.sp, S.prices)} → $${v} · ${sellAdvice(c.sp, S.prices)}`,
      474, 408, 20, ratio >= 1.25 ? '#1a936f' : ratio <= 0.75 ? '#c0392b' : '#5b6b7a', 'center', 800);
    button(300, 428, 168, 44, `🧺 HOLD in basket`, '#1d7874', keepCatch, 16);
    button(480, 428, 168, 44, `💰 SELL now $${v}`, '#e4572e', sellCatchNow, 16);
  }
}
function button(x, y, w, h, label, color, fn, size = 16) {
  ctx.fillStyle = color; rr2(x, y, w, h, 11); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)'; rr2(x, y, w, h / 2, 11); ctx.fill();
  text(label, x + w / 2, y + h / 2 + 1, size, '#ffffff', 'center', 800);
  S.buttons.push({ x, y, w, h, fn });
}
function drawPanel() {
  const x = PANEL_X;
  const g = ctx.createLinearGradient(x, 0, W, 0);
  g.addColorStop(0, '#0a2e3d'); g.addColorStop(1, '#06222e');
  ctx.fillStyle = g; ctx.fillRect(x, 0, W - x, H);
  ctx.fillStyle = '#ffd60a'; ctx.fillRect(x, 0, 4, H);
  // header: day clock + coins
  const remain = Math.max(0, DAY_SECONDS - S.dayT);
  const phase = S.dayT / DAY_SECONDS < 0.33 ? '🌅 Dawn' : S.dayT / DAY_SECONDS < 0.72 ? '☀️ Midday' : '🌇 Dusk';
  text(`DAY ${S.day} · ${phase}`, x + 20, 30, 21, '#ffffff', 'left', 900);
  text(`${Math.floor(remain / 60)}:${String(Math.floor(remain % 60)).padStart(2, '0')}`, W - 20, 30, 24, '#ffd60a', 'right', 900);
  ctx.fillStyle = '#123c4d'; rr2(x + 20, 48, W - x - 40, 9, 5); ctx.fill();
  ctx.fillStyle = '#ffb703'; rr2(x + 20, 48, (W - x - 40) * clamp(1 - S.dayT / DAY_SECONDS, 0, 1), 9, 5); ctx.fill();
  text(`🪙 $${S.coins}`, x + 20, 80, 28, '#ffd60a', 'left', 900);
  text(`🎣 ${S.caught} caught`, W - 20, 80, 20, '#bdefff', 'right', 800);
  // fishing spot: where you stand changes what bites (A/D to move)
  ctx.fillStyle = 'rgba(255,214,10,.14)'; rr2(x + 14, 96, W - x - 28, 34, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,10,.55)'; ctx.lineWidth = 1.6; rr2(x + 14, 96, W - x - 28, 34, 10); ctx.stroke();
  text(`🎯 ${spot().name}`, x + 24, 114, 18, '#ffd60a', 'left', 900);
  text('A/D move', W - 24, 114, 14, '#8fb8c9', 'right', 700);
  // market forecast strip: the next demand event, named before it lands
  if (S.forecast) {
    const upF = S.forecast.dir > 0;
    ctx.fillStyle = upF ? 'rgba(61,220,132,.16)' : 'rgba(255,143,163,.16)';
    rr2(x + 14, 136, W - x - 28, 30, 9); ctx.fill();
    ctx.strokeStyle = upF ? 'rgba(61,220,132,.55)' : 'rgba(255,143,163,.55)';
    ctx.lineWidth = 1.6; rr2(x + 14, 136, W - x - 28, 30, 9); ctx.stroke();
    text(forecastLabel(S.forecast, TICK_SECONDS), x + 164, 152, 15.5,
      upF ? '#8ff0b8' : '#ffb3c2', 'center', 900);
  }
  // live ticker: the four hottest prices, big type + a price-history
  // sparkline per row, so the market reads as a market at a glance
  text('📈 TIDEMARKET LIVE', x + 20, 184, 20, '#ffffff', 'left', 900);
  text(`tick ${Math.ceil(S.tickT)}s`, W - 20, 184, 15, '#8fb8c9', 'right', 600);
  const rows = [...SPECIES].sort((a, b) => S.prices[b.id] / b.base - S.prices[a.id] / a.base).slice(0, 4);
  rows.forEach((sp, i) => {
    const y = 218 + i * 45, ratio = S.prices[sp.id] / sp.base, up = S.flash[sp.id] > 0, dn = S.flash[sp.id] < 0;
    ctx.fillStyle = i === 0 ? 'rgba(61,220,132,.20)' : i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.10)';
    rr2(x + 14, y - 21, W - x - 28, 42, 10); ctx.fill();
    if (i === 0) { ctx.fillStyle = '#3ddc84'; rr2(x + 14, y - 21, 7, 42, 3); ctx.fill(); }
    drawFish(ctx, x + 46, y, 50, sp, 0, false, 1);
    text(sp.name, x + 78, y - 9, 18, '#eaf7ff', 'left', 800);
    // sparkline of this species' price history (the twist, drawn)
    const hist = S.history[sp.id] || [S.prices[sp.id]];
    const lo = Math.min(...hist), hi = Math.max(...hist), span = Math.max(1, hi - lo);
    const sx = x + 78, sw = 82, sy = y + 12, sh = 12;
    ctx.strokeStyle = hist[hist.length - 1] >= hist[0] ? '#3ddc84' : '#ff8fa3';
    ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.beginPath();
    hist.forEach((v, j) => {
      const px = sx + (hist.length > 1 ? j / (hist.length - 1) : 0) * sw;
      const py = sy + sh / 2 - ((v - lo) / span - 0.5) * sh;
      j === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.arc(sx + sw, sy + sh / 2 - ((hist[hist.length - 1] - lo) / span - 0.5) * sh, 3.4, 0, 7); ctx.fill();
    text(`$${S.prices[sp.id]}`, W - 20, y - 8, 27, up ? '#3ddc84' : dn ? '#ff8fa3' : '#ffffff', 'right', 900);
    text(`${up ? '▲' : dn ? '▼' : '·'} ${ratioLabel(sp, S.prices)}`, W - 20, y + 13, 16,
      ratio >= 1.25 ? '#3ddc84' : ratio <= 0.75 ? '#ff8fa3' : '#8fb8c9', 'right', 900);
  });
  // basket
  const by = 218 + 4 * 45 + 10;
  text(`🧺 BASKET ${S.basket.length}/${basketCap()}`, x + 20, by, 20, '#ffffff', 'left', 900);
  text(`$${basketValue()}`, W - 20, by, 25, '#3ddc84', 'right', 900);
  if (!S.basket.length) text('empty — hold fish, sell into a spike', x + 20, by + 28, 16, '#8fb8c9', 'left', 600);
  S.basket.slice(0, 3).forEach((f, i) => {
    const y = by + 30 + i * 29, stale = f.fresh <= 0;
    drawFish(ctx, x + 42, y, 44, f.sp, 0, false, stale ? 0.45 : 1);
    text(`${f.sp.name} ${f.kg}kg${stale ? ' STALE' : ''}`, x + 72, y, 15, stale ? '#ff8fa3' : '#eaf7ff', 'left', 700);
    // freshness bar: the clock on every held fish
    ctx.fillStyle = '#123c4d'; rr2(W - 108, y - 5, 38, 10, 5); ctx.fill();
    ctx.fillStyle = stale ? '#ff5964' : '#2ec4b6';
    rr2(W - 108, y - 5, 38 * clamp(f.fresh / freshLimit(), 0, 1), 10, 5); ctx.fill();
    text(`$${fishValue(f)}`, W - 20, y, 19, '#ffd60a', 'right', 900);
  });
  // day log: what the day was worth so far (latest event only — the
  // panel earns its space with prices, not prose)
  const ly = by + 30 + 3 * 29 + 8;
  text(`📋 TODAY  sold ${S.soldToday} · earned $${S.earnedToday}`, x + 20, ly, 16, '#bdefff', 'left', 800);
  if (S.log.length) text(S.log[0], x + 20, ly + 23, 15, '#d7eef8', 'left', 600);
  button(x + 20, ly + 38, W - x - 40, 46, `💰 SELL ALL  $${basketValue()}   (S)`, S.basket.length ? '#1a936f' : '#33555f', sellAll, 21);
  // gear shop: full names, level pips, price — gear visibly changes the game
  UPGRADES.forEach((up, i) => {
    const bx = x + 16 + i * 102, lvl = S.upgrades[up.id];
    const label = lvl >= 3 ? 'MAX' : `$${up.costs[lvl]}`;
    ctx.fillStyle = '#0f3d52'; rr2(bx, 620, 96, 58, 11); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,10,.4)'; ctx.lineWidth = 1.6; rr2(bx, 620, 96, 58, 11); ctx.stroke();
    text(up.name, bx + 48, 636, 14, '#ffffff', 'center', 800);
    text('●'.repeat(lvl) + '○'.repeat(3 - lvl), bx + 48, 652, 13, '#ffd60a', 'center', 700);
    text(label, bx + 48, 669, 17, lvl >= 3 ? '#8fb8c9' : '#3ddc84', 'center', 900);
    S.buttons.push({ x: bx, y: 620, w: 96, h: 58, fn: () => buy(up.id) });
  });
  text('1·2·3 buy gear · A/D spot · P pause', x + 164, 696, 13.5, '#8fb8c9', 'center', 600);
}
function drawTitle() {
  ctx.fillStyle = 'rgba(4,34,46,.45)'; ctx.fillRect(0, 0, PANEL_X, H);
  ctx.fillStyle = '#fff8e7'; rr2(120, 128, 688, 430, 26); ctx.fill();
  ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 5; rr2(120, 128, 688, 430, 26); ctx.stroke();
  text('🎣 TIDEMARKET', 464, 196, 58, '#17324a', 'center', 900);
  text('Hold or sell? The fish market never sits still.', 464, 244, 23, '#b3541e', 'center', 800);
  drawFish(ctx, 464, 322, 240, SPECIES[9], -0.08, false, 1);
  const lines = [
    'Pick a spot with A/D — shallows, reed beds or the deep channel.',
    'HOLD Space / mouse to charge a cast; hook the instant it strikes,',
    'then HOLD to reel and RELEASE through surges or the line snaps.',
    'Prices tick every few seconds: sell into a spike, or hold in',
    'your basket and gamble — stale fish fetch a third of the price.',
  ];
  lines.forEach((l, i) => text(l, 464, 392 + i * 27, 19, '#33555f', 'center', 600));
  button(314, 538 - 46, 300, 52, '▶  START DAY 1', '#e4572e', () => { S.mode = 'aim'; say('Hold to charge your cast. Watch the ticker!'); }, 22);
}
function drawSummary() {
  ctx.fillStyle = 'rgba(10,20,50,.30)'; ctx.fillRect(0, 0, PANEL_X, H);
  ctx.fillStyle = 'rgba(30,18,6,.25)'; rr2(220, 148, 500, 408, 26); ctx.fill();
  ctx.fillStyle = '#fff8e7'; rr2(214, 140, 500, 408, 26); ctx.fill();
  ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 5; rr2(214, 140, 500, 408, 26); ctx.stroke();
  text(`🌇 DAY ${S.day} — MARKET CLOSED`, 464, 188, 31, '#17324a', 'center', 900);
  drawFish(ctx, 464, 254, 188, S.biggest ? SPECIES.find(s => s.name === S.biggest.name) || SPECIES[4] : SPECIES[0], -0.06, false, 1);
  const rows = [
    ['Fish caught', `${S.caught}`],
    ['Fish sold', `${S.soldToday}`],
    ['Earned today', `$${S.earnedToday}`],
    ['Biggest catch', S.biggest ? `${S.biggest.name} · ${S.biggest.kg} kg` : '—'],
    ['Coins in pocket', `$${S.coins}`],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 286, 322 + i * 32, 20, '#5b6b7a', 'left', 600);
    text(v, 642, 322 + i * 32, 21, '#17324a', 'right', 900);
  });
  // species journal: every species ever landed, lit; the rest silhouettes
  text(`📖 JOURNAL ${S.journal.length}/${SPECIES.length}`, 286, 492, 17, '#17324a', 'left', 900);
  SPECIES.forEach((sp, i) => {
    drawFish(ctx, 468 + i * 24, 492, 34, sp, 0, false, S.journal.includes(sp.id) ? 1 : 0.18);
  });
  button(324, 508, 280, 34, `▶  START DAY ${S.day + 1}`, '#1a936f', nextDay, 19);
}
function draw() {
  S.buttons = [];
  drawScene();
  drawForegroundReeds(ctx, S.t, H, PANEL_X);
  const tip = drawPierAndAngler();
  drawLine(tip);
  drawActors();
  drawPanel();
  if (S.msgT > 0 && S.mode !== 'title') {
    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
    const w = Math.min(PANEL_X - 40, ctx.measureText(S.msg).width + 52);
    ctx.fillStyle = 'rgba(4,34,46,.88)'; rr2((PANEL_X - w) / 2, 16, w, 50, 25); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,10,.55)'; ctx.lineWidth = 2; rr2((PANEL_X - w) / 2, 16, w, 50, 25); ctx.stroke();
    text(S.msg, PANEL_X / 2, 42, 22, '#ffffff', 'center', 800);
  }
  if (S.mode === 'title') drawTitle();
  if (S.mode === 'summary') drawSummary();
  if (S.paused) {
    ctx.fillStyle = 'rgba(4,34,46,.6)'; ctx.fillRect(0, 0, W, H);
    text('⏸ PAUSED — press P to resume', W / 2, H / 2, 36, '#ffffff', 'center', 900);
  }
}

// ---------------- input ----------------
function press() {
  if (S.mode === 'title' || S.mode === 'summary' || S.mode === 'caught') return;
  S.holding = true;
  if (S.mode === 'aim') startCharge();
  else if (S.mode === 'bite' || S.mode === 'wait') hook();
}
function release() {
  S.holding = false;
  if (S.mode === 'aim') releaseCast();
}
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
cv.addEventListener('mousedown', (e) => {
  const p = canvasPos(e);
  for (const b of S.buttons) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
  press();
});
window.addEventListener('mouseup', release);
cv.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.touches[0]; cv.dispatchEvent(new MouseEvent('mousedown', { clientX: t.clientX, clientY: t.clientY })); }, { passive: false });
window.addEventListener('touchend', release);
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    e.preventDefault();
    if (S.mode === 'title') { S.mode = 'aim'; say('Hold to charge your cast. Watch the ticker!'); }
    else if (S.mode === 'summary') nextDay();
    else if (S.mode === 'caught') keepCatch();
    else press();
  }
  else if (k === 'a' || k === 'arrowleft') changeSpot(-1);
  else if (k === 'd' || k === 'arrowright') changeSpot(1);
  else if (k === 's') sellAll();
  else if (k === '1') buy('rod'); else if (k === '2') buy('lure'); else if (k === '3') buy('basket');
  else if (k === 'p' || k === 'escape') S.paused = !S.paused;
  else if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Sound off.' : 'Sound on.'); }
  else if (k === 'r' && S.mode !== 'title') { S.dayT = 0; S.mode = 'aim'; S.fight = null; S.bobber = null; say('Day restarted.'); }
});
window.addEventListener('keyup', (e) => { if (e.key === ' ') release(); });

// ---------------- screenshot scenes (real game state, seeded) ----------------
function seedBasket(n) {
  const picks = [SPECIES[4], SPECIES[2], SPECIES[5], SPECIES[1], SPECIES[6], SPECIES[3]];
  for (let i = 0; i < n; i++) S.basket.push({ sp: picks[i % picks.length], kg: +(1.2 + i * 0.7).toFixed(1), fresh: freshLimit() * (0.45 + i * 0.1) });
}
if (SHOT) {
  S.coins = 186; S.caught = 7; S.soldToday = 3; S.earnedToday = 142;
  S.journal = ['sprat', 'mullet', 'bream', 'koi', 'sturgeon', 'sun'];
  S.forecast = { id: 'sun', name: 'Sunscale', dir: 1, ticks: 2, strength: 0.5 };
  S.prices.koi = 44; S.flash.koi = 1; S.prices.sun = 118; S.flash.sun = 1;
  S.prices.bream = 9; S.flash.bream = -1; S.prices.moon = 71; S.flash.moon = 1;
  S.prices.pike = 13; S.flash.pike = -1; S.prices.sturgeon = 39; S.flash.sturgeon = 1;
  addLog('💰 Amber Bream 1.8kg sold $41');
  addLog('🧺 Ember Koi 2.1kg → basket');
  addLog('🔥 Ember Koi demand spikes!');
  if (SHOT === 'cover') {
    // dawn fight in the deep channel: fish leaping at the line's end,
    // tension near the red, its price spiking in the ticker
    S.dayT = 14; S.spot = 2; S.upgrades = { rod: 1, lure: 1, basket: 1 };
    seedBasket(4); S.mode = 'fight';
    S.fight = { sp: SPECIES[7], kg: 3.4, dist: 0.52, tension: 0.92, surge: 0.55, surgeT: 9,
      slackT: 0, x: 558, y: WATER_Y - 60, leap: 0.25, leapT: 99, fightScale: 1.22 };
    S.holding = true; say('☀️ SUNSCALE +69% — LAND IT NOW!');
    for (let i = 0; i < 34; i++) S.particles.push({ x: 558 + rr(-105, 105), y: WATER_Y + 26 + rr(-18, 12), vx: rr(-110, 110), vy: rr(-280, -80), life: rr(0.5, 1), r: rr(2.5, 6.5) });
    S.ripples.push({ x: 558, y: WATER_Y + 40, r: 86, life: 0.95 });
    S.ripples.push({ x: 558, y: WATER_Y + 40, r: 50, life: 0.8 });
  } else if (SHOT === 'market') {
    // bright midday, reed beds, the hold-or-sell decision on a Moonfin
    S.dayT = DAY_SECONDS * 0.46; S.spot = 1; S.upgrades = { rod: 1, lure: 2, basket: 1 };
    S.coins = 264; S.soldToday = 5; S.earnedToday = 231;
    S.prices.moon = 84; S.prices.koi = 31; S.flash.koi = -1; S.prices.sun = 96; S.flash.sun = -1;
    seedBasket(5); S.mode = 'caught';
    S.journal = ['sprat', 'mullet', 'bream', 'pike', 'koi', 'sturgeon', 'moon'];
    S.newSpecies = true;
    S.forecast = { id: 'moon', name: 'Moonfin', dir: 1, ticks: 3, strength: 0.45 };
    S.lastCatch = { sp: SPECIES[6], kg: 2.2, fresh: freshLimit() };
    S.caught = 9; say('Moonfin landed — hold for the spike, or sell now?');
  } else if (SHOT === 'dusk') {
    // dusk strike in the shallows: shadow lunging at the bobber
    S.dayT = DAY_SECONDS * 0.86; S.spot = 0; S.upgrades = { rod: 2, lure: 1, basket: 2 };
    S.coins = 389; S.soldToday = 8; S.earnedToday = 342;
    S.prices.ghost = 151; S.flash.ghost = 1; S.prices.sun = 74; S.flash.sun = -1;
    S.forecast = { id: 'ghost', name: 'Ghost Eel', dir: -1, ticks: 2, strength: 0.4 };
    seedBasket(3); S.mode = 'bite'; S.biteT = 99;
    S.bobber = { x: 560, y: WATER_Y + 66, tx: 560, ty: WATER_Y + 66, power: 0.5 };
    S.shadow = { x: 560, y: WATER_Y + 96, sp: SPECIES[8] };
    for (let i = 0; i < 20; i++) S.particles.push({ x: 560 + rr(-50, 50), y: WATER_Y + 60, vx: rr(-80, 80), vy: rr(-190, -60), life: rr(0.4, 0.9), r: rr(2, 5) });
    say('!! STRIKE — hook it NOW (Space / click) !!');
  } else if (SHOT === 'summary') {
    S.dayT = DAY_SECONDS * 0.93; S.spot = 2; S.upgrades = { rod: 2, lure: 2, basket: 2 };
    S.journal = ['sprat', 'mullet', 'bream', 'pike', 'koi', 'sturgeon', 'moon', 'sun', 'king'];
    S.forecast = { id: 'ghost', name: 'Ghost Eel', dir: 1, ticks: 4, strength: 0.5 };
    S.biggest = { name: 'Tide King', kg: 5.8 };
    S.mode = 'summary'; S.caught = 13; S.soldToday = 12; S.earnedToday = 517; S.coins = 603;
  }
  // seeded price history ending at each seeded price, so the sparklines
  // show the day's walk the way a real session's ticker would
  for (const sp of SPECIES) {
    const end = S.prices[sp.id];
    S.history[sp.id] = Array.from({ length: 16 }, (_, j) => {
      const t = j / 15;
      return Math.max(2, Math.round(lerp(sp.base * 0.92, end, t) + Math.sin(j * 1.7 + sp.base) * sp.base * 0.07 * (1 - t)));
    });
    S.history[sp.id][15] = end;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) update(dt); else { S.t += dt; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__tidemarket = {
  state: () => ({ mode: S.mode, coins: S.coins, caught: S.caught, basket: S.basket.length,
    basketValue: basketValue(), day: S.day, dayT: Math.round(S.dayT),
    tension: S.fight ? +S.fight.tension.toFixed(2) : null,
    surge: S.fight ? +S.fight.surge.toFixed(2) : null,
    dist: S.fight ? +S.fight.dist.toFixed(2) : null,
    upgrades: { ...S.upgrades }, spot: spot().id, log: [...S.log],
    journal: [...S.journal], forecast: S.forecast ? { ...S.forecast } : null }),
};
