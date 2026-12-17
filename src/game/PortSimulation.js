import { LOT, advanceFreight, haulExports, freeStock } from "./Freight.js";
import {
  VISITORS, addEasternBerth, FUEL_HOME,
  SHIP_CLASSES,
  SHIP_NAMES,
  TUG_STANDBY,
  UPGRADE_CATALOG,
  WAREHOUSE_BAY,
} from "./GameState.js";

import { ANCHORAGES, MarineTraffic } from "./MarineTraffic.js";

function releaseTug(tug) {
  tug.state = "idle";
  tug.targetShipId = null;
  tug.targetBerthId = null;
}

function moveToward2D(entity, tx, tz, speed, dt) {
  const finalX = tx, finalZ = tz;
  // Follow the access road over the narrow eastern pier in both directions.
  if (tx > 70 || entity.x > 70) {
    // The eastern access road skirts the north end of the finger pier.
    if (entity.z > -4.9 && entity.x > 60 && entity.x < 70) {
      tx = entity.x;
      tz = -5;
    } else if (Math.abs(tx - entity.x) > 12) {
      tz = -5;
    }
  } else if (tx > 60 && entity.x < 61) {
    if (entity.x < 32 && Math.abs(entity.z + 5) > .1) {
      tx = 32;
    }
    tz = -5;
  } else if (tx <= 60 && entity.x > 55) {
    tx = entity.z > -4.9 ? entity.x : 32;
    tz = -5;
  }
  const dx = tx - entity.x;
  const dz = tz - entity.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    entity.x = tx;
    entity.z = tz;
    return tx === finalX && tz === finalZ;
  }
  const step = Math.min(dist, speed * dt);
  entity.x += (dx / dist) * step;
  entity.z += (dz / dist) * step;
  entity.rotY = Math.atan2(dx, dz);
  return tx === finalX && tz === finalZ && dist <= step + 0.05;
}

function lerpAngle(current, target, t) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * Math.min(1, t);
}

export class PortSimulation {
  constructor(state, events = {}) {
    this.state = state;
    this.traffic = new MarineTraffic(state);
    this.events = events; // { onSound, onPopup, onStateChange }
  }

  save() {
    return JSON.stringify({ version: 1, state: this.state, routes: this.traffic.snapshot() });
  }

  static resume(data, events) {
    const { version, state, routes } = JSON.parse(data);
    if (version !== 1 || !state?.berths?.length || !Array.isArray(routes)) throw Error("Geçersiz kayıt");
    if (state.nextNavalAt == null) state.nextNavalAt = Infinity;
    state.mode = "playing";
    const sim = new PortSimulation(state, events);
    for (const plan of routes) {
      if (plan.tugId) {
        const tug = state.tugboats.find(t => t.id === plan.tugId);
        sim.dispatchTow(tug, sim.getShip(plan.shipId), sim.getBerth(plan.berthId), plan);
      } else if (plan.reposition) {
        sim.traffic.restoreSingle(state.tugboats.find(t => t.id === plan.unitId), plan, () => {});
      } else if (plan.unitId === state.fuelBarge.id) {
        const barge = state.fuelBarge;
        sim.traffic.restoreSingle(barge, plan, () => {
          barge.state = barge.state === "to_ship" ? "fueling" : "idle";
        });
      } else {
        const ship = sim.getShip(plan.unitId);
        sim.traffic.restoreSingle(ship, plan, () => {
          if (plan.withdraw) state.ships = state.ships.filter(s => s !== ship);
        });
      }
    }
    return sim;
  }

  dispatchTow(tug, ship, berth, saved) {
    const outbound = saved?.outbound ?? (tug.state === "to_exit");
    this.traffic.dispatch(tug, ship, berth, () => {
      tug.state = outbound ? "escorting" : "towing";
      if (outbound) this.leaveBerth(ship);
      else {
        ship.status = "towing_in";
        this.emitSound("ropeTie");
      }
    }, () => {
      ship.assignedTugId = null;
      releaseTug(tug);
      if (outbound) {
        ship.status = "departing";
        this.emitSound("horn", "tug");
      } else {
        ship.status = "needs_mooring";
        ship.berthId = berth.id;
        berth.shipId = ship.id;
        this.emitSound("horn", ship.shipClass);
        this.notify(ship.name + " yanaştı. " + ship.requiredSailors + " denizci gönder.");
      }
    }, saved);
  }

  emitSound(name, arg) {
    this.events.onSound?.(name, arg);
  }

  notify(text, kind = "info") {
    this.state.statusBanner = text;
    this.state.statusBannerTimer = 3.2;
    this.events.onBanner?.(text, kind);
  }

  addPopup(x, y, z, text, color = "#34D399") {
    this.state.floatingPopups.push({
      id: `pop-${this.state.nextId++}`,
      x,
      y,
      z,
      text,
      color,
      age: 0,
      duration: 1.85,
    });
  }

  getEquipmentSpeedMult() {
    return 1 + this.state.upgrades.hydraulics * 0.35;
  }

  getBerth(berthId) {
    return this.state.berths.find((b) => b.id === berthId) || null;
  }

  getShip(shipId) {
    return this.state.ships.find((s) => s.id === shipId) || null;
  }

