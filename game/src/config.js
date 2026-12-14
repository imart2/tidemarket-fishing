// Tidemarket species table. Prices are per kilogram at market open; the live
// ticker walks them up and down all day, so WHEN you sell matters as much as
// WHAT you catch. `fight` scales surge strength, `rarity` is the draw weight.
export const SPECIES = [
  { id: 'sprat',   name: 'Silver Sprat',  base: 6,   kg: [0.2, 0.6],  rarity: 30, fight: 0.35, body: '#bfe3ea', belly: '#eefbfd', fin: '#5f9db0', mark: 'stripe' },
  { id: 'mullet',  name: 'Harbour Mullet',base: 9,   kg: [0.5, 1.4],  rarity: 24, fight: 0.5,  body: '#7fb069', belly: '#e9f5db', fin: '#386641', mark: 'stripe' },
  { id: 'bream',   name: 'Amber Bream',   base: 14,  kg: [0.8, 2.2],  rarity: 18, fight: 0.65, body: '#f2a541', belly: '#ffe8c2', fin: '#c1662e', mark: 'bands' },
  { id: 'pike',    name: 'Reed Pike',     base: 18,  kg: [1.2, 3.4],  rarity: 12, fight: 0.85, body: '#4c956c', belly: '#d8f3dc', fin: '#1b4332', mark: 'spots' },
  { id: 'koi',     name: 'Ember Koi',     base: 26,  kg: [0.9, 2.6],  rarity: 8,  fight: 0.8,  body: '#ef476f', belly: '#fff3e2', fin: '#ffd166', mark: 'patches' },
  { id: 'sturgeon',name: 'Old Sturgeon',  base: 34,  kg: [2.5, 6.5],  rarity: 5,  fight: 1.15, body: '#5e60ce', belly: '#cfd8ff', fin: '#2b2d7b', mark: 'ridge' },
  { id: 'moon',    name: 'Moonfin',       base: 48,  kg: [1.0, 2.4],  rarity: 3,  fight: 1.0,  body: '#9d4edd', belly: '#f3e8ff', fin: '#ffcf56', mark: 'glow' },
  { id: 'sun',     name: 'Sunscale',      base: 70,  kg: [1.6, 3.8],  rarity: 2,  fight: 1.3,  body: '#ff8500', belly: '#ffe5b4', fin: '#d00000', mark: 'bands' },
  { id: 'ghost',   name: 'Ghost Eel',     base: 95,  kg: [0.7, 1.8],  rarity: 1.2,fight: 1.1,  body: '#caf0f8', belly: '#ffffff', fin: '#48cae4', mark: 'glow' },
  { id: 'king',    name: 'Tide King',     base: 160, kg: [3.5, 8.0],  rarity: 0.6,fight: 1.6,  body: '#ffd60a', belly: '#fff8d6', fin: '#e63946', mark: 'crown' },
];

export const UPGRADES = [
  { id: 'rod',    name: 'Carbon Rod',   desc: 'line holds +35% tension', costs: [60, 140, 300] },
  { id: 'lure',   name: 'Glow Lure',    desc: 'rare fish bite far more', costs: [50, 120, 260] },
  { id: 'basket', name: 'Ice Basket',   desc: '+4 slots, fish stay fresh', costs: [45, 110, 240] },
];

// Three spots along the harbour wall. Where you fish changes what bites,
// how fast it bites and how hard it fights: the shallows are quick and
// cheap, the reed beds favour mid-priced ambush fish, and the deep channel
// is slow, violent and where the money swims. Switch with A/D or arrows.
export const SPOTS = [
  { id: 'shallows', name: 'Shallows', tag: 'fast bites · common fish',
    biteSpeed: 1.5, rareBias: 0.35, fightScale: 0.8, x: 470 },
  { id: 'reeds', name: 'Reed Beds', tag: 'pike & koi country',
    biteSpeed: 1.0, rareBias: 1.0, fightScale: 1.0, x: 640 },
  { id: 'deep', name: 'Deep Channel', tag: 'slow · rare · big money',
    biteSpeed: 0.62, rareBias: 2.1, fightScale: 1.22, x: 790 },
];

export const DAY_SECONDS = 210;      // one market day, dawn to dusk
export const TICK_SECONDS = 7;       // market price tick
export const FRESH_SECONDS = 95;     // basket fish go stale after this
