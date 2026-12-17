import { createFreight } from "./Freight.js";

export const VISITORS = [
  { name: "TCG Yelkovan", label: "Korvet", scale: 1, work: 11, bonus: 380 },
  { name: "TCG Akıntı", label: "Karakol gemisi", scale: .72, work: 7, bonus: 250 },
  { name: "TCG Poyrazeli", label: "Fırkateyn", scale: 1.12, work: 14, bonus: 490 },
  { name: "TCG Ayışığı", label: "Korvet", scale: .9, work: 9, bonus: 340 },
];

function eastBerth(index) {
  const x = 83 + (index - 6) * 23;
  return {
    id: "berth-" + index, index, label: "Rıhtım " + index, unlocked: true,
    shipPos: { x, y: 0, z: 2.3 }, shipRotY: Math.PI/2,
    bollards: [-6.5, 6.5].map(dx => ({x: x+dx, y: 1.9, z: -2.15})),
    craneHomePos: { x, y: 1.65, z: -4.2 },
    excavatorWorkPos: { x: x+4, y: 1.65, z: -4.8 },
    truckStopPos: { x: x-3.2, y: 1.65, z: -8.5 },
    fuelSidePos: { x, z: 9.9 }, shipId: null, quayCargo: 0,
  };
}
export const addEasternBerth = state => state.berths.push(eastBerth(state.berths.length + 1));

export const SHIP_CLASSES = {
  naval: {
    id: "naval", modelKey: "ship_naval", label: "Korvet", radius: 8.5,
    cargoType: "service", cargoMin: 0, cargoMax: 0, cargoLabel: "İkmal",
    requiredSailors: 2, moorWork: 8, patienceMin: 90, patienceMax: 110,
    baseReward: 120, fuelChance: 1, fuelBonus: 380, fuelWork: 11,
  },
  coaster: {
    id: "coaster",
    label: "Koster",
    modelKey: "ship_coaster",
    radius: 5.8,
    cargoType: "crates",
    cargoLabel: "Sandık",
    cargoMin: 3,
    cargoMax: 4,
    requiredSailors: 1,
    moorWork: 5.5,
    patienceMin: 44,
    patienceMax: 54,
    baseReward: 210,
    fuelChance: 0.30,
    fuelBonus: 110,
    fuelWork: 4.5,
  },
  bulk: {
    id: "bulk",
    label: "Dökme Yük",
    modelKey: "ship_bulk",
    radius: 7.4,
    cargoType: "bulk",
    cargoLabel: "Dökme Cevher",
    cargoMin: 4,
    cargoMax: 6,
    requiredSailors: 2,
    moorWork: 9.0,
    patienceMin: 48,
    patienceMax: 60,
    baseReward: 360,
    fuelChance: 0.45,
    fuelBonus: 140,
    fuelWork: 5.5,
  },
  container: {
    id: "container",
    label: "Konteyner",
    modelKey: "ship_container",
    radius: 8.2,
    cargoType: "containers",
    cargoLabel: "Konteyner",
    cargoMin: 5,
    cargoMax: 6,
    requiredSailors: 2,
    moorWork: 9.5,
    patienceMin: 40,
    patienceMax: 50,
    baseReward: 480,
    fuelChance: 0.45,
    fuelBonus: 160,
    fuelWork: 6.0,
  },
  tanker: {
    id: "tanker",
    label: "İkmal Gemisi",
    modelKey: "ship_tanker",
    radius: 7.6,
    cargoType: "drums",
    cargoLabel: "Varil / Sıvı",
    cargoMin: 3,
    cargoMax: 4,
    requiredSailors: 2,
    moorWork: 8.5,
    patienceMin: 45,
    patienceMax: 55,
    baseReward: 390,
    fuelChance: 0.90,
    fuelBonus: 190,
    fuelWork: 6.5,
  },
};

