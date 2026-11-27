// Merapi Ridge Run — the renderer, part 1: sky, terrain and the aircraft.
// Everything is drawn on one canvas in one flat style: a day sky with sun
// and clouds, ridge layers in depth, terraced fields, a river, villages, a
// runway, gold target rings, and the aircraft itself in chase view. The
// camera follows the plane, so the world scrolls past beneath it.

import { VIEW, PALETTE, WORLD } from './config.js';
import { groundAt } from './world.js';
import { hillNoise } from './random.js';
import { altitudeAgl } from './plane.js';

// Where the plane sits on screen, across: 30% from the left. Its height on
// screen moves with altitude (see makeCamera): on the ground it sits at
// y = 326, and it rides up the screen as the aircraft climbs.
const PLANE_X = 384;

// World metres -> screen pixels for the current camera. The camera looks
// further down as the aircraft climbs, so the ridge and the runway stay in
// frame instead of sliding off the bottom: the offset grows from 100 m on
// the ground to 200 m at altitude, and the plane rides up the screen as it
// climbs. The offset is ground clearance plus 60 m, so the ground under
// the aircraft sits near the same screen line whenever the aircraft is
// within 200 m of it, and the gap to that line reads as altitude. The
// plane's screen height is part of the camera, so mouse steering and the
// renderer always agree where the aircraft is.
export function makeCamera(plane, world) {
  const agl = world ? altitudeAgl(plane, world) : 0;
  const offset = Math.min(Math.max(100, agl + 60), 200);
  const camY = plane.y - offset;
  return {
    x: plane.x,
    y: camY,
    planeY: VIEW.panelTop - offset * 2.4,
    toScreenX: (wx) => PLANE_X + (wx - plane.x) * 2.4,
    toScreenY: (wy) => VIEW.panelTop - (wy - camY) * 2.4,
  };
}

function skyGradient(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.panelTop);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  return g;
}