  isBerthFreeForTow(berth, vessel) {
    if (berth.shipId) return false;
    if (vessel?.shipClass === "naval") {
      if (berth.index !== 5 || !this.state.fuelBarge.unlocked) return false;
    } else {
      if (!berth.unlocked) return false;
      if (berth.index === 5 && this.state.ships.some((s) => s.shipClass === "naval" &&
        ["calling", "waiting_tug"].includes(s.status))) return false;
    }
    if (this.state.ships.some((ship) => ship.berthId === berth.id && ship.status === "escorted_out")) return false;
    // Also ensure no tugboat is currently towing another ship to this berth
    const claimed = this.state.tugboats.some(
      (t) => (t.state === "to_ship" || t.state === "towing") && t.targetBerthId === berth.id
    );
    return !claimed;
  }

  spawnNextShip(naval = false, exporting = false) {
    if (exporting && (naval || freeStock(this.state) < LOT)) return false;
    const visitor = naval ? VISITORS[this.state.navalSeq % VISITORS.length] : null;
    const activeOuter = this.state.ships.filter(
      (s) => s.status === "calling" || s.status === "waiting_tug"
    );
    if (activeOuter.length >= ANCHORAGES.length) return;

    const unlockedBerths = this.state.berths.filter((b) => b.unlocked).length;
    const keys = Object.keys(SHIP_CLASSES);
    // Weight ship classes by progression
    let pool = ["coaster", "coaster", "bulk", "container"];
    if (this.state.servedCount >= 1 || this.state.upgrades.fuelStation > 0) {
      pool.push("tanker");
    }
    if (unlockedBerths >= 4) {
      pool.push("container", "bulk");
    }
    const clsKey = naval ? "naval" : exporting ? "container" : pool[(this.state.shipSeq + Math.floor(Math.random() * pool.length)) % pool.length];
    const cls = SHIP_CLASSES[clsKey] || SHIP_CLASSES[keys[0]];

    // Find an unoccupied outer anchorage slot
    const usedSlots = new Set(activeOuter.map((s) => s.outerSlotIdx));


    const cargoTotal = exporting ? LOT :
      cls.cargoMin + Math.floor(Math.random() * (cls.cargoMax - cls.cargoMin + 1));
    const patience = exporting ? 105 :
      cls.patienceMin + Math.random() * (cls.patienceMax - cls.patienceMin);
    const wantsFuel = !exporting && Math.random() < cls.fuelChance;
    const seq = this.state.shipSeq;
    const foreign = seq % 4 === 1 || seq % 4 === 3;
    const flag = naval || !foreign ? "TR" : seq % 4 === 1 ? "IT" : "FR";
    const names = flag === "IT" ? ["MV Sirena", "MV Alba", "MV Capri"] :
      flag === "FR" ? ["MV Mistral", "MV Calypso", "MV Corail"] : SHIP_NAMES;
    const name = naval ? visitor.name : names[Math.floor(seq / (foreign ? 4 : 2)) % names.length];

    const ship = {
      id: `ship-${this.state.nextId++}`,
      name, flag, exporting, reserved: exporting ? LOT : 0,
      scale: visitor?.scale ?? 1,
      shipClass: cls.id,
      classLabel: visitor?.label ?? cls.label,
      modelKey: cls.modelKey,
      radius: cls.radius * (visitor?.scale ?? 1),
      cargoType: cls.cargoType,
      cargoLabel: cls.cargoLabel,
      cargoTotal,
      cargoOnShip: exporting ? 0 : cargoTotal,
      cargoDelivered: 0,
      requiredSailors: cls.requiredSailors,
      moorWork: cls.moorWork,
      moorProgress: 0,
      wantsFuel,
      fuelWork: visitor?.work ?? cls.fuelWork,
      fuelProgress: 0,
      fuelDone: false,
      baseReward: exporting ? 740 : cls.baseReward + cargoTotal * 22,
      fuelBonus: visitor?.bonus ?? (wantsFuel ? cls.fuelBonus : 0),
      patienceMax: patience,
      patienceLeft: patience,
      status: "calling", // "calling" | "waiting_tug" | "towing_in" | "needs_mooring" | "unloading" | "fueling" | "departing" | "leaving_missed"
      z: 68,
      rotY: Math.PI, // facing north toward harbor
      speed: 0,
      berthId: null,
      assignedTugId: null,
      waypointPhase: 0,
      departureGrace: 0,
      hornPlayed: false,
    };

    const available = ANCHORAGES.findIndex((slot, index) => {
      if (usedSlots.has(index)) return false;
      ship.anchorPos = slot;
      ship.x = slot.x;
      return this.traffic.arrive(ship);
    });
    if (available < 0) return;
    if (!naval) this.state.shipSeq++;
    else this.state.navalSeq++;
    ship.outerSlotIdx = available;
    this.state.ships.push(ship);
    this.emitSound("radioCall");
    return true;
  }

  acceptCall(shipId) {
    const ship = this.getShip(shipId);
    if (!ship || ship.status !== "calling") return false;
    ship.status = "waiting_tug";
    ship.patienceLeft = Math.min(ship.patienceMax, ship.patienceLeft + 14);
    this.emitSound("orderConfirm");
    this.emitSound("horn", ship.shipClass);
    this.notify(`${ship.name} liman girişi bekliyor — römorkör atayın.`);
    return true;
  }

  rejectCall(shipId) {
    const ship = this.getShip(shipId);
    if (!ship || (ship.status !== "calling" && ship.status !== "waiting_tug")) return false;
    if (ship.assignedTugId) return false;
    this.cancelReservation(ship);
    ship.status = "leaving_missed";
    if (this.state.pendingTow?.shipId === ship.id || this.state.selection?.id === ship.id) this.clearSelection();
    this.emitSound("orderConfirm");
    this.notify(`${ship.name} geri çevrildi.`);
    return true;
  }

