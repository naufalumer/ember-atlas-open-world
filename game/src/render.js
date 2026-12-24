// All drawing: terrain crop, props, landmarks, courier, skiff, HUD, atlas map.
import { BEACONS, LANDMARKS, PALETTE, ROUTE, UPGRADES, VIEW, WORLD } from "./config.js";
import { heightAt } from "./world.js";

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function label(g, text, x, y, size = 15, color = "#fff8e7") {
  g.font = `700 ${size}px Georgia, serif`; g.textAlign = "center";
  const dark = ["#173042", "#5d4028", "#8a4f30", "#8a6a42", "#c94f42"].includes(color);
  g.lineWidth = 3; g.strokeStyle = dark ? "rgba(243,227,189,.85)" : "rgba(16,38,54,.65)";
  g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
}
function shadow(g, x, y, rx, ry) {
  g.fillStyle = "rgba(20,40,30,.28)";
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.29); g.fill();
}

export function drawWorld(g, S) {
  const cam = S.camera, t = S.time;
  g.fillStyle = "#175a7d"; g.fillRect(0, 0, VIEW.w, VIEW.h);
  const tc = S.terrain;
  g.drawImage(tc.canvas, cam.x * tc.scale, cam.y * tc.scale, VIEW.w * tc.scale, VIEW.h * tc.scale, 0, 0, VIEW.w, VIEW.h);
  // Animated foam + wave glints on water.
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const wx = ((i * 173 + t * 22) % (WORLD.w)), wy = (i * 331) % WORLD.h;
    const sx = wx - cam.x, sy = wy - cam.y;
    if (sx < -40 || sy < -20 || sx > VIEW.w + 40 || sy > VIEW.h + 20) continue;
    if (heightAt(wx, wy) > 0.0) continue;
    g.beginPath(); g.arc(sx, sy, 12 + (i % 4) * 5, 0.15, 2.4); g.stroke();
  }
  drawRoute(g, S);
  // Ember pickups glow above ground.
  for (const e of S.embers) {
    if (e.taken) continue;
    const sx = e.x - cam.x, sy = e.y - cam.y + Math.sin(t * 3 + e.bob) * 4;
    if (sx < -30 || sy < -30 || sx > VIEW.w + 30 || sy > VIEW.h + 30) continue;
    const grad = g.createRadialGradient(sx, sy, 1, sx, sy, 22);
    grad.addColorStop(0, "rgba(255,190,90,.95)"); grad.addColorStop(1, "rgba(255,122,60,0)");
    g.fillStyle = grad; g.beginPath(); g.arc(sx, sy, 22, 0, 6.29); g.fill();
    g.fillStyle = "#fff2c8"; g.beginPath(); g.arc(sx, sy, 4.5, 0, 6.29); g.fill();
  }
  // Y-sorted props + landmarks + actors share one painter pass.
  const drawables = [];
  for (const p of S.props) {
    const sx = p.x - cam.x, sy = p.y - cam.y;
    if (sx > -90 && sy > -130 && sx < VIEW.w + 90 && sy < VIEW.h + 60)
      drawables.push({ y: p.y, fn: () => drawProp(g, p, sx, sy, t) });
  }
  for (const l of LANDMARKS) {
    const sx = l.x - cam.x, sy = l.y - cam.y;
    if (sx > -260 && sy > -340 && sx < VIEW.w + 260 && sy < VIEW.h + 120)
      drawables.push({ y: l.y + 30, fn: () => drawLandmark(g, l, sx, sy, t) });
  }
  BEACONS.forEach((b, i) => {
    const sx = b.x - cam.x, sy = b.y - cam.y;
    if (sx > -160 && sy > -260 && sx < VIEW.w + 160 && sy < VIEW.h + 80)
      drawables.push({ y: b.y + 20, fn: () => drawBeacon(g, b, sx, sy, t, S.lit[i], i === S.quest) });
  });
  for (const w of S.wolves) drawables.push({ y: w.y, fn: () => drawWolf(g, w, w.x - cam.x, w.y - cam.y, t) });
  for (const n of S.npcs) drawables.push({ y: n.y, fn: () => drawNpc(g, n, n.x - cam.x, n.y - cam.y, t) });
  drawables.push({ y: S.boat.y, fn: () => drawBoat(g, S, S.boat.x - cam.x, S.boat.y - cam.y, t) });
  if (!S.player.sailing)
    drawables.push({ y: S.player.y + 1, fn: () => drawCourier(g, S, S.player.x - cam.x, S.player.y - cam.y, t) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
  drawParticles(g, S);
  // Objective beacon of light so the task is readable from anywhere on screen.
  const target = BEACONS[S.quest];
  if (target && S.mode === "play") {
    const sx = target.x - cam.x, sy = target.y - cam.y;
    if (sx > -60 && sx < VIEW.w + 60 && sy > -60 && sy < VIEW.h + 60) {
      const grad = g.createLinearGradient(sx, sy - 300, sx, sy);
      grad.addColorStop(0, "rgba(255,200,90,0)"); grad.addColorStop(1, "rgba(255,200,90,.5)");
      g.fillStyle = grad; g.fillRect(sx - 13, sy - 300, 26, 300);
    }
  }
  // Day-cycle wash + vignette.
  const night = Math.max(0, Math.sin(S.dayT * 6.28 - 1.2)) * 0.34;
  if (night > 0.02) { g.fillStyle = `rgba(18,24,64,${night})`; g.fillRect(0, 0, VIEW.w, VIEW.h); }
  const vg = g.createRadialGradient(640, 360, 420, 640, 360, 860);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(8,20,32,.32)");
  g.fillStyle = vg; g.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawRoute(g, S) {
  const cam = S.camera;
  g.save();
  g.strokeStyle = "rgba(255,248,220,.85)"; g.lineWidth = 4; g.setLineDash([2, 14]);
  g.lineCap = "round"; g.beginPath();
  ROUTE.forEach(([x, y], i) => i ? g.lineTo(x - cam.x, y - cam.y) : g.moveTo(x - cam.x, y - cam.y));
  g.stroke(); g.restore();
}

function drawProp(g, p, x, y, t) {
  const s = p.s, sway = Math.sin(t * 1.6 + p.sway) * 2;
  if (p.kind === "pine" || p.kind === "tree") {
    shadow(g, x + 6, y + 4, 20 * s, 7 * s);
    g.fillStyle = "#6b4a2f"; g.fillRect(x - 3 * s, y - 18 * s, 6 * s, 20 * s);
    const greens = p.kind === "pine" ? ["#2c5f3e", "#37754c", "#438a58"] : ["#3d7a4a", "#4f9459", "#67ad68"];
    greens.forEach((c, i) => {
      g.fillStyle = c; g.beginPath();
      g.arc(x + sway * (i + 1) * 0.4, y - (30 + i * 16) * s, (24 - i * 5) * s, 0, 6.29); g.fill();
    });
  } else if (p.kind === "palm") {
    shadow(g, x + 8, y + 4, 18 * s, 6 * s);
    g.strokeStyle = "#8a6a42"; g.lineWidth = 5 * s; g.beginPath();
    g.moveTo(x, y); g.quadraticCurveTo(x + 8 * s, y - 26 * s, x + 16 * s + sway, y - 46 * s); g.stroke();
    g.strokeStyle = "#3f9257"; g.lineWidth = 4 * s;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      g.beginPath(); g.moveTo(x + 16 * s + sway, y - 46 * s);
      g.quadraticCurveTo(x + 16 * s + Math.cos(a) * 26 * s, y - 58 * s,
        x + 16 * s + Math.cos(a) * 38 * s, y - 38 * s + Math.sin(a) * 8 * s); g.stroke();
    }
  } else if (p.kind === "house") {
    shadow(g, x + 8, y + 6, 42, 12);
    g.fillStyle = ["#f2e2c4", "#eed9b8", "#f6ead2"][Math.floor(p.hue * 3)];
    g.fillRect(x - 34, y - 44, 68, 48);
    g.fillStyle = ["#b5533c", "#9c4a3a", "#c46a45"][Math.floor(p.hue * 3)];
    g.beginPath(); g.moveTo(x - 42, y - 42); g.lineTo(x, y - 78); g.lineTo(x + 42, y - 42); g.closePath(); g.fill();
    g.fillStyle = "#5d4028"; g.fillRect(x - 8, y - 28, 16, 32);
    g.fillStyle = "#ffd98a"; g.fillRect(x - 26, y - 32, 12, 12); g.fillRect(x + 15, y - 32, 12, 12);
    g.strokeStyle = "rgba(90,60,35,.5)"; g.lineWidth = 2; g.strokeRect(x - 34, y - 44, 68, 48);
  } else if (p.kind === "rock") {
    shadow(g, x + 5, y + 4, 18 * s, 6 * s);
    g.fillStyle = "#8a7f72"; g.beginPath();
    g.moveTo(x - 18 * s, y); g.lineTo(x - 8 * s, y - 22 * s); g.lineTo(x + 8 * s, y - 28 * s);
    g.lineTo(x + 19 * s, y - 8 * s); g.lineTo(x + 15 * s, y); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath();
    g.moveTo(x - 8 * s, y - 22 * s); g.lineTo(x + 8 * s, y - 28 * s); g.lineTo(x + 4 * s, y - 10 * s); g.closePath(); g.fill();
  } else if (p.kind === "flower") {
    g.fillStyle = ["#ff8fb2", "#ffd166", "#c39bff", "#ffffff"][Math.floor(p.hue * 4)];
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + (i - 2) * 7, y + (i % 2) * 5, 3.4, 0, 6.29); g.fill(); }
  } else if (p.kind === "shell") {
    g.fillStyle = "rgba(255,240,220,.9)"; g.beginPath(); g.arc(x, y, 5 * s, 3.14, 6.29); g.fill();
  } else {
    g.strokeStyle = "rgba(46,110,60,.8)"; g.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      g.beginPath(); g.moveTo(x + i * 5, y);
      g.quadraticCurveTo(x + i * 7 + sway, y - 9 * s, x + i * 9 + sway, y - 15 * s); g.stroke();
    }
  }
}

