[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/imart2/tidemarket-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/imart2/tidemarket-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Tidemarket — Hold or Sell?

A complete, original fishing game for the make.fun bounty
["Make the best fishing game"](https://make.fun/bounty/best-fishing-game-20261213-1200)
(best-fishing-game-20261213-1200). It runs offline in a desktop browser from
static files, with no network request, no library and no build step.

## The idea

Catching the fish is only half the game. **Every species has a live market
price that ticks up and down all day** — a ticker on the right of the screen
shows the four hottest prices in big type with green/red arrows and a
price-history sparkline per species, demand spikes and crashes included.
A **market forecast** strip names the next demand event — species,
direction and countdown — before it lands as a real price shock, so
holding is a read, not a coin flip. For every fish you land you must
decide: **sell now, or hold it in your basket and gamble on the next
tick** — while the fish slowly go stale and lose two-thirds of their
value. Every species you land is logged in a **collection journal**
(new-species badge on the catch card, the full row at day's end). The biggest fish is not always the best
money; the fish you sell into a +69% spike is.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). Click **Start** or press Enter.

- **Spot:** **A/D** (or arrow keys) move along the harbour wall between the
  Shallows (fast bites, common fish), the Reed Beds (pike and koi country)
  and the Deep Channel (slow, violent, big money). Where you stand changes
  what bites, how fast, and how hard it fights.
- **Cast:** hold Space / mouse to charge, release to cast. Deeper water
  (full power) draws rarer, pricier species.
- **Hook:** a shadow circles your lure; when it strikes (!), press Space /
  click instantly.
- **Fight:** hold to reel, release through surges. The tension meter turns
  red before the line snaps; too much slack and the fish shakes free.
- **Decide:** keep the catch in your basket (freshness bar ticking down) or
  sell on the spot at today's price. **S** sells the whole basket.
- **Upgrade:** keys **1 / 2 / 3** (or click) buy a Carbon Rod (stronger
  line), Glow Lure (rare fish bite more) and Ice Basket (more slots, fish
  stay fresh longer). **P** pause, **M** mute, **R** restart the day.

Ten species from Silver Sprat to the golden Tide King, each with its own
silhouette, markings, weight range, fight strength and base price. A market
day runs dawn → midday → dusk (sky and light change with it); at close your
basket auto-sells and the day is summarised — caught, sold, earned, biggest
catch — before the next day's prices reset.

## What is in the game

- `game/index.html` + `game/style.css` — page shell, full-screen canvas.
- `game/src/config.js` — the ten species, the three fishing spots, upgrade
  tracks, day/market timing.
- `game/src/market.js` — the live market: price walks with demand spikes and
  crashes, the forecast demand event (named ticks ahead, then landed as a
  shock), hottest/coldest species, sell-or-hold advice. The panel draws
  each hot species' price history as a sparkline.
- `game/src/fish-art.js` — painted fish portraits: tapered bodies, forked
  tails, fin rays, scale arcs, back/belly shading, rim light, water
  droplets and per-species markings.
- `game/src/scenery.js` — the painted harbour: shaded stone-block wall with
  moss, crates/barrel/rope/lantern/gull on the pier, underwater light
  shafts, kelp, rocks and bubbles, foreground reeds, distant sailboats.
- `game/src/audio.js` — WebAudio-synthesised cast, splash, bite, reel clicks,
  coin chime and line snap; no audio files.
- `game/src/main.js` — cast/hook/fight flow with tension and surges, basket
  freshness, gear shop, day cycle, the painted harbour scene (spot scenery,
  sun glitter, lighthouse, leaping fish with water shadow, splash particles), HUD/panel,
  input, and seeded screenshot scenes (`?shot=cover|market|dusk|summary`).

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
(the kit's copy, unchanged). `LICENSE` is MIT.

Local check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