function drawSun(ctx, time) {
  // Top-left, so it never sits behind a target ring (rings are always ahead,
  // to the right of the aircraft).
  const x = 180;
  const y = 96 + Math.sin(time * 0.00012) * 6;
  const glow = ctx.createRadialGradient(x, y, 10, x, y, 120);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 120, y - 120, 240, 240);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(ctx, x, y, s, shade) {
  ctx.fillStyle = shade ? PALETTE.cloudShade : PALETTE.cloud;
  ctx.beginPath();
  ctx.ellipse(x, y, 62 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 38 * s, y + 6 * s, 38 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 40 * s, y + 7 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, world, cam, time) {
  for (const c of world.clouds) {
    const drift = ((c.x + time * 0.001 * c.drift) % WORLD.legLength);
    const sx = PLANE_X + (drift - cam.x) * 2.4 * 0.55;
    if (sx < -160 || sx > VIEW.width + 160) continue;
    const sy = VIEW.panelTop - (c.y - cam.y) * 2.4 * 0.55 - 60;
    if (sy < -60 || sy > VIEW.panelTop) continue;
    drawCloud(ctx, sx, sy, c.s, false);
    drawCloud(ctx, sx + 6, sy + 12, c.s * 0.9, true);
  }
}

// A distant ridge, drawn lighter and slower than the real ground, for depth.
// It is a band hanging in the haze, not a slab: the sky shows below it, and
// the real ground (drawn after) covers the bottom whenever it is in frame.
function drawFarRidge(ctx, cam) {
  ctx.fillStyle = PALETTE.ridgeFar;
  const pts = [];
  for (let sx = 0; sx <= VIEW.width; sx += 16) {
    const wx = cam.x + (sx - PLANE_X) / 2.4 / 0.55;
    const h = 300 + hillNoise(77, wx / 450) * 260;
    pts.push([sx, VIEW.panelTop - (h - cam.y) * 2.4 * 0.55 - 40]);
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(VIEW.width, pts[pts.length - 1][1] + 80);
  ctx.lineTo(0, pts[0][1] + 80);
  ctx.closePath();
  ctx.fill();
}

// The real ground: a filled ridge with a grassy top, terraced steps, a river
// in the valley and villages tucked on the flats.
function drawGround(ctx, world, cam) {
  const ground = world.ground;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.panelTop + 4);
  for (let sx = 0; sx <= VIEW.width; sx += 8) {
    const wx = cam.x + (sx - PLANE_X) / 2.4;
    const gy = groundAt(ground, wx);
    ctx.lineTo(sx, cam.toScreenY(gy));
  }
  ctx.lineTo(VIEW.width, VIEW.panelTop + 4);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.panelTop);
  g.addColorStop(0, PALETTE.ridgeMid);
  g.addColorStop(1, PALETTE.ridgeNear);
  ctx.fillStyle = g;
  ctx.fill();

  // Grassy crest along the top edge of the ridge.
  ctx.strokeStyle = PALETTE.field;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let sx = 0; sx <= VIEW.width; sx += 8) {
    const wx = cam.x + (sx - PLANE_X) / 2.4;
    const sy = cam.toScreenY(groundAt(ground, wx));
    if (sx === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Terraces: flat green steps on the gentler slopes.
  ctx.fillStyle = PALETTE.terrace;
  for (const t of world.terraces) {
    const x0 = cam.toScreenX(t.x0);
    const x1 = cam.toScreenX(t.x1);
    if (x1 < -20 || x0 > VIEW.width + 20) continue;
    const sy = cam.toScreenY(t.y);
    ctx.fillRect(x0, sy - 4, x1 - x0, 10);
  }

  // River: a blue ribbon hugging the valley floor, not a slab to the panel.
  const rx0 = cam.toScreenX(world.river.x0);
  const rx1 = cam.toScreenX(world.river.x1);
  if (rx1 > -20 && rx0 < VIEW.width + 20) {
    ctx.fillStyle = PALETTE.river;
    const top = [];
    const bot = [];
    for (let sx = Math.max(0, rx0); sx <= Math.min(VIEW.width, rx1); sx += 8) {
      const wx = cam.x + (sx - PLANE_X) / 2.4;
      const sy = cam.toScreenY(groundAt(ground, wx)) + 2;
      top.push([sx, sy]);
      bot.push([sx, sy + 12]);
    }
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (const p of top) ctx.lineTo(p[0], p[1]);
    for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  // Villages: small houses with red roofs and drifting smoke.
  for (const v of world.villages) {
    const vx = cam.toScreenX(v.x);
    if (vx < -160 || vx > VIEW.width + 160) continue;
    const vy = cam.toScreenY(v.y);
    for (const h of v.houses) {
      const hx = vx + h.dx * 0.9;
      ctx.fillStyle = '#e8dcc3';
      ctx.fillRect(hx - h.w / 2, vy - h.h, h.w, h.h);
      ctx.fillStyle = '#b0492f';
      ctx.beginPath();
      ctx.moveTo(hx - h.w / 2 - 3, vy - h.h);
      ctx.lineTo(hx, vy - h.h - 12);
      ctx.lineTo(hx + h.w / 2 + 3, vy - h.h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// The runway: a dark strip with white dashes and a windsock at its start.
function drawRunway(ctx, world, cam) {
  const r = world.runway;
  const x0 = cam.toScreenX(r.x0);
  const x1 = cam.toScreenX(r.x1);
  if (x1 < -20 || x0 > VIEW.width + 20) return;
  const sy = cam.toScreenY(r.y);
  ctx.fillStyle = PALETTE.runway;
  ctx.fillRect(x0, sy - 6, x1 - x0, 12);
  ctx.fillStyle = PALETTE.runwayLine;
  for (let d = r.x0 + 60; d < r.x1 - 40; d += 120) {
    const dx = cam.toScreenX(d);
    ctx.fillRect(dx, sy - 1, 52, 3);
  }
  // Windsock on a pole just before the runway threshold, clear of the
  // painted runway name.
  const wx = cam.toScreenX(r.x0 - 40);
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wx, sy - 6);
  ctx.lineTo(wx, sy - 44);
  ctx.stroke();
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(wx, sy - 44);
  ctx.lineTo(wx + 26, sy - 38);
  ctx.lineTo(wx, sy - 32);
  ctx.closePath();
  ctx.fill();
  // "RUNWAY" painted on the strip, readable when close.
  if (x1 - x0 > 240) {
    ctx.fillStyle = 'rgba(242, 242, 232, 0.85)';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('R W Y  2 7', (x0 + x1) / 2, sy + 4);
  }
}

// Gold target rings, with a pulsing glow on the next one and a distance tag.
function drawRings(ctx, world, cam, time, next) {
  for (const ring of world.rings) {
    const sx = cam.toScreenX(ring.x);
    if (sx < -80 || sx > VIEW.width + 80) continue;
    const sy = cam.toScreenY(ring.y);
    const r = ring.r * 2.4;
    if (ring.passed) continue;
    const isNext = next === ring;
    ctx.save();
    if (isNext) {
      const pulse = 0.5 + 0.2 * Math.sin(time * 0.006);
      ctx.shadowColor = PALETTE.ring;
      ctx.shadowBlur = 26;
      ctx.globalAlpha = pulse;
    }
    ctx.strokeStyle = PALETTE.ring;
    ctx.lineWidth = isNext ? 7 : 5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r - 6, 0, Math.PI * 2);
    ctx.stroke();
    if (isNext) {
      ctx.fillStyle = PALETTE.ring;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      // Under the ring when it rides high, so the label never clips off the top.
      const ly = sy - r - 12 < 18 ? sy + r + 26 : sy - r - 12;
      ctx.fillText('NEXT RING', sx, ly);
    }
  }
}

// The aircraft, drawn side-on in chase view: a red high-wing prop plane with
// a glass canopy, spinning prop blur and a white trim stripe. It reads as a
// built machine, not a triangle.
function drawPlane(ctx, plane, time, cam) {
  ctx.save();
  ctx.translate(PLANE_X, cam.planeY);
  ctx.rotate(-plane.pitch);
  if (plane.stalled) ctx.rotate(Math.sin(time * 0.02) * 0.05);

  // Prop blur: a translucent disc at the nose.
  ctx.fillStyle = 'rgba(200, 210, 220, 0.35)';
  ctx.beginPath();
  ctx.ellipse(34, 0, 5, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(34, -24);
  ctx.lineTo(34, 24);
  ctx.stroke();

  // Fuselage.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.quadraticCurveTo(10, -14, 34, -2);
  ctx.quadraticCurveTo(38, 0, 34, 3);
  ctx.quadraticCurveTo(8, 10, -30, 8);
  ctx.quadraticCurveTo(-38, 6, -34, -6);
  ctx.closePath();
  ctx.fill();

  // White trim stripe along the fuselage.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-28, -2, 56, 3);

  // Canopy glass.
  ctx.fillStyle = PALETTE.planeGlass;
  ctx.beginPath();
  ctx.moveTo(2, -11);
  ctx.quadraticCurveTo(16, -12, 20, -3);
  ctx.lineTo(2, -3);
  ctx.closePath();
  ctx.fill();

  // High wing.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(6, -10);
  ctx.lineTo(2, -30);
  ctx.lineTo(-12, -30);
  ctx.closePath();
  ctx.fill();

  // Tail fin and stabiliser.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath();
  ctx.moveTo(-30, -6);
  ctx.lineTo(-38, -22);
  ctx.lineTo(-30, -22);
  ctx.lineTo(-24, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-38, 2, 14, 4);

  // Landing gear, tucked when flying.
  if (plane.onGround) {
    ctx.strokeStyle = '#2c2c2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-14, 16);
    ctx.moveTo(12, 8);
    ctx.lineTo(12, 16);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(-14, 18, 4, 0, Math.PI * 2);
    ctx.arc(12, 18, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Part 2: the cockpit panel — lit instruments — and the screens around play.
// ---------------------------------------------------------------------------

function gaugeFace(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.gaugeFace;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gaugeRing;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

// Artificial horizon: a round gauge split sky/ground, tilted by the bank of
// the flight path and shifted by the pitch, with a fixed aircraft symbol.
function drawHorizon(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 3, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(0);
  const shift = Math.max(-r, Math.min(r, plane.pitch * r * 1.4));
  ctx.fillStyle = PALETTE.horizonSky;
  ctx.fillRect(-r, -r, r * 2, r + shift);
  ctx.fillStyle = PALETTE.horizonGround;
  ctx.fillRect(-r, shift, r * 2, r - shift + 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, shift);
  ctx.lineTo(r, shift);
  ctx.stroke();
  ctx.restore();
  // Fixed aircraft symbol: wings and a dot.
  ctx.strokeStyle = PALETTE.gaugeAmber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 22, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 22, y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gaugeAmber;
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r + 16);
}

// A round dial with a needle: value mapped across a 240-degree sweep.
function drawDial(ctx, x, y, r, label, value, min, max, unit, zones) {
  gaugeFace(ctx, x, y, r);
  const span = Math.PI * 1.33;
  const start = Math.PI * 0.75;
  for (const z of zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r - 6, start + ((z.from - min) / (max - min)) * span, start + ((z.to - min) / (max - min)) * span);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x, y + 2);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(unit, x, y + 18);
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const ang = start + frac * span;
  ctx.strokeStyle = PALETTE.gaugeRed;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(ang) * (r - 10), y + Math.sin(ang) * (r - 10));
  ctx.stroke();
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(label, x, y + r + 16);
}

// A vertical bar gauge: fuel and throttle, with green/amber/red bands.
function drawBar(ctx, x, y, w, h, label, frac, color) {
  ctx.fillStyle = PALETTE.gaugeFace;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gaugeRing;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  const fillH = Math.max(0, Math.min(1, frac)) * (h - 6);
  ctx.fillStyle = color;
  ctx.fillRect(x + 3, y + h - 3 - fillH, w - 6, fillH);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h + 16);
}

// The compass strip: a moving tape of headings with the current one centred.
function drawCompass(ctx, x, y, w, heading) {
  ctx.fillStyle = PALETTE.gaugeFace;
  ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = PALETTE.gaugeRing;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 34);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, 34);
  ctx.clip();
  const pxPerDeg = 4;
  const centre = x + w / 2;
  for (let d = -60; d <= 60; d += 5) {
    const hdg = Math.round(((heading + d) % 360 + 360) % 360);
    const sx = centre + d * pxPerDeg;
    const major = hdg % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.text : PALETTE.textDim;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, y + 6);
    ctx.lineTo(sx, y + (major ? 16 : 11));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillText(names[hdg] ?? String(hdg).padStart(3, '0'), sx, y + 29);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.gaugeAmber;
  ctx.beginPath();
  ctx.moveTo(centre, y + 2);
  ctx.lineTo(centre - 5, y - 6);
  ctx.lineTo(centre + 5, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(((heading % 360) + 360) % 360)).padStart(3, '0') + '°', centre, y + 52);
}

// The whole cockpit panel: horizon, airspeed, altitude, compass, fuel,
// throttle, and the score line. Instruments are lit: bright faces on dark.
export function drawPanel(ctx, plane, score, combo, ringsAhead, heading, altAgl, speedKmh) {
  const top = VIEW.panelTop;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, top, VIEW.width, VIEW.height - top);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, top, VIEW.width, 3);

  drawHorizon(ctx, 92, top + 66, 52, plane);
  drawDial(ctx, 216, top + 66, 52, 'AIRSPEED', speedKmh, 0, 360, 'km/h', [
    { from: 0, to: 72, color: PALETTE.gaugeRed },
    { from: 72, to: 300, color: PALETTE.gaugeGreen },
    { from: 300, to: 360, color: PALETTE.gaugeAmber },
  ]);
  drawDial(ctx, 340, top + 66, 52, 'ALTITUDE', altAgl, 0, 600, 'm AGL', [
    { from: 0, to: 60, color: PALETTE.gaugeAmber },
    { from: 60, to: 600, color: PALETTE.gaugeGreen },
  ]);
  drawCompass(ctx, 430, top + 26, 300, heading);

  const fuelColor = plane.fuel > 30 ? PALETTE.gaugeGreen : plane.fuel > 12 ? PALETTE.gaugeAmber : PALETTE.gaugeRed;
  drawBar(ctx, 790, top + 22, 26, 92, 'FUEL', plane.fuel / 100, fuelColor);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(plane.fuel) + '%', 803, top + 14);
  const thrColor = plane.boosting ? PALETTE.gaugeAmber : PALETTE.gaugeGreen;
  drawBar(ctx, 836, top + 22, 26, 92, 'THR', plane.throttle, thrColor);
  if (plane.stalled) {
    ctx.fillStyle = PALETTE.gaugeRed;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('STALL', 849, top + 14);
  }

  // Score block, right side.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(score).padStart(6, '0'), 1240, top + 44);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('SCORE', 1240, top + 64);
  ctx.fillStyle = combo > 1 ? PALETTE.ring : PALETTE.textDim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(combo > 1 ? 'COMBO x' + combo : 'RINGS LEFT ' + ringsAhead, 1240, top + 88);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('P pause · R restart · M sound · mouse steers · Space boost', 920, top + 132);
}