function drawLandmark(g, l, x, y, t) {
  if (l.kind === "lighthouse") {
    shadow(g, x + 10, y + 6, 34, 10);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? "#c94f42" : "#f7f0dd"; g.fillRect(x - 17 + i * 1.6, y - 150 + i * 28, 34 - i * 3.2, 28); }
    g.fillStyle = "#33475c"; g.fillRect(x - 15, y - 172, 30, 24);
    const glow = g.createRadialGradient(x, y - 160, 2, x, y - 160, 90);
    glow.addColorStop(0, "rgba(255,220,130,.95)"); glow.addColorStop(1, "rgba(255,220,130,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(x, y - 160, 90, 0, 6.29); g.fill();
    g.save(); g.translate(x, y - 160); g.rotate(t * 0.5);
    g.fillStyle = "rgba(255,230,160,.28)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(230, -34); g.lineTo(230, 34); g.closePath(); g.fill(); g.restore();
  } else if (l.kind === "windmill") {
    shadow(g, x + 12, y + 6, 40, 11);
    g.fillStyle = "#efe3c8"; g.beginPath();
    g.moveTo(x - 30, y); g.lineTo(x - 18, y - 128); g.lineTo(x + 18, y - 128); g.lineTo(x + 30, y); g.closePath(); g.fill();
    g.fillStyle = "#a85b3f"; g.beginPath(); g.moveTo(x - 24, y - 126); g.lineTo(x, y - 162); g.lineTo(x + 24, y - 126); g.closePath(); g.fill();
    g.fillStyle = "#5d4028"; g.fillRect(x - 9, y - 38, 18, 38);
    g.save(); g.translate(x, y - 138); g.rotate(t * 0.7);
    for (let i = 0; i < 4; i++) {
      g.rotate(1.57); g.fillStyle = "#f7efda"; g.fillRect(-4, -92, 17, 88);
      g.strokeStyle = "#8a6a42"; g.lineWidth = 2; g.strokeRect(-4, -92, 17, 88);
    }
    g.restore();
    g.fillStyle = "#6b4a2f"; g.beginPath(); g.arc(x, y - 138, 8, 0, 6.29); g.fill();
  } else if (l.kind === "volcano") {
    shadow(g, x + 16, y + 10, 150, 26);
    g.fillStyle = "#6e5a52"; g.beginPath();
    g.moveTo(x - 190, y + 40); g.lineTo(x - 46, y - 230); g.lineTo(x + 52, y - 230); g.lineTo(x + 200, y + 40); g.closePath(); g.fill();
    g.fillStyle = "#857068"; g.beginPath();
    g.moveTo(x - 46, y - 230); g.lineTo(x + 10, y - 230); g.lineTo(x + 60, y + 40); g.lineTo(x - 40, y + 40); g.closePath(); g.fill();
    g.fillStyle = "#3d2f2c"; g.beginPath(); g.ellipse(x + 3, y - 230, 50, 14, 0, 0, 6.29); g.fill();
    g.fillStyle = "#ff7a3c"; g.beginPath(); g.ellipse(x + 3, y - 231, 34 + Math.sin(t * 4) * 4, 9, 0, 0, 6.29); g.fill();
    g.strokeStyle = "#ff9a4d"; g.lineWidth = 7; g.beginPath();
    g.moveTo(x - 8, y - 222); g.quadraticCurveTo(x - 30, y - 120, x - 66, y + 26); g.stroke();
    for (let i = 0; i < 7; i++) {
      const sy = y - 252 - ((t * 26 + i * 34) % 150);
      g.fillStyle = `rgba(240,240,240,${0.5 - (y - 252 - sy) / 340})`;
      g.beginPath(); g.arc(x + Math.sin(i * 2.4 + t) * 16 + (y - 252 - sy) * 0.22, sy, 15 + i * 3, 0, 6.29); g.fill();
    }
  } else if (l.kind === "ruins") {
    shadow(g, x + 10, y + 8, 110, 18);
    g.fillStyle = "#b8ab94";
    [-86, -46, 46, 86].forEach((dx, i) => {
      const hgt = [128, 92, 150, 104][i];
      g.fillRect(x + dx - 13, y - hgt, 26, hgt);
      g.fillRect(x + dx - 18, y - hgt - 10, 36, 12);
      g.fillStyle = "rgba(90,80,60,.35)"; g.fillRect(x + dx + 4, y - hgt, 5, hgt); g.fillStyle = "#b8ab94";
    });
    g.fillRect(x - 104, y - 168, 208, 20);
    g.fillStyle = "#8f8268"; g.font = "700 26px Georgia,serif"; g.textAlign = "center";
    g.fillText("✦  V E Y  ✦", x, y - 152);
    g.fillStyle = "#9c8f74"; g.fillRect(x - 60, y - 16, 120, 16);
  } else if (l.kind === "crystal") {
    [[-50, 90, "#7fd4ff"], [0, 140, "#b48cff"], [52, 96, "#7ff0d4"], [-18, 64, "#ffd4f2"]].forEach(([dx, hgt, c]) => {
      g.fillStyle = c; g.globalAlpha = 0.88; g.beginPath();
      g.moveTo(x + dx - 20, y); g.lineTo(x + dx, y - hgt); g.lineTo(x + dx + 20, y); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath();
      g.moveTo(x + dx, y - hgt); g.lineTo(x + dx + 20, y); g.lineTo(x + dx + 2, y); g.closePath(); g.fill();
      g.globalAlpha = 1;
    });
  } else if (l.kind === "harbor") {
    g.fillStyle = "#8a6a42";
    for (let i = 0; i < 7; i++) g.fillRect(x - 130 + i * 38, y + 66, 30, 12);
    g.fillStyle = "#6b4a2f";
    for (let i = 0; i < 8; i++) g.fillRect(x - 126 + i * 38, y + 66, 6, 30);
    g.strokeStyle = "#5d4028"; g.lineWidth = 4;
    [-90, 30, 120].forEach((dx) => { g.beginPath(); g.moveTo(x + dx, y + 66); g.lineTo(x + dx, y + 6); g.stroke(); });
    g.fillStyle = "#ffb84d";
    [-90, 30, 120].forEach((dx) => { g.beginPath(); g.arc(x + dx, y + 2, 7, 0, 6.29); g.fill(); });
  } else if (l.kind === "camp") {
    g.fillStyle = "#d98c5a"; g.beginPath();
    g.moveTo(x - 52, y); g.lineTo(x, y - 66); g.lineTo(x + 52, y); g.closePath(); g.fill();
    g.fillStyle = "#8a4f30"; g.beginPath();
    g.moveTo(x - 16, y); g.lineTo(x, y - 38); g.lineTo(x + 16, y); g.closePath(); g.fill();
    const fl = 1 + Math.sin(t * 9) * 0.18;
    g.fillStyle = "#ff8a3c"; g.beginPath(); g.ellipse(x + 78, y - 12 * fl, 11, 17 * fl, 0, 0, 6.29); g.fill();
    g.fillStyle = "#ffd166"; g.beginPath(); g.ellipse(x + 78, y - 8 * fl, 6, 10 * fl, 0, 0, 6.29); g.fill();
  } else if (l.kind === "village") {
    g.fillStyle = "#7a5a38"; g.fillRect(x - 4, y - 74, 8, 74);
    g.fillStyle = "#f3e3bd"; roundRect(g, x - 74, y - 112, 148, 42, 8); g.fill();
    g.strokeStyle = "#8a6a42"; g.lineWidth = 3; g.stroke();
    label(g, "Meadow Village", x, y - 85, 19, "#5d4028");
  }
  label(g, l.name, x, y + 34, 16);
}