  cancelReservation(ship) {
    if (ship.reserved) {
      ship.reserved = 0;
      this.state.freight.retry = this.state.elapsed + 30;
    }
  }

  selectEntity(kind, id) {
    this.state.selection = kind && id ? { kind, id } : null;
    this.state.pendingTow = null;
    this.emitSound("select");
  }

  clearSelection() {
    this.state.selection = null;
    this.state.pendingTow = null;
  }

  /**
   * Core RTS Command Router: handles clicks on ships, berths, units, or bottom roster tokens.
   */
  handleWorldClick(targetKind, targetId) {
    const sel = this.state.selection;
    if (targetKind === "berth" && sel?.kind === "tug" && !this.state.pendingTow) {
      const ship = this.getShip(this.getBerth(targetId)?.shipId);
      if (ship?.status === "waiting_exit") return this.sendEscort(ship, sel.id);
    }
    if (targetKind === "ship") {
      const target = this.getShip(targetId);
      if (!target || target.status === "leaving_missed") return false;
      if (target.status === "waiting_exit" && sel?.kind === "tug") return this.sendEscort(target, sel.id);
    }

    // 1) If we are in step 2 of Tow Assignment (tug + ship chosen -> player clicks berth)
    if (this.state.pendingTow && targetKind === "berth") {
      return this.assignTugToShipAndBerth(
        this.state.pendingTow.tugId,
        this.state.pendingTow.shipId,
        targetId
      );
    }

    // 2) If a Tugboat is selected and player clicks a calling/waiting ship
    if (sel?.kind === "tug" && targetKind === "ship") {
      const ship = this.getShip(targetId);
      if (ship && !ship.assignedTugId && (ship.status === "calling" || ship.status === "waiting_tug")) {
        const chosen = this.state.tugboats.find((unit) => unit.id === sel.id);
        if (chosen?.state !== "idle") {
          this.notify("Römorkör görevde. Başka birim seç.", "warn");
          return false;
        }
        if (ship.status === "calling") this.acceptCall(ship.id);
        this.state.pendingTow = { tugId: sel.id, shipId: ship.id };
        this.emitSound("select");
        this.notify(`${ship.name} için boş bir rıhtım seçin.`);
        return true;
      }
    }

    // 3) If a Sailor is selected and player clicks a berth or ship needing mooring
    if (sel?.kind === "sailor" && (targetKind === "berth" || targetKind === "ship")) {
      const berth =
        targetKind === "berth"
          ? this.getBerth(targetId)
          : this.getBerth(this.getShip(targetId)?.berthId);
      if (berth && berth.shipId) {
        return this.assignSailorToBerth(sel.id, berth.id);
      }
      this.emitSound("warning");
      this.notify("Halat bağlanacak yanaşmış bir gemi seçin.", "warn");
      return false;
    }

    // 4) If Crane, Excavator, or Truck is selected and player clicks a berth or docked ship
    if (
      (sel?.kind === "crane" || sel?.kind === "excavator" || sel?.kind === "truck") &&
      (targetKind === "berth" || targetKind === "ship")
    ) {
      const berth =
        targetKind === "berth"
          ? this.getBerth(targetId)
          : this.getBerth(this.getShip(targetId)?.berthId);
      if (berth && berth.unlocked && (berth.shipId || berth.quayCargo > 0)) {
        return this.assignEquipmentToBerth(sel.kind, sel.id, berth.id);
      }
      this.emitSound("warning");
      this.notify("Ekipman için aktif bir rıhtım veya gemi seçin.", "warn");
      return false;
    }

    // 5) If Fuel Barge is selected and player clicks a ship/berth
    if (sel?.kind === "fuelBarge" && (targetKind === "ship" || targetKind === "berth")) {
      const ship =
        targetKind === "ship"
          ? this.getShip(targetId)
          : this.getShip(this.getBerth(targetId)?.shipId);
      if (ship) {
        return this.assignFuelBargeToShip(ship.id);
      }
      this.emitSound("warning");
      this.notify("Yakıt ikmali için rıhtımdaki bir gemiyi seçin.", "warn");
      return false;
    }

    // 6) Clicking a Ship directly when nothing compatible is selected:
    if (targetKind === "ship") {
      const ship = this.getShip(targetId);
      if (!ship) return false;
      if (ship.status === "calling") {
        this.acceptCall(ship.id);
      }
      this.selectEntity("ship", ship.id);
      return true;
    }

    // 7) Clicking a Berth directly when a Ship waiting for tow is selected
    if (targetKind === "berth" && sel?.kind === "ship") {
      const ship = this.getShip(sel.id);
      if (ship && (ship.status === "calling" || ship.status === "waiting_tug")) {
        const idleTug = this.state.tugboats.find((t) => t.state === "idle");
        if (idleTug) {
          if (ship.status === "calling") this.acceptCall(ship.id);
          return this.assignTugToShipAndBerth(idleTug.id, ship.id, targetId);
        }
        this.emitSound("warning");
        this.notify("Müsait römorkör yok!", "warn");
        return false;
      }
    }

    // 8) Clicking a unit selects it directly
    if (["tug", "sailor", "crane", "excavator", "truck", "fuelBarge", "berth"].includes(targetKind)) {
      this.selectEntity(targetKind, targetId);
      return true;
    }

    return false;
  }

