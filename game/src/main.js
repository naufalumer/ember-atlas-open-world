// Ember Atlas: game state, input, simulation, quest chain, staged screenshots.
import { BEACONS, LANDMARKS, UPGRADES, VIEW, WORLD } from "./config.js";
import { buildTerrainCanvas, heightAt, isLand, scatterEmbers, scatterProps, seededRandom } from "./world.js";
import { drawAtlasMap, drawHud, drawOverlay, drawShop, drawTitle, drawWorld } from "./render.js";
import { initAudio, sfx, updateMusic } from "./audio.js";

const canvas = document.getElementById("game");
const g = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

const S = {
  mode: "title", time: 0, dayT: 0.32, quest: 0, lit: [false, false, false, false, false],
  camera: { x: 0, y: 0 }, terrain: buildTerrainCanvas(),
  props: scatterProps(7), embers: scatterEmbers(21),
  particles: [], floaters: [], wolves: [], npcs: [],
  toast: "", toastT: 0, prompt: "", trauma: 0, hitStop: 0, won: false, kills: 0,
  upgrades: {}, startedAt: 0,
  player: {
    x: 760, y: 1460, vx: 0, vy: 0, facing: 1, aim: 0, speedNow: 0,
    hearts: 5, maxHearts: 5, embers: 2, coins: 25, sailing: false,
    swingT: 0, swingCd: 0, hurtT: 0, squash: 0, channel: 0,
  },
  boat: { x: 700, y: 1620, vx: 0, vy: 0, angle: -0.5, speedNow: 0 },
};
const keys = new Set();
let mouse = { x: 640, y: 360, down: false };

function toast(text, secs = 3.4) { S.toast = text; S.toastT = secs; }
function burst(x, y, color, n = 18, power = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = power * (0.3 + Math.random() * 0.9);
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 0.7 + Math.random() * 0.6, r: 2.5 + Math.random() * 3.5, color });
  }
}
function floater(x, y, text, color) { S.floaters.push({ x, y, text, color, life: 1.5 }); }

function spawnWorld() {
  const rnd = seededRandom(99);
  S.wolves = [];
  const dens = [[1500, 980], [2050, 950], [2600, 1900], [2900, 820], [1100, 520], [950, 1350]];
  for (const [cx, cy] of dens) for (let i = 0; i < 3; i++) {
    const x = cx + (rnd() - 0.5) * 320, y = cy + (rnd() - 0.5) * 260;
    if (isLand(x, y)) S.wolves.push({ x, y, homeX: x, homeY: y, hp: 3, maxHp: 3, vx: 0, vy: 0, facing: 1, phase: rnd() * 6, flash: 0, biteCd: 0 });
  }
  S.npcs = [
    { x: 800, y: 1390, color: "#7a4f8f", hat: "#e8b34b", talk: true, name: "Mara the cartographer" },
    { x: 700, y: 1520, color: "#3d7a6e", hat: "#c94f42", talk: false, name: "Old Fen" },
    { x: 1920, y: 1200, color: "#b5533c", hat: "#f3e3bd", talk: true, name: "Bram the miller" },
    { x: 1240, y: 460, color: "#27506e", hat: "#ffd166", talk: false, name: "Sef of Palmwatch" },
  ];
}
spawnWorld();

function saveGame() {
  try {
    localStorage.setItem("ember-atlas-save", JSON.stringify({
      quest: S.quest, lit: S.lit, coins: S.player.coins, embers: S.player.embers,
      upgrades: S.upgrades, kills: S.kills,
    }));
  } catch { /* private mode: play on without a save */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem("ember-atlas-save");
    if (!raw) return;
    const d = JSON.parse(raw);
    S.quest = d.quest || 0; S.lit = d.lit || S.lit;
    S.player.coins = d.coins ?? 25; S.player.embers = d.embers ?? 2;
    S.upgrades = d.upgrades || {}; S.kills = d.kills || 0;
  } catch { /* corrupted save: start fresh */ }
}
if (!shot) loadGame();

function startGame() {
  initAudio();
  S.mode = "play"; S.startedAt = S.time;
  toast("Follow the dotted ink route — relight the Harbor Beacon (E)", 4.5);
}