function drawBeacon(g, b, x, y, t, lit, isTarget) {
  shadow(g, x + 8, y + 6, 40, 11);
  g.fillStyle = "#7d7264"; g.beginPath();
  g.moveTo(x - 34, y + 8); g.lineTo(x - 18, y - 86); g.lineTo(x + 18, y - 86); g.lineTo(x + 34, y + 8); g.closePath(); g.fill();
  g.fillStyle = "#958a78"; g.fillRect(x - 24, y - 104, 48, 20);
  if (lit || isTarget) {
    const pulse = lit ? 1 : 0.55 + Math.sin(t * 4) * 0.2;
    const glow = g.createRadialGradient(x, y - 122, 2, x, y - 122, 105 * pulse + 30);
    glow.addColorStop(0, lit ? "rgba(255,196,92,.98)" : "rgba(255,196,92,.55)");
    glow.addColorStop(1, "rgba(255,122,60,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(x, y - 122, 105 * pulse + 30, 0, 6.29); g.fill();
  }
  const fl = lit ? 1 + Math.sin(t * 8 + x) * 0.14 : 0.32;
  g.fillStyle = lit ? "#ff8a3c" : "#8a8a8a";
  g.beginPath(); g.ellipse(x, y - 122, 15 * fl + 4, 26 * fl + 6, 0, 0, 6.29); g.fill();
  g.fillStyle = lit ? "#ffe29a" : "#b5b5b5";
  g.beginPath(); g.ellipse(x, y - 116, 8 * fl + 2, 15 * fl + 3, 0, 0, 6.29); g.fill();
  label(g, (lit ? "🔥 " : "") + b.name, x, y + 32, 16, lit ? "#ffe2a8" : "#ffffff");
}

function drawCourier(g, S, x, y, t) {
  const p = S.player, moving = p.speedNow > 12;
  const bob = moving ? Math.abs(Math.sin(t * 11)) * 4 : Math.sin(t * 2.2) * 1.2;
  shadow(g, x + 3, y + 4, 17, 6);
  const squash = p.squash || 0;
  g.save(); g.translate(x, y - bob); g.scale(1 + squash * 0.14, 1 - squash * 0.12);
  // Cloak, tunic, scarf, hood: a readable courier silhouette at any zoom.
  g.fillStyle = "#27506e"; g.beginPath();
  g.moveTo(-13, 2); g.quadraticCurveTo(-17, -26, -6, -38); g.lineTo(8, -38);
  g.quadraticCurveTo(17, -24, 13, 2); g.quadraticCurveTo(0, 7, -13, 2); g.fill();
  g.fillStyle = "#e8b34b"; g.fillRect(-9, -24, 18, 5);
  g.fillStyle = "#f2c79b"; g.beginPath(); g.arc(0, -44, 11, 0, 6.29); g.fill();
  g.fillStyle = "#c94f42"; g.beginPath(); g.arc(0, -48, 12.5, 3.3, 6.1); g.fill();
  g.fillRect(-13, -50, 26, 5);
  g.fillStyle = "#ffdf8a"; g.beginPath(); g.arc(0, -57, 4, 0, 6.29); g.fill();
  // Lantern in hand with warm glow.
  const lx = p.facing * 19, ly = -18 + Math.sin(t * 5) * 2;
  const glow = g.createRadialGradient(lx, ly, 1, lx, ly, 44);
  glow.addColorStop(0, "rgba(255,205,110,.85)"); glow.addColorStop(1, "rgba(255,160,70,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(lx, ly, 44, 0, 6.29); g.fill();
  g.fillStyle = "#5d4028"; g.fillRect(lx - 5, ly - 7, 10, 14);
  g.fillStyle = "#ffe6a8"; g.fillRect(lx - 3, ly - 4, 6, 8);
  // Sword swing arc.
  if (p.swingT > 0) {
    g.strokeStyle = "rgba(255,240,200,.92)"; g.lineWidth = 6; g.lineCap = "round";
    g.beginPath(); g.arc(0, -24, 46, p.aim - 1.15 + (0.22 - p.swingT) * 5, p.aim + 0.5 + (0.22 - p.swingT) * 5); g.stroke();
  } else {
    g.strokeStyle = "#d9e6ee"; g.lineWidth = 4; g.beginPath();
    g.moveTo(-p.facing * 13, -20); g.lineTo(-p.facing * 24, -6); g.stroke();
  }
  g.restore();
  if (p.hurtT > 0) { g.fillStyle = `rgba(255,70,50,${p.hurtT * 1.4})`; g.beginPath(); g.arc(x, y - 26, 30, 0, 6.29); g.fill(); }
}

function drawBoat(g, S, x, y, t) {
  const b = S.boat, bob = Math.sin(t * 2.1) * 3, tilt = Math.sin(t * 1.7) * 0.035 + (b.speedNow || 0) * 0.00012;
  g.save(); g.translate(x, y + bob); g.rotate(tilt);
  g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 16, 58 + (b.speedNow || 0) * 0.12, 14, 0, 0, 6.29); g.stroke();
  shadow(g, 4, 14, 52, 13);
  g.fillStyle = "#7a4f2e"; g.beginPath();
  g.moveTo(-56, -4); g.quadraticCurveTo(-40, 20, 0, 22); g.quadraticCurveTo(44, 20, 60, -10);
  g.lineTo(44, -14); g.lineTo(-42, -14); g.closePath(); g.fill();
  g.fillStyle = "#9c6b3f"; g.fillRect(-44, -17, 92, 8);
  g.strokeStyle = "#5d4028"; g.lineWidth = 5; g.beginPath(); g.moveTo(2, -14); g.lineTo(2, -104); g.stroke();
  const billow = 14 + Math.sin(t * 3) * 4 + (b.speedNow || 0) * 0.05;
  g.fillStyle = "#fff6df"; g.beginPath();
  g.moveTo(6, -102); g.quadraticCurveTo(6 + billow + 34, -66, 6, -24); g.closePath(); g.fill();
  g.fillStyle = "#ffb84d"; g.beginPath();
  g.moveTo(6, -102); g.quadraticCurveTo(6 + billow + 34, -66, 6, -24);
  g.lineTo(6, -44); g.quadraticCurveTo(24 + billow * 0.6, -66, 6, -84); g.closePath(); g.fill();
  g.fillStyle = "#c94f42"; g.beginPath();
  g.moveTo(2, -104); g.lineTo(34 + Math.sin(t * 6) * 4, -97); g.lineTo(2, -89); g.closePath(); g.fill();
  if (S.player.sailing) {
    g.fillStyle = "#27506e"; g.beginPath(); g.arc(-16, -26, 12, 0, 6.29); g.fill();
    g.fillStyle = "#f2c79b"; g.beginPath(); g.arc(-16, -38, 9, 0, 6.29); g.fill();
    g.fillStyle = "#c94f42"; g.fillRect(-27, -46, 22, 5);
  }
  g.restore();
  label(g, "Ember Skiff", x, y + 42, 14, "#dff3ff");
}

function drawWolf(g, w, x, y, t) {
  const run = Math.sin(t * 13 + w.phase) * 5;
  shadow(g, x + 3, y + 4, 24, 7);
  g.save(); g.translate(x, y); g.scale(w.facing || 1, 1);
  g.strokeStyle = "#3a3f4a"; g.lineWidth = 5; g.lineCap = "round";
  [[-13, run], [13, -run]].forEach(([dx, r]) => { g.beginPath(); g.moveTo(dx, -10); g.lineTo(dx + r, 2); g.stroke(); });
  g.fillStyle = w.flash > 0 ? "#ffffff" : "#4a505e";
  g.beginPath(); g.ellipse(0, -18, 27, 14, 0, 0, 6.29); g.fill();
  g.beginPath(); g.arc(26, -27, 12, 0, 6.29); g.fill();
  g.beginPath(); g.moveTo(34, -24); g.lineTo(48, -19); g.lineTo(34, -15); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(19, -37); g.lineTo(23, -50); g.lineTo(29, -37); g.closePath(); g.fill();
  g.strokeStyle = "#3a3f4a"; g.lineWidth = 6; g.beginPath();
  g.moveTo(-26, -22); g.quadraticCurveTo(-42, -30 + run, -46, -14); g.stroke();
  g.fillStyle = "#ffb84d"; g.beginPath(); g.arc(29, -29, 2.6, 0, 6.29); g.fill();
  g.restore();
  if (w.hp < w.maxHp) {
    g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(x - 24, y - 58, 48, 6);
    g.fillStyle = "#ff7a5c"; g.fillRect(x - 24, y - 58, 48 * Math.max(0, w.hp / w.maxHp), 6);
  }
}

function drawNpc(g, n, x, y, t) {
  shadow(g, x + 2, y + 3, 14, 5);
  g.fillStyle = n.color; g.beginPath();
  g.moveTo(-11, 2); g.quadraticCurveTo(-13, -24, 0, -32); g.quadraticCurveTo(13, -24, 11, 2); g.closePath(); g.fill();
  g.fillStyle = "#f2c79b"; g.beginPath(); g.arc(0, -38, 9.5, 0, 6.29); g.fill();
  g.fillStyle = n.hat; g.fillRect(-13, -46, 26, 5); g.fillRect(-8, -56, 16, 11);
  if (n.talk) label(g, "!", x, y - 66 + Math.sin(t * 4) * 3, 22, "#ffd166");
}

function drawParticles(g, S) {
  for (const p of S.particles) {
    const sx = p.x - S.camera.x, sy = p.y - S.camera.y;
    g.globalAlpha = Math.max(0, Math.min(1, p.life));
    g.fillStyle = p.color; g.beginPath(); g.arc(sx, sy, p.r, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;
  for (const f of S.floaters) label(g, f.text, f.x - S.camera.x, f.y - S.camera.y, 19, f.color || "#ffe2a8");
}

export function drawHud(g, S) {
  const p = S.player;
  // Hearts + embers + coins (top-left parchment plate).
  g.fillStyle = "rgba(23,48,66,.78)"; roundRect(g, 16, 14, 292, 74, 14); g.fill();
  g.strokeStyle = "rgba(243,227,189,.65)"; g.lineWidth = 2; g.stroke();
  for (let i = 0; i < p.maxHearts; i++) {
    g.fillStyle = i < p.hearts ? "#ff5d6c" : "rgba(255,255,255,.25)";
    const x = 42 + i * 30, y = 40;
    g.beginPath(); g.moveTo(x, y + 10);
    g.bezierCurveTo(x - 15, y - 4, x - 7, y - 16, x, y - 6);
    g.bezierCurveTo(x + 7, y - 16, x + 15, y - 4, x, y + 10); g.fill();
  }
  g.font = "700 20px Georgia,serif"; g.textAlign = "left"; g.fillStyle = "#ffd98a";
  g.fillText(`🔥 ${p.embers} embers    ◎ ${p.coins} coins`, 30, 76);
  // Quest card (top-centre): the task, always readable.
  const target = BEACONS[S.quest];
  g.fillStyle = "rgba(243,227,189,.94)"; roundRect(g, 356, 14, 568, 78, 14); g.fill();
  g.strokeStyle = "#8a6a42"; g.lineWidth = 3; g.stroke();
  g.textAlign = "center"; g.fillStyle = "#8a4f30"; g.font = "700 15px Georgia,serif";
  g.fillText(target ? `✦ QUEST ${S.quest + 1} OF 5 — RELIGHT THE ATLAS ✦` : "✦ THE ATLAS BURNS BRIGHT ✦", 640, 38);
  g.fillStyle = "#173042"; g.font = "700 19px Georgia,serif";
  const task = target ? target.task : "Free-roam the archipelago, courier of the Ember Atlas";
  g.fillText(task.length > 62 ? task.slice(0, 62) + "…" : task, 640, 64);
  if (target) {
    const d = Math.round(Math.hypot(target.x - p.x, target.y - p.y) / 10);
    g.fillStyle = "#8a4f30"; g.font = "700 15px Georgia,serif";
    g.fillText(`${target.name} · ${d} m ${compass(p, target)}${target.cost ? ` · needs ${target.cost} embers` : ""}`, 640, 84);
  }
  drawMinimap(g, S);
  // Controls strip.
  g.fillStyle = "rgba(23,48,66,.72)"; roundRect(g, 16, VIEW.h - 44, 760, 32, 10); g.fill();
  g.fillStyle = "#f3e3bd"; g.font = "600 15px Georgia,serif"; g.textAlign = "left";
  g.fillText(p.sailing
    ? "W A S D sail · SHIFT catch the wind · E dock / step ashore · M atlas map · P pause"
    : "W A S D move · SHIFT sprint · CLICK / SPACE sword · E interact / board skiff · M atlas map · P pause", 28, VIEW.h - 23);
  if (S.toast && S.toastT > 0) {
    g.globalAlpha = Math.min(1, S.toastT);
    g.fillStyle = "rgba(23,48,66,.88)"; roundRect(g, 340, VIEW.h - 108, 600, 46, 12); g.fill();
    g.strokeStyle = "#ffb84d"; g.lineWidth = 2; g.stroke();
    label(g, S.toast, 640, VIEW.h - 79, 19, "#ffe2a8");
    g.globalAlpha = 1;
  }
  if (S.prompt) label(g, S.prompt, 640, VIEW.h - 128, 21, "#ffffff");
  // Compass ribbon.
  g.fillStyle = "rgba(23,48,66,.65)"; roundRect(g, 1086, 14, 178, 34, 10); g.fill();
  label(g, "N ↑   E →   S ↓   W ←", 1175, 37, 16, "#f3e3bd");
}
function compass(p, t) {
  const dx = t.x - p.x, dy = t.y - p.y;
  const ns = dy < -40 ? "N" : dy > 40 ? "S" : "";
  const ew = dx > 40 ? "E" : dx < -40 ? "W" : "";
  return "→ " + (ns + ew || "here");
}

function drawMinimap(g, S) {
  const x0 = VIEW.w - 196, y0 = 58, w = 180, h = 130;
  g.fillStyle = "rgba(243,227,189,.95)"; roundRect(g, x0 - 6, y0 - 6, w + 12, h + 36, 12); g.fill();
  g.strokeStyle = "#8a6a42"; g.lineWidth = 3; g.stroke();
  g.save(); roundRect(g, x0, y0, w, h, 8); g.clip();
  g.drawImage(S.terrain.canvas, x0, y0, w, h);
  g.strokeStyle = "rgba(138,79,48,.9)"; g.lineWidth = 2; g.setLineDash([3, 4]); g.beginPath();
  ROUTE.forEach(([x, y], i) => {
    const mx = x0 + x / WORLD.w * w, my = y0 + y / WORLD.h * h;
    i ? g.lineTo(mx, my) : g.moveTo(mx, my);
  });
  g.stroke(); g.setLineDash([]);
  BEACONS.forEach((b, i) => {
    g.fillStyle = S.lit[i] ? "#ff8a3c" : "#ffffff";
    g.beginPath(); g.arc(x0 + b.x / WORLD.w * w, y0 + b.y / WORLD.h * h, i === S.quest ? 5 : 3.5, 0, 6.29); g.fill();
    g.strokeStyle = "#8a4f30"; g.lineWidth = 1.5; g.stroke();
  });
  const px = x0 + S.player.x / WORLD.w * w, py = y0 + S.player.y / WORLD.h * h;
  g.fillStyle = "#c94f42"; g.beginPath(); g.arc(px, py, 5, 0, 6.29); g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
  g.restore();
  label(g, "ATLAS · M", x0 + w / 2, y0 + h + 20, 14, "#8a4f30");
}

export function drawAtlasMap(g, S) {
  g.fillStyle = "rgba(11,30,44,.72)"; g.fillRect(0, 0, VIEW.w, VIEW.h);
  const x0 = 150, y0 = 56, w = 980, h = 560;
  g.fillStyle = PALETTE.parchment; roundRect(g, x0 - 18, y0 - 18, w + 36, h + 78, 18); g.fill();
  g.strokeStyle = "#8a6a42"; g.lineWidth = 4; g.stroke();
  g.save(); roundRect(g, x0, y0, w, h, 10); g.clip();
  g.drawImage(S.terrain.canvas, x0, y0, w, h);
  g.strokeStyle = "rgba(138,79,48,.95)"; g.lineWidth = 3.5; g.setLineDash([2, 11]); g.lineCap = "round";
  g.beginPath();
  ROUTE.forEach(([x, y], i) => {
    const mx = x0 + x / WORLD.w * w, my = y0 + y / WORLD.h * h;
    i ? g.lineTo(mx, my) : g.moveTo(mx, my);
  });
  g.stroke(); g.setLineDash([]);
  g.restore();
  for (const l of LANDMARKS) {
    const mx = x0 + l.x / WORLD.w * w, my = y0 + l.y / WORLD.h * h;
    g.fillStyle = "#173042"; g.beginPath(); g.arc(mx, my, 4, 0, 6.29); g.fill();
    label(g, l.name, mx, my - 12, 16, "#173042");
  }
  BEACONS.forEach((b, i) => {
    const mx = x0 + b.x / WORLD.w * w, my = y0 + b.y / WORLD.h * h;
    g.fillStyle = S.lit[i] ? "#ff8a3c" : "#ffffff";
    g.beginPath(); g.arc(mx, my, i === S.quest ? 11 : 8, 0, 6.29); g.fill();
    g.strokeStyle = "#8a4f30"; g.lineWidth = 3; g.stroke();
    label(g, (S.lit[i] ? "🔥 " : "◇ ") + b.name, mx, my + 28, 16, "#8a4f30");
  });
  const px = x0 + S.player.x / WORLD.w * w, py = y0 + S.player.y / WORLD.h * h;
  g.fillStyle = "#c94f42"; g.beginPath(); g.arc(px, py, 9, 0, 6.29); g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
  label(g, "YOU · courier", px, py - 18, 16, "#c94f42");
  label(g, "THE EMBER ATLAS — five beacons, one sea-road", 640, y0 + h + 34, 24, "#5d4028");
  label(g, "dotted ink = courier route · press M to close", 640, y0 + h + 56, 16, "#8a6a42");
}

export function drawTitle(g, S) {
  drawWorld(g, S);
  g.fillStyle = "rgba(11,30,44,.42)"; g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.textAlign = "center";
  g.font = "700 92px Georgia,serif"; g.lineWidth = 10; g.strokeStyle = "rgba(16,38,54,.8)";
  g.strokeText("EMBER ATLAS", 640, 218);
  const grad = g.createLinearGradient(0, 140, 0, 230);
  grad.addColorStop(0, "#fff3cf"); grad.addColorStop(1, "#ffb84d");
  g.fillStyle = grad; g.fillText("EMBER ATLAS", 640, 218);
  label(g, "an open-world beacon-courier adventure across a sunlit archipelago", 640, 262, 23, "#fff8e7");
  g.fillStyle = "rgba(243,227,189,.95)"; roundRect(g, 330, 300, 620, 196, 18); g.fill();
  g.strokeStyle = "#8a6a42"; g.lineWidth = 3; g.stroke();
  g.fillStyle = "#173042"; g.font = "600 20px Georgia,serif";
  ["The five beacons have gone dark. You are the courier.",
   "Cross islands on foot, sail the Ember Skiff between them,",
   "gather embers, outwit the ash-wolves, and relight the atlas.",
   "", "WASD move · SHIFT sprint · CLICK sword · E interact · M map"].forEach((line, i) =>
    g.fillText(line, 640, 342 + i * 32));
  const pulse = 1 + Math.sin(S.time * 4) * 0.04;
  g.save(); g.translate(640, 566); g.scale(pulse, pulse);
  g.fillStyle = "#c94f42"; roundRect(g, -190, -34, 380, 68, 16); g.fill();
  g.strokeStyle = "#ffe2a8"; g.lineWidth = 3; g.stroke();
  label(g, "▶  PRESS ENTER TO SAIL", 0, 8, 26, "#ffffff");
  g.restore();
}

export function drawOverlay(g, S, title, lines) {
  g.fillStyle = "rgba(11,30,44,.66)"; g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.fillStyle = "rgba(243,227,189,.97)"; roundRect(g, 290, 170, 700, 380, 20); g.fill();
  g.strokeStyle = "#8a6a42"; g.lineWidth = 4; g.stroke();
  label(g, title, 640, 248, 44, "#8a4f30");
  g.fillStyle = "#173042"; g.font = "600 21px Georgia,serif"; g.textAlign = "center";
  lines.forEach((line, i) => g.fillText(line, 640, 306 + i * 36));
}

export function drawShop(g, S) {
  g.fillStyle = "rgba(11,30,44,.6)"; g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.fillStyle = "rgba(243,227,189,.97)"; roundRect(g, 330, 130, 620, 460, 20); g.fill();
  g.strokeStyle = "#8a6a42"; g.lineWidth = 4; g.stroke();
  label(g, "⚒  HARBOR OUTFITTER  ⚒", 640, 192, 32, "#8a4f30");
  label(g, `you carry ◎ ${S.player.coins} coins`, 640, 228, 19, "#173042");
  UPGRADES.forEach((u, i) => {
    const y = 282 + i * 66, owned = S.upgrades[u.id];
    g.fillStyle = owned ? "rgba(105,169,92,.35)" : "rgba(255,255,255,.55)";
    roundRect(g, 380, y - 28, 520, 54, 12); g.fill();
    g.strokeStyle = "#8a6a42"; g.lineWidth = 2; g.stroke();
    g.textAlign = "left"; g.fillStyle = "#173042"; g.font = "700 21px Georgia,serif";
    g.fillText(`${i + 1}. ${u.name}`, 404, y + 2);
    g.font = "600 16px Georgia,serif"; g.fillStyle = "#5d6a72";
    g.fillText(u.desc, 404, y + 22);
    g.textAlign = "right"; g.font = "700 20px Georgia,serif";
    g.fillStyle = owned ? "#3d7a4a" : "#8a4f30";
    g.fillText(owned ? "OWNED ✓" : `◎ ${u.cost}`, 876, y + 4);
  });
  label(g, "press 1–4 to buy · E or ESC to leave", 640, 566, 17, "#8a6a42");
}