  assignTugToShipAndBerth(tugId, shipId, berthId) {
    const tug = this.state.tugboats.find((t) => t.id === tugId);
    const ship = this.getShip(shipId);
    const berth = this.getBerth(berthId);
    if (!tug || !ship || !berth) return false;

    if (tug.state !== "idle") {
      this.emitSound("warning");
      this.notify(`${tug.label} şu anda başka bir gemiyi çekiyor.`, "warn");
      return false;
    }
    if (!this.isBerthFreeForTow(berth, ship)) {
      this.emitSound("warning");
      this.notify(`${berth.label} dolu veya kilitli!`, "warn");
      return false;
    }
    if (ship.status !== "waiting_tug" && ship.status !== "calling") {
      return false;
    }
    if (ship.assignedTugId && ship.assignedTugId !== tug.id) {
      this.emitSound("warning");
      this.notify(`${ship.name} için zaten bir römorkör yolda.`, "warn");
      return false;
    }

    ship.status = "waiting_tug";
    ship.assignedTugId = tug.id;
    tug.state = "to_ship";
    tug.targetShipId = ship.id;
    tug.targetBerthId = berth.id;
    this.state.pendingTow = null;
    this.state.selection = null;

    this.emitSound("orderConfirm");
    this.emitSound("horn", "tug");
    this.notify(`${tug.label} → ${ship.name} → ${berth.label}`);
    return true;
  }

  assignSailorToBerth(sailorId, berthId) {
    const sailor = this.state.sailors.find((s) => s.id === sailorId);
    const berth = this.getBerth(berthId);
    if (!sailor || !berth || !berth.shipId) return false;
    const ship = this.getShip(berth.shipId);
    if (!ship || ship.status !== "needs_mooring") {
      this.emitSound("warning");
      this.notify("Bu geminin halatları zaten bağlı.", "warn");
      return false;
    }

    const activeOnBerth = this.state.sailors.filter(
      (s) => s.targetBerthId === berth.id && (s.state === "to_bollard" || s.state === "mooring")
    );
    sailor.state = "to_bollard";
    sailor.targetBerthId = berth.id;
    sailor.targetShipId = ship.id;
    sailor.bollardIdx = activeOnBerth.length % berth.bollards.length;
    this.state.selection = null;

    this.emitSound("orderConfirm");
    this.notify(`${sailor.label}, ${berth.label} halatına gidiyor.`);
    return true;
  }

  assignEquipmentToBerth(kind, unitId, berthId) {
    const berth = this.getBerth(berthId);
    if (!berth || !berth.unlocked) return false;
    const vessel = this.getShip(berth.shipId);
    if (vessel?.shipClass === "naval") return false;
    if (vessel?.exporting && kind === "excavator") {
      this.notify("İhracat konteynerleri için vinç seç.", "warn");
      return false;
    }

    if (kind === "crane") {
      const crane = this.state.cranes.find((c) => c.id === unitId);
      if (!crane) return false;
      crane.assignedBerthId = berth.id;
      crane.state = "moving";
      this.notify(`${crane.label} → ${berth.label}`);
    } else if (kind === "excavator") {
      const exc = this.state.excavators.find((e) => e.id === unitId);
      if (!exc) return false;
      exc.assignedBerthId = berth.id;
      exc.state = "moving";
      this.notify(`${exc.label} → ${berth.label}`);
    } else if (kind === "truck") {
      const truck = this.state.trucks.find((t) => t.id === unitId);
      if (!truck) return false;
      truck.assignedBerthId = berth.id;
      if (truck.carrying === 0) {
        truck.state = "to_berth";
      }
      this.notify(`${truck.label} → ${berth.label} hattına atandı.`);
    }
    this.state.selection = null;
    this.emitSound("orderConfirm");
    return true;
  }

  assignFuelBargeToShip(shipId) {
    const barge = this.state.fuelBarge;
    if (!barge.unlocked) {
      this.emitSound("warning");
      this.notify("Önce Yakıt İkmal İskelesi açılmalı!", "warn");
      return false;
    }
    const ship = this.getShip(shipId);
    if (!ship || !ship.berthId || !ship.wantsFuel || ship.fuelDone) {
      this.emitSound("warning");
      this.notify("Bu gemi yakıt ikmali istemiyor veya zaten dolduruldu.", "warn");
      return false;
    }
    if (ship.status !== "unloading" && ship.status !== "needs_mooring") {
      return false;
    }
    if (barge.state !== "idle") {
      this.notify("Yakıt barjı şu anda görevde.", "warn");
      return false;
    }
    barge.state = "to_ship";
    barge.targetShipId = ship.id;
    barge.targetBerthId = ship.berthId;
    this.state.selection = null;
    this.emitSound("orderConfirm");
    this.notify(`Yakıt Barjı → ${ship.name}`);
    return true;
  }

  dispatchEarlyDeparture(shipId) {
    const ship = this.getShip(shipId);
    if (!ship || ship.status !== "unloading") return false;
    if (ship.shipClass === "naval" && !ship.fuelDone) return false;
    if (ship.cargoDelivered === ship.cargoTotal) {
      this._finishAndDepartShip(ship);
      return true;
    }
    return false;
  }

