// Painted harbour scenery: stonework, pier props, underwater life and
// foreground framing. Pure drawing — every function takes the canvas
// context, the clock and the water line, so the scene stays alive at
// dawn, midday and dusk without touching game state.

export function drawStoneWall(ctx, H) {
  // Harbour wall built from shaded stone blocks with moss in the joints,
  // instead of one flat slab: courses of offset blocks, each lit on top.
  const wall = () => {
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 500); ctx.lineTo(150, 486);
    ctx.lineTo(238, 520); ctx.lineTo(262, 620); ctx.lineTo(248, H); ctx.closePath();
  };
  ctx.save(); wall(); ctx.clip();
  const g = ctx.createLinearGradient(0, 480, 260, H);
  g.addColorStop(0, '#4a7d99'); g.addColorStop(0.5, '#35617e'); g.addColorStop(1, '#1d435c');
  ctx.fillStyle = g; ctx.fillRect(0, 480, 270, H - 480);
  for (let row = 0; row < 7; row++) {
    const y = 496 + row * 34, off = (row % 2) * 42;
    for (let col = -1; col < 4; col++) {
      const x = col * 84 + off, shade = ((row * 7 + col * 3) % 5) / 5;
      ctx.fillStyle = `rgba(${70 + shade * 40},${115 + shade * 35},${140 + shade * 30},.55)`;
      ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 78, 28, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.13)';
      ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 78, 9, 5); ctx.fill();
      ctx.fillStyle = 'rgba(6,30,44,.35)';
      ctx.beginPath(); ctx.roundRect(x + 3, y + 24, 78, 7, 4); ctx.fill();
    }
  }
  // moss and tide stains creeping up from the waterline
  for (let i = 0; i < 26; i++) {
    const mx = (i * 53) % 250, my = 560 + ((i * 37) % 150);
    ctx.fillStyle = `rgba(46,${120 + (i % 4) * 18},84,.4)`;
    ctx.beginPath(); ctx.ellipse(mx, my, 14 + (i % 3) * 7, 6 + (i % 2) * 4, 0.3, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,36,52,.65)'; ctx.lineWidth = 3; wall(); ctx.stroke();
  // foam lapping where wall meets water
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(246 + Math.sin(i * 2.1) * 7, 540 + i * 23, 13 - i * 0.6, 4.5, 0.5, 0, 7);
    ctx.fill();
  }
}