// ---- simulation ------------------------------------------------------------
function update(dt) {
  S.time += dt;
  if (S.toastT > 0) S.toastT -= dt;
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt; }
  S.particles = S.particles.filter((p) => p.life > 0);
  for (const f of S.floaters) { f.y -= 42 * dt; f.life -= dt; }
  S.floaters = S.floaters.filter((f) => f.life > 0);
  if (S.mode !== "play") { updateCamera(dt); return; }
  if (S.hitStop > 0) { S.hitStop -= dt; dt *= 0.12; }
  S.dayT = (S.dayT + dt / 240) % 1;
  updateMusic(dt, S.player.sailing);
  const p = S.player;
  p.swingT = Math.max(0, p.swingT - dt); p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtT = Math.max(0, p.hurtT - dt); p.squash = Math.max(0, p.squash - dt * 6);
  const ix = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  const iy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  const sprint = keys.has("shift");
  if (p.sailing) updateSailing(dt, ix, iy, sprint);
  else updateOnFoot(dt, ix, iy, sprint);
  updateWolves(dt);
  updatePickups();
  updatePrompt();
  updateCamera(dt);
}

function updateOnFoot(dt, ix, iy, sprint) {
  const p = S.player;
  const inWater = !isLand(p.x, p.y);
  const base = (S.upgrades.boots ? 300 : 255) * (inWater ? 0.45 : 1);
  const speed = base * (sprint ? 1.45 : 1);
  const len = Math.hypot(ix, iy) || 1;
  const accel = 9;
  p.vx += ((ix / len) * speed * (ix || iy ? 1 : 0) - p.vx) * Math.min(1, accel * dt);
  p.vy += ((iy / len) * speed * (ix || iy ? 1 : 0) - p.vy) * Math.min(1, accel * dt);
  const nx = clamp(p.x + p.vx * dt, 30, WORLD.w - 30);
  const ny = clamp(p.y + p.vy * dt, 30, WORLD.h - 30);
  // Deep water is for the skiff: wading stops at the shelf edge.
  if (heightAt(nx, p.y) > -0.34) p.x = nx;
  if (heightAt(p.x, ny) > -0.34) p.y = ny;
  p.speedNow = Math.hypot(p.vx, p.vy);
  if (ix) p.facing = ix;
  p.aim = Math.atan2(mouse.y + S.camera.y - p.y, mouse.x + S.camera.x - p.x);
  if ((mouse.down || keys.has(" ")) && p.swingCd <= 0) swingSword();
}

function updateSailing(dt, ix, iy, sprint) {
  const b = S.boat, p = S.player;
  const top = (S.upgrades.sail ? 430 : 345) * (sprint ? 1.35 : 1);
  const len = Math.hypot(ix, iy) || 1;
  if (ix || iy) {
    b.vx += (ix / len) * 300 * dt; b.vy += (iy / len) * 300 * dt;
    b.angle = Math.atan2(iy, ix);
  }
  const drag = Math.exp(-0.85 * dt);
  b.vx *= drag; b.vy *= drag;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > top) { b.vx *= top / sp; b.vy *= top / sp; }
  const nx = clamp(b.x + b.vx * dt, 40, WORLD.w - 40);
  const ny = clamp(b.y + b.vy * dt, 40, WORLD.h - 40);
  if (!isLand(nx, b.y)) b.x = nx; else b.vx *= -0.25;
  if (!isLand(b.x, ny)) b.y = ny; else b.vy *= -0.25;
  b.speedNow = Math.hypot(b.vx, b.vy);
  p.x = b.x; p.y = b.y; p.speedNow = b.speedNow;
  if (b.speedNow > 60 && Math.random() < 0.5)
    S.particles.push({ x: b.x - b.vx * 0.16, y: b.y + 14, vx: -b.vx * 0.2, vy: 18, life: 0.7, r: 3.5, color: "rgba(255,255,255,.85)" });
}

function swingSword() {
  const p = S.player;
  p.swingT = 0.22; p.swingCd = 0.34; sfx.swing();
  const dmg = S.upgrades.blade ? 2 : 1;
  for (const w of S.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.aim); if (diff > Math.PI) diff = 6.283 - diff;
    if (d < 92 && diff < 1.25) {
      w.hp -= dmg; w.flash = 0.14;
      w.vx += Math.cos(ang) * 330; w.vy += Math.sin(ang) * 330;
      burst(w.x, w.y - 18, "#ffd166", 10, 110); sfx.hit();
      S.hitStop = Math.max(S.hitStop, 0.045); S.trauma = Math.min(1, S.trauma + 0.22);
      if (w.hp <= 0 && !w.dead) {
        w.dead = true; S.kills++;
        p.coins += 12; p.embers += 1;
        burst(w.x, w.y - 16, "#ff9a4d", 26, 170);
        floater(w.x, w.y - 60, "+12 coins · +1 ember", "#ffe2a8");
        toast("Ash-wolf scattered into embers");
      }
    }
  }
  S.wolves = S.wolves.filter((w) => !w.dead);
}