  assignChiefs() {
    const s = this.state;
    const jobs = s.ships.filter(v => v.berthId);
    const available = unit => unit.state === "idle" && unit.id !== s.selection?.id;
    for (const ship of jobs) {
      const berth = this.getBerth(ship.berthId);
      if (s.upgrades.crewChief && ship.status === "needs_mooring") {
        let need = ship.requiredSailors - s.sailors.filter(u => u.targetShipId === ship.id).length;
        for (const u of s.sailors.filter(available)) {
          if (need-- <= 0) break;
          u.state = "to_bollard";
          u.targetBerthId = berth.id;
          u.targetShipId = ship.id;
          u.bollardIdx = ship.requiredSailors - need - 1;
        }
      }
      if (!["loading","unloading"].includes(ship.status) || !ship.cargoTotal) continue;
      for (const [enabled, units, needed, activity] of [
        [s.upgrades.truckChief, s.trucks, ship.exporting ? ship.reserved : berth.quayCargo || ship.cargoOnShip, "to_berth"],
        [s.upgrades.craneChief, s.cranes, ship.exporting ? berth.quayCargo : ship.cargoOnShip, "moving"],
      ]) {
        if (!enabled || !needed || units.some(u => u.assignedBerthId === berth.id)) continue;
        const unit = units.find(u => available(u) && !u.assignedBerthId);
        if (unit) {
          unit.assignedBerthId = berth.id;
          unit.state = activity;
        }
      }
    }
  }

  canBuild(item) {
    return (!item.requires || this.state.upgrades[item.requires] > 0) &&
      (item.id !== "east" || this.state.upgrades.berth4 > 0);
  }

  buyUpgrade(upgradeId) {
    const item = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
    if (!item || !this.canBuild(item)) return false;
    const currentLv = this.state.upgrades[upgradeId] || 0;
    if (currentLv >= item.maxLevel) return false;
    if (this.state.cash < item.cost) {
      this.emitSound("warning");
      this.notify("Yetersiz bakiye!", "warn");
      return false;
    }

    this.state.cash -= item.cost;
    this.state.upgrades[upgradeId] = currentLv + 1;

    if (upgradeId === "fuelStation") {
      this.state.fuelBarge.unlocked = true;
      this.state.nextNavalAt = this.state.elapsed + 150 + 60 * Math.random();
    } else if (upgradeId === "extraSailor") {
      const idx = this.state.sailors.length + 1;
      const hx = -24.5 + (idx - 1) * 2.0;
      this.state.sailors.push({
        id: `sailor-${idx}`,
        label: `Denizci ${idx}`,
        homeX: hx,
        homeZ: -10.5,
        x: hx,
        y: 1.65,
        z: -10.5,
        rotY: 0,
        state: "idle",
        targetBerthId: null,
        targetShipId: null,
        bollardIdx: 0,
      });
    } else if (upgradeId === "secondTug") {
      const idx = this.state.tugboats.length + 1;
      this.state.tugboats.push({
        id: "tug-" + idx,
        label: "Römorkör " + idx,
        x: TUG_STANDBY[idx - 1].x,
        z: TUG_STANDBY[idx - 1].z,
        rotY: -Math.PI * 0.15,
        speed: 0,
        state: "idle",
        targetShipId: null,
        targetBerthId: null,
        standbyPos: { ...TUG_STANDBY[idx - 1] },
      });
    } else if (upgradeId === "secondCrane") {
      this.state.cranes.push({
        id: "crane-" + (2 + currentLv),
        label: "Vinç " + (2 + currentLv),
        x: [20, -21, 9][currentLv],
        y: 1.65,
        z: -4.2,
        rotY: 0,
        turretRotY: 0,
        boomPitch: 0,
        state: "idle",
        assignedBerthId: null,
        workCycle: 0,
      });
    } else if (upgradeId === "secondTruck") {
      this.state.trucks.push({
        id: "truck-" + (2 + currentLv),
        label: "Kamyon " + (2 + currentLv),
        x: 12 + currentLv * 6,
        y: 1.65,
        z: -9.5,
        rotY: -Math.PI / 2,
        state: "idle",
        assignedBerthId: null,
        carrying: 0,
        phaseTimer: 0,
      });
    } else if (upgradeId === "east") {
      addEasternBerth(this.state);
    } else if (upgradeId === "berth4") {
      this.getBerth("berth-4").unlocked = true;
    } else if (upgradeId === "berth5") {
      this.getBerth("berth-5").unlocked = true;
    }

    this.emitSound("cashEarned");
    this.notify(`${item.name} açıldı!`);
    return true;
  }

  sendEscort(ship, tugId) {
    const tug = this.state.tugboats.find((unit) => unit.id === tugId);
    if (!tug || tug.state !== "idle" || ship.status !== "waiting_exit") return false;
    ship.status = "awaiting_escort";
    ship.assignedTugId = tug.id;
    tug.targetShipId = ship.id;
    tug.targetBerthId = ship.berthId;
    tug.state = "to_exit";
    if (this.state.selection?.id === tug.id) this.clearSelection();
    this.notify(tug.label + " • " + ship.name + " için çıkışa gidiyor.");
    return true;
  }

  _finishAndDepartShip(ship) {
    ship.status = "waiting_exit";
    ship.exitWait = 0;
    this.notify(ship.name + " hazır. Römorkör çıkış için ayrılacak.");
  }

