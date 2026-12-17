import test from "node:test";
import { MarineTraffic, ANCHORAGES } from "../src/game/MarineTraffic.js";
import assert from 'node:assert/strict';
import { createInitialGameState } from '../src/game/GameState.js';
import { PortSimulation } from '../src/game/PortSimulation.js';
import { hullsOverlap } from '../src/game/MarineTraffic.js';

test("Station purchase, reserved pier, mandatory refuel and escorted departure", () => {
  const s = createInitialGameState(), sim = new PortSimulation(s);
  s.mode = "playing";
  s.cash = 1000;
  s.spawnTimer = 999;
  assert(!sim.buyUpgrade("fuelPumps"));
  assert(sim.buyUpgrade("fuelStation"));
  assert(sim.buyUpgrade("fuelPumps"));
  const tick = seconds => {
    for (let i = 0; i < seconds*60; i++) {
      sim.update(1/60);
      const units = [...s.tugboats,...s.ships,s.fuelBarge];
      for (const [index, unit] of units.entries()) {
        for (const other of units.slice(index+1)) assert(!hullsOverlap(unit,other,.1));
      }
    }
  };
  assert(s.nextNavalAt >= 150);
  s.nextNavalAt = 8;
  s.freight.auto = false;
  tick(10);
  const ship = s.ships[0];
  assert.equal(ship.shipClass,"naval");
  assert(!sim.assignTugToShipAndBerth("tug-1",ship.id,"berth-1"));
  assert(sim.assignTugToShipAndBerth("tug-1",ship.id,"berth-5"));
  tick(40);
  assert.equal(ship.status,"needs_mooring");
  for (const sailor of s.sailors.slice(0,2)) assert(sim.assignSailorToBerth(sailor.id,ship.berthId));
  tick(34);
  assert.equal(ship.status,"unloading");
  assert(!sim.dispatchEarlyDeparture(ship.id));
  assert(sim.assignFuelBargeToShip(ship.id));
  tick(75);
  assert.equal(s.refuels,1);
  assert.equal(s.cash,860);
  assert.equal(s.servedCount,1);
  assert.equal(s.ships.length,0);
  assert.equal(s.tugboats[0].state,"idle");
});

test("All four tugs can manoeuvre with all other berths and anchorages full", () => {
  for (const outbound of [true,false]) {
    for (const origin of ANCHORAGES) {
      for (const index of [0,1,2,3]) {
        for (let i = 0; i < 8; i++) {
          const state = createInitialGameState();
          state.cash = 10000;
          const sim = new PortSimulation(state);
          for (const id of ["secondTug","secondTug","secondTug","berth4","berth5","east","east","east","fuelStation"]) {
            assert(sim.buyUpgrade(id));
          }
          const berth = state.berths[i];
          const tug = state.tugboats[index];
          tug.state = outbound ? "to_exit" : "to_ship";
          const ship = { shipClass: "container", radius: 8.2, id: "test",
            ...(outbound ? berth.shipPos : origin), rotY: outbound ? berth.shipRotY : Math.PI };
          state.ships = [ship,
            ...ANCHORAGES.filter(p => outbound || p !== origin).map(p => ({
              ...p, rotY: Math.PI, shipClass: "container" })),
            ...state.berths.filter(b => b !== berth).map(b => ({
              ...b.shipPos, rotY: b.shipRotY, shipClass: "container" })),
          ];
          const traffic = new MarineTraffic(state);
          traffic.dispatch(tug, ship, berth, () => {}, () => {});
          assert(traffic.routes.has(ship), JSON.stringify({outbound,origin,index,i}));
        }
      }
      if (outbound) break;
    }
  }
});

test("Crossing convoys yield and resume at double speed", () => {
  const state = createInitialGameState();
  const sim = new PortSimulation(state);
  state.mode = "playing";
  state.speedMultiplier = 2;
  state.cash = 1500;
  state.spawnTimer = Infinity;
  state.freight.auto = false;
  sim.buyUpgrade("secondTug");
  for (let i = 0; i < 2; i++) {
    const ship = {
      id: "container-" + i, shipClass: "container", status: "calling",
      ...ANCHORAGES[i ? 3 : 0], rotY: Math.PI, radius: 8.2,
      cargoTotal: 5, cargoOnShip: 5, cargoDelivered: 0, patienceLeft: 90
    };
    state.ships.push(ship);
    assert(sim.assignTugToShipAndBerth(state.tugboats[i].id, ship.id, i ? "berth-1" : "berth-3"));
  }
  let held = false;
  for (let frame = 0; frame < 3000; frame++) {
    sim.update(1/60);
    held ||= state.tugboats.some(tug => tug.trafficHold);
    const units = [...state.ships, ...state.tugboats];
    for (const [i, a] of units.entries()) {
      for (const b of units.slice(i+1)) assert(!hullsOverlap(a,b,.1));
    }
  }
  assert(held);
  assert(state.ships.every(ship => ship.status === "needs_mooring"));
  assert(state.tugboats.every(tug => tug.state === "idle"));
});