function updateWolves(dt) {
  const p = S.player;
  for (const w of S.wolves) {
    w.flash = Math.max(0, w.flash - dt); w.biteCd = Math.max(0, w.biteCd - dt);
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    let tx = w.homeX + Math.sin(S.time * 0.4 + w.phase) * 90;
    let ty = w.homeY + Math.cos(S.time * 0.33 + w.phase) * 70;
    let speed = 62;
    if (!p.sailing && d < 330) { tx = p.x; ty = p.y; speed = 168; }
    const a = Math.atan2(ty - w.y, tx - w.x);
    w.vx += (Math.cos(a) * speed - w.vx) * Math.min(1, 3.2 * dt);
    w.vy += (Math.sin(a) * speed - w.vy) * Math.min(1, 3.2 * dt);
    const nx = w.x + w.vx * dt, ny = w.y + w.vy * dt;
    if (isLand(nx, w.y)) w.x = nx;
    if (isLand(w.x, ny)) w.y = ny;
    if (Math.abs(w.vx) > 8) w.facing = Math.sign(w.vx);
    if (!p.sailing && d < 44 && w.biteCd <= 0 && p.hurtT <= 0) {
      w.biteCd = 1.1; p.hearts -= 1; p.hurtT = 0.55; p.squash = 1;
      S.trauma = Math.min(1, S.trauma + 0.55); sfx.hurt();
      burst(p.x, p.y - 26, "#ff5d6c", 14, 130);
      if (p.hearts <= 0) {
        p.hearts = p.maxHearts; p.x = 760; p.y = 1460; p.coins = Math.max(0, p.coins - 15);
        toast("The lantern-keepers carry you back to Lantern Harbor (−15 coins)", 4.5);
      } else toast(`Ash-wolf bite! ${p.hearts} hearts left`);
    }
  }
}

function updatePickups() {
  const p = S.player;
  for (const e of S.embers) {
    if (e.taken) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) < 46) {
      e.taken = true; p.embers += 1; sfx.pickup();
      burst(e.x, e.y - 10, "#ffb84d", 12, 90);
      floater(e.x, e.y - 44, "+1 ember", "#ffd98a");
    }
  }
}

function nearestInteract() {
  const p = S.player;
  const target = BEACONS[S.quest];
  if (!p.sailing && target && Math.hypot(target.x - p.x, target.y - p.y) < 105)
    return { kind: "beacon", text: p.embers >= target.cost
      ? `E — relight the ${target.name}${target.cost ? ` (${target.cost} embers)` : ""}`
      : `${target.name} needs ${target.cost} embers — gather glowing embers first` };
  const boatD = Math.hypot(S.boat.x - p.x, S.boat.y - p.y);
  if (p.sailing) {
    let landNear = false;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      if (isLand(p.x + Math.cos(a) * 86, p.y + Math.sin(a) * 86)) landNear = true;
    }
    return landNear ? { kind: "dock", text: "E — dock and step ashore" } : null;
  }
  if (boatD < 120) return { kind: "board", text: "E — board the Ember Skiff and sail" };
  const harbor = LANDMARKS[0];
  if (Math.hypot(harbor.x - p.x, harbor.y - p.y) < 150)
    return { kind: "shop", text: "E — Harbor Outfitter (upgrades)" };
  for (const n of S.npcs)
    if (Math.hypot(n.x - p.x, n.y - p.y) < 80) return { kind: "talk", npc: n, text: `E — talk to ${n.name}` };
  return null;
}
function updatePrompt() {
  const near = nearestInteract();
  S.prompt = near ? near.text : "";
  S.near = near;
}