  leaveBerth(ship) {
    const berth = this.getBerth(ship.berthId);
    if (berth && berth.shipId === ship.id) {
      berth.shipId = null;
    }
    // Release any equipment or sailors tied to this berth
    for (const s of this.state.sailors) {
      if (s.targetShipId === ship.id) {
        s.state = "returning";
        s.targetBerthId = null;
        s.targetShipId = null;
      }
    }
    for (const c of this.state.cranes) {
      if (c.assignedBerthId === berth?.id) {
        c.assignedBerthId = null;
        c.state = "idle";
      }
    }
    for (const e of this.state.excavators) {
      if (e.assignedBerthId === berth?.id) {
        e.assignedBerthId = null;
        e.state = "idle";
      }
    }
    for (const t of this.state.trucks) {
      if (t.assignedBerthId === berth?.id && t.carrying === 0) {
        t.assignedBerthId = null;
        t.state = "idle";
      }
    }
    if (this.state.fuelBarge.targetShipId === ship.id) {
      this.state.fuelBarge.state = "returning";
      this.state.fuelBarge.targetShipId = null;
      this.state.fuelBarge.targetBerthId = null;
    }

    const payout = ship.baseReward + (ship.fuelDone ? ship.fuelBonus : 0);
    this.state.cash += payout;
    this.state.totalEarned += payout;
    this.state.servedCount += 1;
    if (ship.exporting) this.state.freight.exported += ship.cargoDelivered;
    this.state.reputation = Math.min(5, this.state.reputation + 1);

    ship.status = "escorted_out";
    ship.waypointPhase = 0;
    this.emitSound("cashEarned");
    this.emitSound("horn", ship.shipClass);
    this.addPopup(ship.x, 4.8, ship.z, `+${payout} ₺`, "#34D399");
    this.notify(`${ship.name} kalktı (+${payout} ₺)!`);
  }

