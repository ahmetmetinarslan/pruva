import {createInitialGameState} from '../src/game/GameState.js';
import {PortSimulation} from '../src/game/PortSimulation.js';
import assert from 'node:assert/strict';
import { freeStock, requestExport } from '../src/game/Freight.js';
import test from "node:test";

function scenario() {
  const state = createInitialGameState();
  state.mode = "playing";
  state.spawnTimer = Infinity;
  const sim = new PortSimulation(state);
  function tick(seconds) {
    for (let i=0; i<60*seconds; i++) {
      sim.update(1/60);
      assert(freeStock(state) >= 0);
      assert(state.freight.stock <= 8 + 4 * state.upgrades.depot);
    }
  }
  return {state,sim,tick};
}

test("Two outside trucks trigger a single empty ship and release stock on refusal",()=>{
  const {state,sim,tick} = scenario();
  tick(25);
  assert.equal(state.freight.stock,2);
  assert(!requestExport(sim));
  tick(50);
  assert.equal(state.freight.deliveries,2);
  assert.equal(state.ships.length,1);
  assert.equal(state.ships[0].cargoOnShip,0);
  assert.equal(freeStock(state),0);
  assert(!requestExport(sim));
  assert(sim.rejectCall(state.ships[0].id));
  assert.equal(freeStock(state),4);
  state.freight.auto=false;
  tick(190);
  assert.equal(state.ships.length,0);
  assert.equal(state.freight.stock,8);
  assert(requestExport(sim));
  assert.equal(freeStock(state),4);
  tick(115);
  assert.equal(freeStock(state),8);
});

for (const berth of [1,2,3,4,5,6,7,8,9,10]) test("Outbound cargo via berth "+berth,()=>{
  const {state,sim,tick} = scenario();
  state.cash = 15000;
  for(const id of ["berth4","berth5","east","east","east","east","east","secondTug","secondTug","secondTug"]) assert(sim.buyUpgrade(id));
  assert(!sim.buyUpgrade("east"));
  assert(!sim.buyUpgrade("secondTug"));
  const cash = state.cash;
  tick(73);
  const ship = state.ships[0];
  state.freight.auto = false;
  const id = "berth-"+berth;
  assert(sim.assignTugToShipAndBerth("tug-"+(1+berth%4),ship.id,id));
  tick(76);
  assert.equal(ship.status,"needs_mooring");
  for (const s of state.sailors.slice(0,2)) assert(sim.assignSailorToBerth(s.id,id));
  tick(45);
  assert.equal(ship.status,"loading");
  assert(!sim.assignEquipmentToBerth("excavator","excavator-1",id));
  assert(sim.assignEquipmentToBerth("truck","truck-1",id));
  tick(72);
  assert.equal(sim.getBerth(id).quayCargo,4);
  assert.equal(state.cash,cash);
  assert(sim.assignEquipmentToBerth("crane","crane-1",id));
  tick(145);
  assert.equal(ship.cargoOnShip,4);
  assert.equal(state.freight.exported,4);
  assert.equal(state.freight.received,state.freight.stock+4);
  assert.equal(state.cash,cash+740);
  assert.equal(state.ships.length,0);
});