function interact() {
  const near = S.near || nearestInteract();
  if (!near) return;
  const p = S.player;
  if (near.kind === "board") {
    p.sailing = true; p.x = S.boat.x; p.y = S.boat.y; sfx.sail();
    toast("Aboard the Ember Skiff — WASD to sail, SHIFT to catch the wind");
  } else if (near.kind === "dock") {
    // Step ashore at the nearest land point around the hull.
    let best = null;
    for (let r = 50; r <= 170 && !best; r += 20)
      for (let i = 0; i < 16; i++) {
        const a = i * 0.393, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (isLand(x, y)) { best = { x, y }; break; }
      }
    if (best) { p.x = best.x; p.y = best.y; }
    p.sailing = false; S.boat.vx = 0; S.boat.vy = 0; sfx.sail();
    toast("Ashore. The skiff waits where you left it.");
  } else if (near.kind === "beacon") {
    const b = BEACONS[S.quest];
    if (p.embers < b.cost) { toast(`You need ${b.cost} embers — you carry ${p.embers}`); return; }
    p.embers -= b.cost; S.lit[S.quest] = true; S.quest++;
    p.coins += b.reward; sfx.beacon();
    burst(b.x, b.y - 120, "#ffb84d", 70, 260);
    burst(b.x, b.y - 80, "#ffe29a", 40, 180);
    S.trauma = Math.min(1, S.trauma + 0.3);
    floater(b.x, b.y - 190, `${b.name} relit! +${b.reward} coins`, "#ffe2a8");
    toast(b.lore, 5);
    saveGame();
    if (S.quest >= BEACONS.length) { S.won = true; S.mode = "win"; sfx.win(); }
  } else if (near.kind === "shop") {
    S.mode = "shop";
  } else if (near.kind === "talk") {
    const lines = {
      "Mara the cartographer": "Mara: “The dotted ink is the old courier route. M opens your atlas.”",
      "Old Fen": "Old Fen: “Wolves hate a swung sword. Click, courier, click.”",
      "Bram the miller": "Bram: “Windmill sails turn fastest before a storm. Mind the meadow wolves.”",
      "Sef of Palmwatch": "Sef: “Embers glow on every island. Gather before the high beacons.”",
    };
    toast(lines[near.npc.name] || "Safe travels, courier.", 4.5);
  }
}

function buyUpgrade(i) {
  const u = UPGRADES[i];
  if (!u || S.upgrades[u.id]) return;
  if (S.player.coins < u.cost) { toast(`Not enough coins for ${u.name}`); return; }
  S.player.coins -= u.cost; S.upgrades[u.id] = true; sfx.buy();
  if (u.id === "heart") { S.player.maxHearts += 2; S.player.hearts = S.player.maxHearts; }
  toast(`${u.name} fitted! ${u.desc}`);
  saveGame();
}

function updateCamera(dt) {
  const p = S.player;
  const lead = p.sailing ? 0.55 : 0.22;
  const tx = clamp(p.x + p.vx * lead - VIEW.w / 2, 0, WORLD.w - VIEW.w);
  const ty = clamp(p.y + p.vy * lead - VIEW.h / 2, 0, WORLD.h - VIEW.h);
  const k = Math.min(1, 4.2 * dt);
  S.camera.x += (tx - S.camera.x) * k;
  S.camera.y += (ty - S.camera.y) * k;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- input -----------------------------------------------------------------
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k === " " ? " " : k);
  if (k === "shift") keys.add("shift");
  initAudio();
  if (S.mode === "title" && (k === "enter" || k === " ")) startGame();
  else if (S.mode === "play") {
    if (k === "e") interact();
    if (k === "m") S.mode = "map";
    if (k === "p" || k === "escape") S.mode = "pause";
  } else if (S.mode === "map" && (k === "m" || k === "escape")) S.mode = "play";
  else if (S.mode === "pause" && (k === "p" || k === "escape" || k === "enter")) S.mode = "play";
  else if (S.mode === "shop") {
    if (["1", "2", "3", "4"].includes(k)) buyUpgrade(Number(k) - 1);
    if (k === "e" || k === "escape") S.mode = "play";
  } else if (S.mode === "win" && k === "enter") S.mode = "play";
});
addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k); if (k === "shift") keys.delete("shift");
});
canvas.addEventListener("pointermove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * VIEW.w;
  mouse.y = (e.clientY - r.top) / r.height * VIEW.h;
});
canvas.addEventListener("pointerdown", () => {
  initAudio(); mouse.down = true;
  if (S.mode === "title") startGame();
});
addEventListener("pointerup", () => { mouse.down = false; });