export function drawPierProps(ctx, t, waterY) {
  // Crates, a barrel, coiled rope and a lit lantern: the pier is a working
  // fish market, not an empty plank.
  // stacked crates behind the angler
  for (const [cx, cy, s] of [[26, 430, 46], [30, 386, 40]]) {
    ctx.fillStyle = '#7c5227'; ctx.fillRect(cx, cy, s, s * 0.86);
    ctx.strokeStyle = 'rgba(52,32,12,.8)'; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, s, s * 0.86);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + s, cy + s * 0.86);
    ctx.moveTo(cx + s, cy); ctx.lineTo(cx, cy + s * 0.86); ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,190,.28)'; ctx.fillRect(cx, cy, s, 7);
  }
  // barrel with iron hoops
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.moveTo(298, 438); ctx.quadraticCurveTo(292, 464, 300, 490);
  ctx.lineTo(336, 490); ctx.quadraticCurveTo(344, 464, 338, 438); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c08a4a'; ctx.beginPath(); ctx.ellipse(318, 438, 20, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,16,.65)'; ctx.lineWidth = 2.4;
  for (const vx of [306, 318, 330]) {
    ctx.beginPath(); ctx.moveTo(vx, 440); ctx.quadraticCurveTo(vx - 2, 464, vx, 488); ctx.stroke();
  }
  ctx.strokeStyle = '#3b3f46'; ctx.lineWidth = 4.5;
  for (const hy of [450, 478]) { ctx.beginPath(); ctx.moveTo(296, hy); ctx.lineTo(340, hy); ctx.stroke(); }
  // coiled rope on the deck
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(286, 488 - i * 3, 22 - i * 5, 7 - i, 0, 0, 7); ctx.stroke();
  }
  // lantern post at the pier end, glowing warmer as the day fades
  ctx.fillStyle = '#4a2c14'; ctx.fillRect(343, 388, 11, 100);
  ctx.fillRect(330, 386, 36, 8);
  const flicker = 0.82 + Math.sin(t * 7) * 0.08 + Math.sin(t * 13.7) * 0.05;
  const lg = ctx.createRadialGradient(348, 412, 4, 348, 412, 74);
  lg.addColorStop(0, `rgba(255,214,120,${0.75 * flicker})`);
  lg.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = lg; ctx.fillRect(268, 332, 160, 160);
  ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.roundRect(331, 392, 34, 42, 7); ctx.fill();
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.roundRect(337, 398, 22, 30, 5); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(348, 412, 6, 0, 7); ctx.fill();
  // hanging net off the deck edge, swaying
  ctx.strokeStyle = 'rgba(220,240,230,.5)'; ctx.lineWidth = 1.6;
  const sway = Math.sin(t * 1.2) * 5;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(252 + i * 15, 508);
    ctx.quadraticCurveTo(252 + i * 15 + sway, 548, 260 + i * 13 + sway, 580); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(252, 516 + i * 12);
    ctx.quadraticCurveTo(292 + sway, 524 + i * 12, 332, 514 + i * 11); ctx.stroke();
  }
  // gull perched on the far post, head bobbing
  const bob = Math.sin(t * 2.2) * 2;
  ctx.fillStyle = '#f4f7f9';
  ctx.beginPath(); ctx.ellipse(326, 492, 17, 10, -0.25, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(340, 482 + bob, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8d6de';
  ctx.beginPath(); ctx.ellipse(322, 490, 12, 6, -0.35, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2a541';
  ctx.beginPath(); ctx.moveTo(346, 482 + bob); ctx.lineTo(357, 485 + bob); ctx.lineTo(346, 487 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#10222b'; ctx.beginPath(); ctx.arc(342, 480 + bob, 1.8, 0, 7); ctx.fill();
  void waterY;
}

export function drawUnderwaterLife(ctx, t, waterY, H, panelX) {
  // Light shafts, kelp beds, rocks and rising bubbles: the lower half of
  // the frame is a place fish live, not empty blue.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, waterY, panelX, H - waterY); ctx.clip();
  for (let i = 0; i < 5; i++) {
    const lx = 330 + i * 140 + Math.sin(t * 0.5 + i * 1.7) * 16;
    const lg = ctx.createLinearGradient(lx, waterY, lx + 90, H);
    lg.addColorStop(0, 'rgba(190,240,255,.20)'); lg.addColorStop(1, 'rgba(190,240,255,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.moveTo(lx, waterY); ctx.lineTo(lx + 54, waterY);
    ctx.lineTo(lx + 150, H); ctx.lineTo(lx + 40, H); ctx.closePath(); ctx.fill();
  }
  // rocks along the harbour floor
  for (let i = 0; i < 9; i++) {
    const rx = 290 + i * 82, ry = H - 14 - (i % 3) * 10, rw = 46 + (i % 4) * 13;
    ctx.fillStyle = i % 2 ? '#14586b' : '#0e4a5e';
    ctx.beginPath(); ctx.ellipse(rx, ry, rw, 24 + (i % 3) * 7, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(160,225,235,.18)';
    ctx.beginPath(); ctx.ellipse(rx - rw * 0.3, ry - 16, rw * 0.45, 8, -0.2, 0, 7); ctx.fill();
  }
  // kelp clusters swaying in the current
  for (let c = 0; c < 6; c++) {
    const bx = 350 + c * 104 + (c % 2) * 30;
    for (let i = 0; i < 4; i++) {
      const kx = bx + i * 11 - 16, kh = 74 + ((c + i) % 4) * 26;
      const sway = Math.sin(t * 1.1 + c * 1.3 + i) * 13;
      ctx.strokeStyle = i % 2 ? 'rgba(32,140,110,.55)' : 'rgba(24,110,92,.6)';
      ctx.lineWidth = 5.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(kx, H - 6);
      ctx.quadraticCurveTo(kx - sway * 0.5, H - kh * 0.55, kx + sway, H - kh);
      ctx.stroke();
      ctx.fillStyle = 'rgba(64,190,150,.65)';
      ctx.beginPath(); ctx.ellipse(kx + sway, H - kh, 6, 13, sway * 0.03, 0, 7); ctx.fill();
    }
  }
  // bubbles rising from the kelp
  ctx.strokeStyle = 'rgba(220,250,255,.65)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 22; i++) {
    const bx = 300 + ((i * 97) % 620) + Math.sin(t * 2 + i * 2.4) * 5;
    const by = H - ((t * (16 + (i % 5) * 6) + i * 47) % (H - waterY - 30));
    ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3) * 1.4, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

export function drawForegroundReeds(ctx, t, H, panelX) {
  // Dark reed silhouettes framing the bottom corners give the flat scene
  // a foreground plane, the way a painted backdrop would.
  for (const [baseX, dir] of [[6, 1], [panelX - 8, -1]]) {
    for (let i = 0; i < 8; i++) {
      const rx = baseX + dir * i * 14, rh = 78 + ((i * 37) % 4) * 30;
      const sway = Math.sin(t * 1.3 + i * 0.8 + baseX) * 7;
      ctx.strokeStyle = i % 2 ? 'rgba(6,44,52,.88)' : 'rgba(9,58,64,.92)';
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(rx, H + 6);
      ctx.quadraticCurveTo(rx + dir * 8 + sway * 0.4, H - rh * 0.6, rx + dir * 16 + sway, H - rh);
      ctx.stroke();
      ctx.fillStyle = 'rgba(20,70,66,.95)';
      ctx.beginPath();
      ctx.ellipse(rx + dir * 16 + sway, H - rh - 8, 5, 15, dir * 0.24, 0, 7); ctx.fill();
    }
  }
}

export function drawSailboats(ctx, t, waterY) {
  // Two distant sailboats on the horizon, drifting with the day.
  for (const [bx, s, speed] of [[438, 0.85, 2.2], [688, 0.6, -1.6]]) {
    const x = bx + Math.sin(t * 0.05 * speed) * 26, y = waterY - 4 + Math.sin(t * 1.4 + bx) * 2;
    ctx.fillStyle = 'rgba(255,252,244,.92)';
    ctx.beginPath(); ctx.moveTo(x, y - 44 * s); ctx.lineTo(x, y - 6 * s);
    ctx.lineTo(x + 26 * s, y - 6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240,226,200,.9)';
    ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 36 * s); ctx.lineTo(x - 4 * s, y - 6 * s);
    ctx.lineTo(x - 20 * s, y - 6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7c3f21';
    ctx.beginPath(); ctx.moveTo(x - 24 * s, y - 4 * s); ctx.lineTo(x + 30 * s, y - 4 * s);
    ctx.lineTo(x + 20 * s, y + 5 * s); ctx.lineTo(x - 14 * s, y + 5 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(x + 2, y + 10 * s, 30 * s, 3.4 * s, 0, 0, 7); ctx.fill();
  }
}