  update(rawDt) {
    if (this.state.mode !== "playing") return;
    const dt = rawDt * this.state.speedMultiplier;
    if (dt <= 0) return;
    this.state.elapsed += dt;
    this.state.shiftTime += dt;
    if (this.state.shiftTime >= 120) {
      this.state.shiftTime -= 120;
      this.state.day += 1;
    }

    if (this.state.statusBannerTimer > 0) {
      this.state.statusBannerTimer = Math.max(0, this.state.statusBannerTimer - rawDt);
      if (this.state.statusBannerTimer === 0) this.state.statusBanner = "";
    }

    // 1. Ship Spawning (dynamic interval based on day & berth count)
    if (this.state.elapsed >= this.state.nextNavalAt) {
      const visiting = this.state.ships.some((s) => s.shipClass === "naval");
      const arrived = !visiting && this.spawnNextShip(true);
      this.state.nextNavalAt = this.state.elapsed + (arrived ? 480 + Math.random()*240 : 2);
    }
    advanceFreight(this, dt);
    if (this.state.elapsed >= (this.state.nextChiefAt || 0)) {
      this.state.nextChiefAt = this.state.elapsed + .6;
      this.assignChiefs();
    }
    this.state.spawnTimer -= dt;
    if (this.state.spawnTimer <= 0) {
      this.spawnNextShip();
      const unlocked = this.state.berths.filter((b) => b.unlocked).length;
      const baseInterval = Math.max(14, 32 - unlocked * 2.5 - Math.min(7, this.state.day * 0.8));
      this.state.spawnTimer = baseInterval + Math.random() * 4.0;
    }

    // Give the captain a short manual dispatch window before sending a free tug.
    for (const ship of this.state.ships) {
      if (ship.status !== "waiting_exit") continue;
      ship.exitWait += dt;
      const tug = this.state.tugboats.find((unit) => unit.state === "idle" &&
        (unit.id !== this.state.selection?.id || ship.exitWait >= 8));
      if (tug && ship.exitWait >= 3) this.sendEscort(ship, tug.id);
    }

    this.traffic.advance(dt);
    if (this.state.selection?.kind === "ship" && !this.getShip(this.state.selection.id)) this.clearSelection();
    for (const tug of this.state.tugboats) {
      if (tug.state !== "to_ship" && tug.state !== "to_exit") continue;
      const ship = this.getShip(tug.targetShipId);
      const berth = this.getBerth(tug.targetBerthId);
      this.dispatchTow(tug, ship, berth);
    }

    // 3. Update Sailors (Mooring Crew)
    const speedMult = this.getEquipmentSpeedMult();
    for (const sailor of this.state.sailors) {
      if (sailor.state === "to_bollard") {
        const berth = this.getBerth(sailor.targetBerthId);
        const ship = this.getShip(sailor.targetShipId);
        if (!berth || !ship || ship.status !== "needs_mooring") {
          sailor.state = "returning";
          sailor.targetBerthId = null;
          sailor.targetShipId = null;
          continue;
        }
        const b = berth.bollards[sailor.bollardIdx % berth.bollards.length];
        const arrived = moveToward2D(sailor, b.x, b.z - 0.55, 7.2 * speedMult, dt);
        if (arrived) {
          sailor.state = "mooring";
          sailor.rotY = 0; // face water
          this.emitSound("ropeTie");
        }
      } else if (sailor.state === "mooring") {
        const ship = this.getShip(sailor.targetShipId);
        if (!ship || ship.status !== "needs_mooring") {
          sailor.state = "returning";
          sailor.targetBerthId = null;
          sailor.targetShipId = null;
        }
      } else if (sailor.state === "returning") {
        const homeDone = moveToward2D(sailor, sailor.homeX, sailor.homeZ, 6.2 * speedMult, dt);
        if (homeDone) {
          sailor.state = "idle";
          sailor.rotY = 0;
        }
      }
    }

    // Mooring progress calculation per docked ship needing mooring
    for (const ship of this.state.ships) {
      if (ship.status === "needs_mooring") {
        const activeSailors = this.state.sailors.filter(
          (s) => s.targetShipId === ship.id && s.state === "mooring"
        );
        if (activeSailors.length > 0) {
          const effRate =
            activeSailors.length >= ship.requiredSailors
              ? 1.0 + (activeSailors.length - ship.requiredSailors) * 0.55
              : 0.48; // single sailor on large ship works slower
          ship.moorProgress += effRate * speedMult * dt;
          if (ship.moorProgress >= ship.moorWork) {
            ship.moorProgress = ship.moorWork;
            ship.status = ship.exporting ? "loading" : "unloading";
            this.emitSound("ropeTie");
            this.notify(ship.exporting ? "İhracat için kamyon ve vinç gönder." : ship.shipClass === "naval" ? "Halatlar bağlı. Yakıt barjını gönder." : `${ship.name} halatları bağlandı! Vinç/kepçe/kamyon yönlendirin.`);
            // Free sailors back to ready post
            for (const s of activeSailors) {
              s.state = "returning";
              s.targetBerthId = null;
              s.targetShipId = null;
            }
          }
        }
      }
    }

    // 4. Update Cranes & Excavators (Unload cargo from ship -> berth.quayCargo)
    for (const crane of this.state.cranes) {
      if (!crane.assignedBerthId) {
        crane.state = "idle";
        crane.turretRotY = lerpAngle(crane.turretRotY, 0, dt * 4);
        continue;
      }
      const berth = this.getBerth(crane.assignedBerthId);
      const ship = berth?.shipId ? this.getShip(berth.shipId) : null;
      if (!berth || !ship || !["unloading", "loading", "needs_mooring"].includes(ship.status)) {
        crane.assignedBerthId = null;
        crane.state = "idle";
        continue;
      }
      const arrived = moveToward2D(crane, berth.craneHomePos.x, berth.craneHomePos.z, 6.5 * speedMult, dt);
      if (!arrived) {
        crane.state = "moving";
      } else if (ship.status === "loading" && berth.quayCargo > 0) {
        crane.state = "working";
        const before = Math.floor(crane.workCycle);
        crane.workCycle += .44 * speedMult * dt;
        crane.turretRotY = -.72 * Math.sin(crane.workCycle * Math.PI * 2);
        crane.boomPitch = .12 * Math.sin(crane.workCycle * Math.PI * 4);
        if (Math.floor(crane.workCycle) > before) {
          berth.quayCargo--;
          ship.cargoOnShip++;
          ship.cargoDelivered++;
          this.emitSound("cargoDrop");
          this.addPopup(ship.x, 4, ship.z, ship.cargoDelivered + "/" + ship.cargoTotal, "#b3ffdc");
        }
      } else if (ship.status === "unloading" && ship.cargoOnShip > 0) {
        crane.state = "working";
        const congestion = berth.quayCargo >= 3 ? 0.35 : 1.0;
        const typeFactor = ship.cargoType === "bulk" ? 0.65 : 1.1;
        const prevCycle = Math.floor(crane.workCycle);
        crane.workCycle += 0.42 * speedMult * congestion * typeFactor * dt;
        crane.turretRotY = Math.sin(crane.workCycle * Math.PI * 2) * 0.68;
        crane.boomPitch = Math.sin(crane.workCycle * Math.PI * 4) * 0.12;
        if (Math.floor(crane.workCycle) > prevCycle && ship.cargoOnShip > 0) {
          ship.cargoOnShip -= 1;
          berth.quayCargo += 1;
          this.emitSound("cargoDrop");
        }
      } else {
        crane.state = "idle";
        crane.turretRotY = lerpAngle(crane.turretRotY, 0, dt * 4);
      }
    }

    for (const exc of this.state.excavators) {
      if (!exc.assignedBerthId) {
        exc.state = "idle";
        continue;
      }
      const berth = this.getBerth(exc.assignedBerthId);
      const ship = berth?.shipId ? this.getShip(berth.shipId) : null;
      if (!berth || !ship || (ship.status !== "unloading" && ship.status !== "needs_mooring")) {
        exc.assignedBerthId = null;
        exc.state = "idle";
        continue;
      }
      const arrived = moveToward2D(exc, berth.excavatorWorkPos.x, berth.excavatorWorkPos.z, 7.8 * speedMult, dt);
      if (!arrived) {
        exc.state = "moving";
      } else if (ship.status === "unloading" && ship.cargoOnShip > 0) {
        exc.state = "working";
        exc.rotY = berth.id === "berth-5" ? -Math.PI / 2 : 0; // face ship
        const congestion = berth.quayCargo >= 3 ? 0.35 : 1.0;
        const typeFactor = ship.cargoType === "bulk" ? 1.25 : 0.72;
        const prevCycle = Math.floor(exc.workCycle);
        exc.workCycle += 0.38 * speedMult * congestion * typeFactor * dt;
        exc.armPitch = Math.sin(exc.workCycle * Math.PI * 2) * 0.25;
        if (Math.floor(exc.workCycle) > prevCycle && ship.cargoOnShip > 0) {
          ship.cargoOnShip -= 1;
          berth.quayCargo += 1;
          this.emitSound("cargoDrop");
        }
      } else {
        exc.state = "idle";
      }
    }

    // 5. Update Haul Trucks (Quay Apron -> Warehouse)
    for (const truck of this.state.trucks) {
      if (truck.state === "idle") continue;
      const berth = truck.assignedBerthId ? this.getBerth(truck.assignedBerthId) : null;

      if (!truck.cargoShipId && haulExports(this, truck, berth, moveToward2D, speedMult, dt, WAREHOUSE_BAY)) continue;
      if (truck.state === "to_berth") {
        if (!berth) {
          truck.state = "idle";
          continue;
        }
        const arrived = moveToward2D(truck, berth.truckStopPos.x, berth.truckStopPos.z, 10.5 * speedMult, dt);
        if (arrived) {
          if (berth.quayCargo > 0) {
            truck.state = "loading";
            truck.phaseTimer = 0.85 / speedMult;
          } else if (!berth.shipId) {
            truck.assignedBerthId = null;
            truck.state = "idle";
          }
        }
      } else if (truck.state === "loading") {
        truck.phaseTimer -= dt;
        if (truck.phaseTimer <= 0) {
          const take = Math.min(2, berth ? berth.quayCargo : 0);
          if (take > 0 && berth) {
            berth.quayCargo -= take;
            truck.carrying = take;
            truck.cargoShipId = berth.shipId;
            truck.state = "to_warehouse";
          } else {
            truck.state = "to_berth";
          }
        }
      } else if (truck.state === "to_warehouse") {
        const arrived = moveToward2D(truck, WAREHOUSE_BAY.x, WAREHOUSE_BAY.z, 11.2 * speedMult, dt);
        if (arrived) {
          truck.state = "unloading";
          truck.phaseTimer = 0.7 / speedMult;
        }
      } else if (truck.state === "unloading") {
        truck.phaseTimer -= dt;
        if (truck.phaseTimer <= 0) {
          const cargoShip = this.getShip(truck.cargoShipId);
          if (cargoShip) cargoShip.cargoDelivered += truck.carrying;
          truck.carrying = 0;
          truck.cargoShipId = null;
          if (berth && (berth.quayCargo > 0 || (berth.shipId && (this.getShip(berth.shipId)?.reserved || this.getShip(berth.shipId)?.cargoOnShip > 0)))) {
            truck.state = "to_berth";
          } else {
            truck.assignedBerthId = null;
            truck.state = "idle";
          }
        }
      }
    }

    // 6. Update Fuel Barge
    const barge = this.state.fuelBarge;
    if (barge.unlocked) {
      if (barge.state === "to_ship") {
        const berth = this.getBerth(barge.targetBerthId);
        const ship = this.getShip(barge.targetShipId);
        if (!berth || !ship || ship.fuelDone) {
          barge.state = "returning";
          barge.targetShipId = null;
          barge.targetBerthId = null;
        } else {
          this.traffic.launch(barge, { ...berth.fuelSidePos, rotY: berth.shipRotY }, () => {
            barge.state = "fueling";
            this.emitSound("fuelPump");
          });
        }
      } else if (barge.state === "fueling") {
        const ship = this.getShip(barge.targetShipId);
        if (!ship || ship.fuelDone || ship.status === "departing") {
          barge.state = "returning";
          barge.targetShipId = null;
          barge.targetBerthId = null;
        } else {
          ship.fuelProgress += 1.25 * (1 + .5 * this.state.upgrades.fuelPumps) * speedMult * dt;
          if (ship.fuelProgress >= ship.fuelWork) {
            ship.fuelProgress = ship.fuelWork;
            ship.fuelDone = true;
            this.state.refuels++;
            barge.state = "returning";
            barge.targetShipId = null;
            barge.targetBerthId = null;
            this.emitSound("fuelPump");
            this.addPopup(ship.x, 4.2, ship.z + 2.5, `Yakıt Tamam +${ship.fuelBonus} ₺`, "#FF9F1C");
          }
        }
      } else if (barge.state === "returning") {
        this.traffic.launch(barge, { ...FUEL_HOME, rotY: -Math.PI / 2 }, () => {
          barge.state = "idle";
        });
      }
    }

    // 7. Update Ships (Waiting timers, Unloading completion, Departure movement)

    for (const ship of this.state.ships) {
      if (ship.status === "calling") {
        ship.patienceLeft -= dt;
        if (ship.patienceLeft <= 0) {
          ship.status = "leaving_missed";
          this.state.missedCount += 1;
          this.state.reputation = Math.max(0, this.state.reputation - 1);
          this.emitSound("warning");
          this.notify(`${ship.name} cevap alamadan ayrıldı!`, "warn");
        }
      } else if (ship.status === "waiting_tug") {
        if (!ship.assignedTugId) {
          ship.patienceLeft -= dt;
          if (ship.patienceLeft <= 0) {
            ship.status = "leaving_missed";
            this.state.missedCount += 1;
            this.state.reputation = Math.max(0, this.state.reputation - 1);
            this.emitSound("warning");
            this.notify(`${ship.name} beklemekten vazgeçip ayrıldı (0 ₺)!`, "warn");
          }
        }
      } else if (ship.status === "unloading" || ship.status === "loading") {
        const cargoAllDone = ship.cargoDelivered === ship.cargoTotal;
        if (cargoAllDone) {
          const waitingForFuel = ship.wantsFuel && !ship.fuelDone && this.state.fuelBarge.unlocked;
          if (!waitingForFuel) {
            this._finishAndDepartShip(ship);
          } else {
            // Wait up to 9s for captain to send Fuel Barge (or finish fueling if barge already en route)
            if (ship.shipClass !== "naval" && this.state.fuelBarge.targetShipId !== ship.id) {
              ship.departureGrace += dt;
              if (ship.departureGrace >= 9.0) {
                this._finishAndDepartShip(ship);
              }
            }
          }
        }
      } else if (ship.status === "leaving_missed") {
        this.cancelReservation(ship);
        if (this.state.pendingTow?.shipId === ship.id || this.state.selection?.id === ship.id) this.clearSelection();
        this.traffic.withdraw(ship, () => {
          this.state.ships = this.state.ships.filter((item) => item !== ship);
        });
      }
    }

    // 8. Floating Popups
    for (const p of this.state.floatingPopups) {
      p.age += rawDt;
      p.y += rawDt * 1.4;
    }
    this.state.floatingPopups = this.state.floatingPopups.filter((p) => p.age < p.duration);
  }
}