// ---- staged screenshots (deterministic scenes for the dossier) -------------
function stageShot(name) {
  S.mode = "play"; S.time = 12.5; S.dayT = 0.3;
  const p = S.player;
  if (name === "cover") {
    // Harbor overlook: courier, skiff, route, quest, lighthouse + beacon in frame.
    p.x = 985; p.y = 1365; p.embers = 6; p.coins = 85; p.facing = 1;
    S.boat.x = 800; S.boat.y = 1660; S.quest = 0;
    S.wolves = S.wolves.slice(0, 2);
    S.wolves.forEach((w, i) => { w.x = 1040 + i * 90; w.y = 1420 + i * 60; });
    toast("Follow the dotted ink route — relight the Harbor Beacon (E)", 99);
  } else if (name === "map") {
    p.x = 2120; p.y = 1520; S.quest = 2; S.lit = [true, true, false, false, false];
    p.embers = 7; p.coins = 130; S.mode = "map";
  } else if (name === "boat") {
    // Sailing the strait toward Cinder Peak at golden hour.
    p.sailing = true; S.boat.x = 2320; S.boat.y = 1620; S.boat.vx = 210; S.boat.vy = 40;
    p.x = S.boat.x; p.y = S.boat.y; S.quest = 3;
    S.lit = [true, true, true, false, false]; p.embers = 9; p.coins = 210; S.dayT = 0.62;
    toast("The Ruins of Vey ahead — dock, then relight the drowned beacon", 99);
  } else if (name === "beacon") {
    p.x = 1540; p.y = 830; p.embers = 5; p.coins = 175; S.quest = 2;
    S.lit = [true, true, false, false, false];
    burst(1500, 640, "#ffb84d", 46, 220); burst(1500, 690, "#ffe29a", 30, 150);
    floater(1500, 560, "Meadow Beacon relit! +45 coins", "#ffe2a8");
    S.wolves.forEach((w, i) => { w.x = 1150 + i * 130; w.y = 1010 + (i % 3) * 70; });
    toast("Wind bends the wheat toward Cinder Peak. Something howls.", 99);
  } else if (name === "title") {
    S.mode = "title"; p.x = 860; p.y = 1330;
  }
  S.camera.x = clamp(p.x - VIEW.w / 2, 0, WORLD.w - VIEW.w);
  S.camera.y = clamp(p.y - VIEW.h / 2, 0, WORLD.h - VIEW.h);
  updatePrompt();
}
if (shot) stageShot(shot);

// ---- frame loop --------------------------------------------------------------
let last = performance.now(), frames = 0, fpsT = 0;
S.fps = 60; S.drawCalls = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  frames++; fpsT += dt;
  if (fpsT >= 0.5) { S.fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  if (!shot) update(dt);
  else { S.time += dt * 0.25; updateCamera(1); }
  g.save();
  if (S.trauma > 0.01) {
    const sh = S.trauma * S.trauma * 16;
    g.translate(Math.sin(S.time * 61) * sh, Math.cos(S.time * 53) * sh);
    S.trauma = Math.max(0, S.trauma - dt * 1.7);
  }
  if (S.mode === "title") drawTitle(g, S);
  else {
    drawWorld(g, S);
    drawHud(g, S);
    if (S.mode === "map") drawAtlasMap(g, S);
    if (S.mode === "shop") drawShop(g, S);
    if (S.mode === "pause") drawOverlay(g, S, "Paused", [
      "The atlas waits, courier.", "",
      `Beacons relit: ${S.lit.filter(Boolean).length} of 5 · wolves scattered: ${S.kills}`,
      "", "P or ENTER — resume · M — atlas map",
    ]);
    if (S.mode === "win") drawOverlay(g, S, "✦ THE ATLAS BURNS BRIGHT ✦", [
      "All five beacons relit. The sea-road is open,",
      "and every harbor lantern answers yours.", "",
      `Coins ${S.player.coins} · embers ${S.player.embers} · wolves scattered ${S.kills}`,
      "", "ENTER — keep free-roaming the archipelago",
    ]);
  }
  g.restore();
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks (headless playtest drives the real game through these + keys).
window.__emberAtlas = { S, startGame, interact, buyUpgrade, stageShot };