// A small arrow at the screen edge pointing at the next ring when it is
// off view — sideways when it is ahead or behind, up or down when it rides
// above or below the camera. Rings sit 130–260 m above the ground, so a
// ring is often off the top of the screen until the aircraft climbs to it;
// without the chevron the player would have no idea which way to go.
export function drawNextRingArrow(ctx, world, cam, next) {
  if (!next) return;
  const sx = cam.toScreenX(next.x);
  const sy = cam.toScreenY(next.y);
  const offX = sx < -40 || sx > VIEW.width + 40;
  const offY = sy < 20 || sy > VIEW.panelTop - 20;
  if (!offX && !offY) return;
  const ax = Math.max(30, Math.min(VIEW.width - 30, sx));
  const ay = Math.max(40, Math.min(VIEW.panelTop - 40, sy));
  ctx.fillStyle = PALETTE.ring;
  ctx.beginPath();
  if (offY && !offX) {
    // Ring above or below: a chevron pointing up or down.
    const dir = sy < 20 ? -1 : 1;
    ctx.moveTo(ax, ay + dir * 14);
    ctx.lineTo(ax - 14, ay - dir * 8);
    ctx.lineTo(ax + 14, ay - dir * 8);
  } else if (offX && !offY) {
    // Ring ahead or behind: a chevron pointing left or right.
    const dir = sx < 0 ? -1 : 1;
    ctx.moveTo(ax + dir * 14, ay);
    ctx.lineTo(ax - dir * 8, ay - 14);
    ctx.lineTo(ax - dir * 8, ay + 14);
  } else {
    // Off both ways: a diamond at the corner.
    ctx.moveTo(ax, ay - 12);
    ctx.lineTo(ax + 12, ay);
    ctx.lineTo(ax, ay + 12);
    ctx.lineTo(ax - 12, ay);
  }
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(Math.abs(next.x - cam.x)) + ' m', ax, ay + 30);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(10, 18, 28, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.panelTop);
  ctx.fillStyle = accent;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px system-ui, sans-serif';
  let y = 268;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, y);
    y += 34;
  }
}