export const SHIP_NAMES = [
  "MV Yakamoz",
  "MV Poyraz",
  "MS Meltem",
  "MT Lodos",
  "MV Martı",
  "MV İmbat",
  "MV Albatros",
  "MS Karayel",
  "MV Pruva Yıldızı",
  "MT Ege Güneşi",
  "MV Barbaros",
  "MS Kaptan Reis",
];

export const UPGRADE_CATALOG = [
  { id: "crewChief", name: "Denizci şefi", desc: "Boştaki denizcileri yanaşan gemilerin halatlarına gönderir.", cost: 340, maxLevel: 1 },
  { id: "truckChief", name: "Kamyon şefi", desc: "Kamyonları ithalat ve ihracat işlerine atar.", cost: 440, maxLevel: 1 },
  { id: "craneChief", name: "Vinç şefi", desc: "Vinçleri yük bekleyen rıhtımlara gönderir.", cost: 480, maxLevel: 1 },
  {
    id: "depot", name: "İhracat antreposu", cost: 480, maxLevel: 1,
    desc: "Depo 12 birime çıkar. Tırlar sıklaşır, iki ihracat gemisi aynı anda çalışabilir.",
  },
  {
    id: "fuelStation",
    name: "Yakıt İkmal İskelesi",
    desc: "Barjı ve 5. rıhtımda korvet ikmalini açar. Özel ziyaretler 370–610 ₺ kazandırır.",
    cost: 350,
    maxLevel: 1,
  },
  {
    id: "fuelPumps",
    name: "Çift pompa",
    desc: "İkmal iskelesi gerektirir. Her seviye yakıt aktarım hızına %50 ekler.",
    cost: 290,
    maxLevel: 2,
    requires: "fuelStation",
  },
  {
    id: "extraSailor",
    name: "Ek Denizci Al",
    desc: "Halat bağlama ekibine +1 denizci katılır (maks. 5 denizci).",
    cost: 280,
    maxLevel: 2, // 3 -> 4 -> 5
  },
  {
    id: "secondTug",
    name: "Römorkör al",
    desc: "Filoya bir römorkör katılır. En fazla dört römorkör çalışır.",
    cost: 620,
    maxLevel: 3,
  },
  {
    id: "secondCrane",
    name: "Liman vinci",
    desc: "Yükleme ve boşaltma için bir vinç ekler.",
    cost: 540,
    maxLevel: 3,
  },
  {
    id: "secondTruck",
    name: "Nakliye kamyonu",
    desc: "Antrepo ve rıhtım arasına bir kamyon ekler.",
    cost: 320,
    maxLevel: 3,
  },
  {
    id: "hydraulics",
    name: "Hızlı Hidrolik & Halat",
    desc: "Tüm vinç, kepçe, kamyon ve halatçıların çalışma hızını %35 artırır.",
    cost: 420,
    maxLevel: 2,
  },
  {
    id: "berth4",
    name: "4. Rıhtım (Doğu Uzantısı)",
    desc: "Doğu rıhtımını açarak aynı anda 4 gemi ağırlama kapasitesi sağlar.",
    cost: 780,
    maxLevel: 1,
  },
  {
    id: "berth5",
    name: "5. Rıhtım (Parmak İskele)",
    desc: "5. rıhtımı korvet çağrıları arasında ticari gemilere açar.",
    cost: 1050,
    maxLevel: 1,
  },
  {
    id: "east", name: "Doğu terminali", cost: 1250, maxLevel: 5,
    requires: "berth5",
    desc: "4. ve 5. rıhtımı aç. Her aşamada yeni bir rıhtım, yol ve yük sahası kazan.",
  },
];

export const WAREHOUSE_BAY = { x: 8.0, y: 1.65, z: -11.5 };
export const FUEL_HOME = { x: 80, y: 0, z: 56 };
export const TUG_STANDBY = [
  { x: -23, z: 47 },
  { x: 58, z: 55 },
  { x: 110, z: 56 },
  { x: 95, z: 56 },
];

