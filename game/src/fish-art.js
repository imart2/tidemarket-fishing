// Painted fish portraits: every species gets a tapered body (never a plain
// ellipse), a forked tail, fin rays, scale arcs and its own markings, so a
// Sunscale, a Moonfin and the golden Tide King read at thumbnail size.
export function drawFish(ctx, x, y, len, sp, angle = 0, flip = false, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  const hgt = len * 0.36, L = len / 2, Hh = hgt / 2;
  const detail = len >= 72; // small ticker/underwater fish skip fine work
  // soft shadow-side fin behind the body
  ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.75;
  ctx.beginPath(); ctx.moveTo(-len * 0.05, Hh * 0.55);
  ctx.quadraticCurveTo(len * 0.08, Hh * 1.25, len * 0.24, Hh * 0.62);
  ctx.quadraticCurveTo(len * 0.08, Hh * 0.8, -len * 0.05, Hh * 0.55); ctx.fill();
  ctx.globalAlpha = alpha;
  // forked tail with a notch and ray lines
  const tailGrad = ctx.createLinearGradient(-len * 0.75, 0, -len * 0.3, 0);
  tailGrad.addColorStop(0, sp.fin); tailGrad.addColorStop(1, sp.body);
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.34, -Hh * 0.34);
  ctx.quadraticCurveTo(-len * 0.58, -Hh * 0.95, -len * 0.76, -Hh * 1.12);
  ctx.quadraticCurveTo(-len * 0.64, -Hh * 0.28, -len * 0.58, 0);
  ctx.quadraticCurveTo(-len * 0.64, Hh * 0.28, -len * 0.76, Hh * 1.12);
  ctx.quadraticCurveTo(-len * 0.58, Hh * 0.95, -len * 0.34, Hh * 0.34);
  ctx.quadraticCurveTo(-len * 0.44, 0, -len * 0.34, -Hh * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(4,40,50,.28)'; ctx.lineWidth = Math.max(1, len * 0.008);
  for (const s of detail ? [-1, -0.45, 0, 0.45, 1] : []) {
    ctx.beginPath(); ctx.moveTo(-len * 0.38, s * Hh * 0.2);
    ctx.lineTo(-len * 0.7, s * Hh * 0.95); ctx.stroke();
  }
  // tapered body: deep at the gill, narrow at the tail, blunt snout
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(L, Hh * 0.1);
    ctx.quadraticCurveTo(L * 0.92, -Hh * 0.72, L * 0.42, -Hh * 0.96);
    ctx.quadraticCurveTo(-L * 0.25, -Hh * 1.02, -L * 0.78, -Hh * 0.42);
    ctx.quadraticCurveTo(-L * 0.92, 0, -L * 0.78, Hh * 0.42);
    ctx.quadraticCurveTo(-L * 0.2, Hh * 1.0, L * 0.45, Hh * 0.9);
    ctx.quadraticCurveTo(L * 0.94, Hh * 0.66, L, Hh * 0.1);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -Hh, 0, Hh);
  g.addColorStop(0, sp.fin); g.addColorStop(0.28, sp.body);
  g.addColorStop(0.68, sp.body); g.addColorStop(1, sp.belly);
  bodyPath(); ctx.fillStyle = g; ctx.fill();
  // painted shading: a deep shadow along the back, a pale glow on the
  // belly and a bright rim where the light catches the flank, so the
  // fish reads round and wet instead of flat-coloured
  ctx.save(); bodyPath(); ctx.clip();
  const shade = ctx.createLinearGradient(0, -Hh, 0, Hh);
  shade.addColorStop(0, 'rgba(6,34,48,.42)'); shade.addColorStop(0.34, 'rgba(6,34,48,0)');
  shade.addColorStop(0.72, 'rgba(255,255,255,0)'); shade.addColorStop(1, 'rgba(255,252,238,.5)');
  ctx.fillStyle = shade; ctx.fillRect(-L, -Hh, len, hgt);
  ctx.fillStyle = 'rgba(255,255,255,.38)';
  ctx.beginPath(); ctx.ellipse(-L * 0.05, -Hh * 0.52, len * 0.34, Hh * 0.24, -0.05, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(6,34,48,.20)';
  ctx.beginPath(); ctx.ellipse(L * 0.18, Hh * 0.62, len * 0.3, Hh * 0.3, 0.04, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(4,40,50,.45)'; ctx.lineWidth = Math.max(1.2, len * 0.012); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = Math.max(1, len * 0.009);
  ctx.beginPath();
  ctx.moveTo(L * 0.86, -Hh * 0.5);
  ctx.quadraticCurveTo(L * 0.4, -Hh * 0.98, -L * 0.45, -Hh * 0.8);
  ctx.stroke();
  // markings + scale arcs, clipped to the body
  ctx.save(); bodyPath(); ctx.clip();
  ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.5;
  if (sp.mark === 'bands') for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * len * 0.15 - len * 0.035, -Hh);
    ctx.quadraticCurveTo(i * len * 0.15 + len * 0.03, 0, i * len * 0.15 - len * 0.035, Hh);
    ctx.lineTo(i * len * 0.15 + len * 0.035, Hh);
    ctx.quadraticCurveTo(i * len * 0.15 + len * 0.09, 0, i * len * 0.15 + len * 0.035, -Hh);
    ctx.closePath(); ctx.fill();
  }
  if (sp.mark === 'stripe') { ctx.fillRect(-L, -Hh * 0.14, len, Hh * 0.28); }
  if (sp.mark === 'spots') for (let i = 0; i < 11; i++) {
    ctx.beginPath();
    ctx.arc(-L * 0.65 + (i % 6) * len * 0.13, (i % 2 ? -1 : 1) * Hh * (0.25 + (i % 3) * 0.16), len * 0.022 + 1.5, 0, 7);
    ctx.fill();
  }
  if (sp.mark === 'patches') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-L * 0.25, -Hh * 0.35, len * 0.15, Hh * 0.55, 0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(L * 0.38, Hh * 0.3, len * 0.11, Hh * 0.45, -0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(L * 0.05, Hh * 0.55, len * 0.09, Hh * 0.34, 0.2, 0, 7); ctx.fill();
  }
  if (sp.mark === 'ridge') for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(-L * 0.62 + i * len * 0.11, -Hh * 0.72);
    ctx.lineTo(-L * 0.55 + i * len * 0.11, -Hh * 1.08);
    ctx.lineTo(-L * 0.47 + i * len * 0.11, -Hh * 0.72);
    ctx.closePath(); ctx.fill();
  }
  if (sp.mark === 'glow') {
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.95;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(-L * 0.6 + i * len * 0.17, Hh * 0.05, len * 0.02 + 1.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-L * 0.6 + i * len * 0.17, -Hh * 0.42, len * 0.013 + 1, 0, 7); ctx.fill();
    }
  }
  if (sp.mark === 'crown') {
    ctx.fillStyle = '#e63946'; ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(L * 0.3, -Hh * 0.78); ctx.lineTo(L * 0.42, -Hh * 1.45);
    ctx.lineTo(L * 0.55, -Hh * 0.85); ctx.lineTo(L * 0.7, -Hh * 1.4);
    ctx.lineTo(L * 0.82, -Hh * 0.7); ctx.closePath(); ctx.fill();
  }
  // scale arcs
  ctx.globalAlpha = alpha * 0.26; ctx.strokeStyle = '#04222e';
  ctx.lineWidth = Math.max(1, len * 0.008);
  for (let row = detail ? -2 : 9; row <= 2; row++) for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(-L * 0.62 + i * len * 0.14 + (row % 2) * len * 0.06, row * Hh * 0.34, len * 0.055, -0.4, Math.PI * 0.75);
    ctx.stroke();
  }
  // wet highlight along the back
  ctx.globalAlpha = alpha * 0.5; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(L * 0.05, -Hh * 0.62, len * 0.3, Hh * 0.2, -0.06, 0, 7); ctx.fill();
  ctx.restore(); ctx.globalAlpha = alpha;
  // dorsal fin with rays
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -Hh * 0.86);
  ctx.quadraticCurveTo(len * 0.02, -Hh * 1.55, len * 0.24, -Hh * 0.82);
  ctx.quadraticCurveTo(len * 0.02, -Hh * 0.98, -len * 0.16, -Hh * 0.86);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(4,40,50,.3)'; ctx.lineWidth = Math.max(1, len * 0.007);
  for (const t of detail ? [0.25, 0.5, 0.75] : []) {
    ctx.beginPath(); ctx.moveTo(-len * 0.16 + t * len * 0.4, -Hh * 0.88);
    ctx.lineTo(-len * 0.1 + t * len * 0.3, -Hh * 1.32); ctx.stroke();
  }
  // pectoral fin
  ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.moveTo(L * 0.32, Hh * 0.3);
  ctx.quadraticCurveTo(L * 0.05, Hh * 1.05, -L * 0.12, Hh * 0.95);
  ctx.quadraticCurveTo(L * 0.08, Hh * 0.45, L * 0.32, Hh * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = alpha;
  // gill curve, eye with catchlight, open mouth at the snout tip
  ctx.strokeStyle = 'rgba(4,40,50,.5)'; ctx.lineWidth = Math.max(1.4, len * 0.014);
  ctx.beginPath(); ctx.arc(L * 0.42, 0, Hh * 0.78, -1.15, 1.15); ctx.stroke();
  const er = len * 0.042 + 2;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(L * 0.66, -Hh * 0.28, er, 0, 7); ctx.fill();
  ctx.fillStyle = '#10222b'; ctx.beginPath(); ctx.arc(L * 0.7, -Hh * 0.28, er * 0.58, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(L * 0.74, -Hh * 0.42, er * 0.22, 0, 7); ctx.fill();
  ctx.strokeStyle = '#10222b'; ctx.lineWidth = Math.max(1.6, len * 0.016); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(L * 0.9, Hh * 0.14, len * 0.055, 0.5, 2.5); ctx.stroke();
  // water droplets still clinging to a freshly landed fish
  if (detail) {
    ctx.fillStyle = 'rgba(240,253,255,.9)';
    for (const [dx, dy, dr] of [[-0.3, -0.55, 0.016], [0.12, -0.72, 0.02], [0.44, -0.4, 0.014], [-0.52, -0.2, 0.013]]) {
      ctx.beginPath(); ctx.arc(dx * len, dy * Hh, len * dr + 1.2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