// The title screen: the game's name, what it is, and how to fly it.
export function drawMenu(ctx, best, leg) {
  overlay(ctx, 'MERAPI RIDGE RUN', [
    'A ridge-running flight game: thread the gold rings, mind the fuel,',
    'and bring her home on the runway at the end of the leg.',
    '',
    '↑ / W climb    ↓ / S dive    → / D throttle    ← / A slow down',
    'Space boost  ·  mouse steers  ·  P pause  ·  R restart  ·  M sound',
    '',
    'Route: ' + leg + '   ·   Best score: ' + String(best).padStart(6, '0'),
    '',
    'Press ENTER to fly',
  ], PALETTE.ring);
}

export function drawPaused(ctx) {
  overlay(ctx, 'PAUSED', ['The ridge waits. Press P to keep flying.', 'R restarts the leg from the runway.'], PALETTE.text);
}

export function drawCrashed(ctx, score, reason) {
  overlay(ctx, 'CRASHED', [
    reason,
    '',
    'Score: ' + String(score).padStart(6, '0'),
    '',
    'Press R to fly again, or ENTER for the menu.',
  ], PALETTE.gaugeRed);
}

export function drawComplete(ctx, score, perfect) {
  overlay(ctx, 'SORTIE COMPLETE', [
    perfect ? 'A perfect landing — smooth as glass on runway 27.' : 'Wheels down on runway 27. The leg is yours.',
    '',
    'Score: ' + String(score).padStart(6, '0'),
    '',
    'Press ENTER for the next leg, or R to fly this one again.',
  ], PALETTE.gaugeGreen);
}

