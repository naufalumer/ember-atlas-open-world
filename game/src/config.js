// Ember Atlas: world constants, landmarks, and the beacon quest chain.
export const WORLD = { w: 3600, h: 2600 };
export const VIEW = { w: 1280, h: 720 };

export const ISLANDS = [
  { x: 780, y: 1500, rx: 620, ry: 470, peak: 1.0, name: "Lantern Harbor Isle" },
  { x: 1750, y: 1050, rx: 700, ry: 520, peak: 1.15, name: "Windmill Meadows" },
  { x: 2850, y: 720, rx: 620, ry: 460, peak: 1.5, name: "Cinder Peak" },
  { x: 2700, y: 1850, rx: 660, ry: 480, peak: 1.05, name: "Ruins of Vey" },
  { x: 1250, y: 420, rx: 520, ry: 360, peak: 0.9, name: "Palmwatch Cay" },
  { x: 2050, y: 2250, rx: 430, ry: 300, peak: 0.8, name: "Crystal Hollow" },
];

export const LANDMARKS = [
  { id: "harbor", name: "Lantern Harbor", x: 760, y: 1420, kind: "harbor" },
  { id: "lighthouse", name: "First Light Tower", x: 430, y: 1180, kind: "lighthouse" },
  { id: "windmill", name: "Gale Windmill", x: 1680, y: 880, kind: "windmill" },
  { id: "village", name: "Meadow Village", x: 1900, y: 1180, kind: "village" },
  { id: "volcano", name: "Cinder Peak", x: 2880, y: 640, kind: "volcano" },
  { id: "ruins", name: "Ruins of Vey", x: 2680, y: 1780, kind: "ruins" },
  { id: "crystal", name: "Crystal Hollow", x: 2050, y: 2220, kind: "crystal" },
  { id: "palmwatch", name: "Palmwatch Camp", x: 1250, y: 430, kind: "camp" },
];

export const BEACONS = [
  { id: "b1", name: "Harbor Beacon", x: 980, y: 1240, cost: 0, reward: 30,
    task: "Relight the Harbor Beacon above Lantern Harbor",
    lore: "The harbor chain wakes. Gulls scatter toward the meadows." },
  { id: "b2", name: "Meadow Beacon", x: 1500, y: 760, cost: 3, reward: 45,
    task: "Cross the strait and relight the Meadow Beacon by the windmill",
    lore: "Wind bends the wheat toward Cinder Peak. Something howls." },
  { id: "b3", name: "Palmwatch Beacon", x: 1180, y: 330, cost: 4, reward: 55,
    task: "Sail north-west to Palmwatch Cay and relight its beacon",
    lore: "A campfire note reads: the ruins remember every courier." },
  { id: "b4", name: "Ruins Beacon", x: 2820, y: 1960, cost: 6, reward: 80,
    task: "Enter the Ruins of Vey and relight the drowned beacon",
    lore: "Stone kings turn their faces to the last, highest fire." },
  { id: "b5", name: "Cinder Beacon", x: 3020, y: 520, cost: 8, reward: 140,
    task: "Climb Cinder Peak and relight the Cinder Beacon",
    lore: "Every light in the atlas answers. The sea-road is open." },
];

// Walkable/sailable suggested route drawn as dotted ink on the map and in world.
export const ROUTE = [
  [760, 1420], [980, 1240], [1150, 1150], [1330, 980], [1500, 760],
  [1360, 560], [1180, 330], [1500, 700], [1900, 1180], [2280, 1500],
  [2680, 1780], [2820, 1960], [2900, 1400], [2950, 900], [3020, 520],
];

export const UPGRADES = [
  { id: "boots", name: "Swift Boots", cost: 40, desc: "+18% foot speed" },
  { id: "sail", name: "Gale Sail", cost: 60, desc: "+25% sailing speed" },
  { id: "blade", name: "Ember Blade", cost: 70, desc: "sword hits twice as hard" },
  { id: "heart", name: "Lantern Heart", cost: 55, desc: "+2 max hearts, full heal" },
];

export const PALETTE = {
  ink: "#173042", parchment: "#f3e3bd", gold: "#ffb84d", ember: "#ff7a3c",
  sea: "#2e7fa3", deep: "#175a7d", sand: "#ecd29a", grass: "#69a95c",
  forest: "#3d7a4a", rock: "#8a7f72",
};