export function createInitialGameState() {
  return {
    mode: "title", // "title" | "playing" | "paused"
    elapsed: 0,
    freight: createFreight(),
    navalSeq: 0,
    nextNavalAt: Infinity,
    refuels: 0,
    shiftTime: 0,
    day: 1,
    speedMultiplier: 1,
    cash: 250,
    totalEarned: 250,
    reputation: 4, // 0..5 stars/pips
    servedCount: 0,
    missedCount: 0,
    nextId: 1,
    spawnTimer: 1.2, // first radio call arrives almost immediately
    shipSeq: 0,

    // Interactive selection state
    selection: null, // { kind: "tug"|"sailor"|"crane"|"excavator"|"truck"|"fuelBarge"|"ship"|"berth", id: string }
    pendingTow: null, // { tugId: string, shipId: string }
    hoveredTarget: null,
    statusBanner: "",
    statusBannerTimer: 0,

    upgrades: {
      crewChief: 0, truckChief: 0, craneChief: 0,
      depot: 0,
      east: 0,
      fuelStation: 0,
      fuelPumps: 0,
      extraSailor: 0,
      secondTug: 0,
      secondCrane: 0,
      secondTruck: 0,
      hydraulics: 0,
      berth4: 0,
      berth5: 0,
    },

    berths: [
      {
        id: "berth-1",
        index: 1,
        label: "Rıhtım 1",
        unlocked: true,
        shipPos: { x: -22.0, y: 0, z: 2.3 },
        shipRotY: Math.PI / 2,
        tugApproachPos: { x: -22.0, z: 10.5 },
        bollards: [
          { x: -28.5, y: 1.9, z: -2.15 },
          { x: -15.5, y: 1.9, z: -2.15 },
        ],
        craneHomePos: { x: -22.0, y: 1.65, z: -4.2 },
        excavatorWorkPos: { x: -18.2, y: 1.65, z: -4.8 },
        truckStopPos: { x: -25.2, y: 1.65, z: -7.8 },
        fuelSidePos: { x: -22.0, z: 9.9 },
        shipId: null,
        quayCargo: 0,
      },
      {
        id: "berth-2",
        index: 2,
        label: "Rıhtım 2",
        unlocked: true,
        shipPos: { x: 0.0, y: 0, z: 2.3 },
        shipRotY: Math.PI / 2,
        tugApproachPos: { x: 0.0, z: 10.5 },
        bollards: [
          { x: -6.5, y: 1.9, z: -2.15 },
          { x: 6.5, y: 1.9, z: -2.15 },
        ],
        craneHomePos: { x: 0.0, y: 1.65, z: -4.2 },
        excavatorWorkPos: { x: 3.8, y: 1.65, z: -4.8 },
        truckStopPos: { x: -3.2, y: 1.65, z: -7.8 },
        fuelSidePos: { x: 0.0, z: 9.9 },
        shipId: null,
        quayCargo: 0,
      },
      {
        id: "berth-3",
        index: 3,
        label: "Rıhtım 3",
        unlocked: true,
        shipPos: { x: 22.0, y: 0, z: 2.3 },
        shipRotY: Math.PI / 2,
        tugApproachPos: { x: 22.0, z: 10.5 },
        bollards: [
          { x: 15.5, y: 1.9, z: -2.15 },
          { x: 28.5, y: 1.9, z: -2.15 },
        ],
        craneHomePos: { x: 22.0, y: 1.65, z: -4.2 },
        excavatorWorkPos: { x: 25.8, y: 1.65, z: -4.8 },
        truckStopPos: { x: 18.8, y: 1.65, z: -7.8 },
        fuelSidePos: { x: 22.0, z: 9.9 },
        shipId: null,
        quayCargo: 0,
      },
      {
        id: "berth-4",
        index: 4,
        label: "Rıhtım 4",
        unlocked: false,
        shipPos: { x: 42.0, y: 0, z: 2.3 },
        shipRotY: Math.PI / 2,
        tugApproachPos: { x: 42.0, z: 10.5 },
        bollards: [
          { x: 35.5, y: 1.9, z: -2.15 },
          { x: 48.5, y: 1.9, z: -2.15 },
        ],
        craneHomePos: { x: 41.0, y: 1.65, z: -4.2 },
        excavatorWorkPos: { x: 44.5, y: 1.65, z: -4.8 },
        truckStopPos: { x: 38.0, y: 1.65, z: -7.8 },
        fuelSidePos: { x: 42.0, z: 9.9 },
        shipId: null,
        quayCargo: 0,
      },
      {
        id: "berth-5",
        index: 5,
        label: "Rıhtım 5",
        unlocked: false,
        shipPos: { x: 56.8, y: 0, z: 13.5 },
        shipRotY: 0, // Bow pointing south +Z along east finger pier
        tugApproachPos: { x: 48.0, z: 13.5 },
        bollards: [
          { x: 61.3, y: 1.9, z: 7.0 },
          { x: 61.3, y: 1.9, z: 19.0 },
        ],
        craneHomePos: { x: 63.8, y: 1.65, z: 13.5 },
        excavatorWorkPos: { x: 64.0, y: 1.65, z: 16.8 },
        truckStopPos: { x: 64.0, y: 1.65, z: 7.5 },
        fuelSidePos: { x: 48, z: 13.5 },
        shipId: null,
        quayCargo: 0,
      },
    ],

    ships: [],

    tugboats: [
      {
        id: "tug-1",
        label: "Römorkör 1",
        x: TUG_STANDBY[0].x,
        z: TUG_STANDBY[0].z,
        rotY: Math.PI * 0.15,
        speed: 0,
        state: "idle", // "idle" | "to_ship" | "towing" | "returning"
        targetShipId: null,
        targetBerthId: null,
        standbyPos: { ...TUG_STANDBY[0] },
      },
    ],

    sailors: [
      { id: "sailor-1", label: "Denizci 1", homeX: -24.5, homeZ: -10.5, x: -24.5, y: 1.65, z: -10.5, rotY: 0, state: "idle", targetBerthId: null, targetShipId: null, bollardIdx: 0 },
      { id: "sailor-2", label: "Denizci 2", homeX: -22.5, homeZ: -10.5, x: -22.5, y: 1.65, z: -10.5, rotY: 0, state: "idle", targetBerthId: null, targetShipId: null, bollardIdx: 1 },
      { id: "sailor-3", label: "Denizci 3", homeX: -20.5, homeZ: -10.5, x: -20.5, y: 1.65, z: -10.5, rotY: 0, state: "idle", targetBerthId: null, targetShipId: null, bollardIdx: 0 },
    ],

    cranes: [
      {
        id: "crane-1",
        label: "Vinç 1",
        x: -2.0,
        y: 1.65,
        z: -4.2,
        rotY: 0,
        turretRotY: 0,
        boomPitch: 0,
        state: "idle", // "idle" | "moving" | "working"
        assignedBerthId: null,
        workCycle: 0,
      },
    ],

    excavators: [
      {
        id: "excavator-1",
        label: "Kepçe 1",
        x: 13.0,
        y: 1.65,
        z: -5.2,
        rotY: 0,
        armPitch: 0,
        state: "idle",
        assignedBerthId: null,
        workCycle: 0,
      },
    ],

    trucks: [
      {
        id: "truck-1",
        label: "Kamyon 1",
        x: 4.0,
        y: 1.65,
        z: -9.5,
        rotY: Math.PI / 2,
        state: "idle", // "idle" | "to_berth" | "loading" | "to_warehouse" | "unloading"
        assignedBerthId: null,
        carrying: 0,
        phaseTimer: 0,
      },
    ],

    fuelBarge: {
      id: "fuel-1",
      label: "Yakıt Barjı",
      unlocked: false,
      x: FUEL_HOME.x,
      z: FUEL_HOME.z,
      rotY: -Math.PI * 0.5,
      state: "idle", // "idle" | "to_ship" | "fueling" | "returning"
      targetShipId: null,
      targetBerthId: null,
    },

    floatingPopups: [],
  };
}