// The full frame: sky, world, aircraft, panel, and the state overlay.
export function drawFrame(ctx, game, time) {
  const { world, plane } = game;
  const cam = makeCamera(plane, world);
  ctx.fillStyle = skyGradient(ctx);
  ctx.fillRect(0, 0, VIEW.width, VIEW.panelTop);
  drawSun(ctx, time);
  drawClouds(ctx, world, cam, time);
  drawFarRidge(ctx, cam);
  drawGround(ctx, world, cam);
  drawRunway(ctx, world, cam);
  drawRings(ctx, world, cam, time, game.nextRing);
  drawPlane(ctx, plane, time, cam);
  drawNextRingArrow(ctx, world, cam, game.nextRing);
  drawPanel(ctx, plane, game.score, game.combo, game.ringsAhead, game.heading, game.altAgl, game.speedKmh);
  if (game.state === 'menu') drawMenu(ctx, game.best, game.legName);
  else if (game.state === 'paused') drawPaused(ctx);
  else if (game.state === 'crashed') drawCrashed(ctx, game.score, game.crashReason);
  else if (game.state === 'complete') drawComplete(ctx, game.score, game.perfect);
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (game.flash * 0.5).toFixed(2) + ')';
    ctx.fillRect(0, 0, VIEW.width, VIEW.panelTop);
  }
}

