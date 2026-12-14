// The live fish market: prices random-walk every tick with a pull back to
// base, plus demand spikes and crashes. Pure helpers — the game state owns
// the price table, this module owns how a price moves and how it reads.
export function nextPrice(sp, current, rnd) {
  const drift = (sp.base - current) / sp.base * 0.18;
  let shock = (rnd() - 0.5) * 0.34;
  if (rnd() < 0.07) shock += rnd() < 0.6 ? 0.35 + rnd() * 0.45 : -(0.3 + rnd() * 0.25);
  const ratio = Math.max(0.35, Math.min(3.2, current / sp.base + drift + shock));
  return Math.max(2, Math.round(sp.base * ratio));
}

export function priceRatio(sp, prices) {
  return prices[sp.id] / sp.base;
}

export function hottestSpecies(species, prices) {
  return species.reduce((a, b) => (priceRatio(b, prices) > priceRatio(a, prices) ? b : a));
}

export function coldestSpecies(species, prices) {
  return species.reduce((a, b) => (priceRatio(b, prices) < priceRatio(a, prices) ? b : a));
}

export function ratioLabel(sp, prices) {
  const pct = Math.round((priceRatio(sp, prices) - 1) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

// The market forecast: a demand event is always coming, and the ticker
// names it a few ticks ahead — species, direction and countdown — so
// holding a fish is a read, not a coin flip. When the countdown ends the
// event lands as a real price shock, then the next forecast is drawn.
export function nextMarketEvent(species, rnd) {
  const sp = species[Math.floor(rnd() * species.length)];
  return {
    id: sp.id, name: sp.name,
    dir: rnd() < 0.62 ? 1 : -1,               // demand surges are likelier
    ticks: 2 + Math.floor(rnd() * 3),          // lands in 2-4 ticks
    strength: 0.32 + rnd() * 0.42,
  };
}

export function applyMarketEvent(sp, current, event) {
  const ratio = Math.max(0.35, Math.min(3.2, current / sp.base + event.dir * event.strength));
  return Math.max(2, Math.round(sp.base * ratio));
}

export function forecastLabel(event, tickSeconds) {
  const when = event.ticks <= 1 ? 'next tick!' : `in ~${event.ticks * tickSeconds}s`;
  return event.dir > 0
    ? `🔮 ${event.name} demand ▲ ${when}`
    : `🔮 ${event.name} glut ▼ ${when}`;
}

export function sellAdvice(sp, prices) {
  const r = priceRatio(sp, prices);
  if (r >= 1.7) return 'SPIKE — sell now!';
  if (r >= 1.3) return 'hot — selling pays';
  if (r <= 0.7) return 'crashed — hold it';
  if (r <= 0.9) return 'soft — maybe hold';
  return 'fair price';
}
