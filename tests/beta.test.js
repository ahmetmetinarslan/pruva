import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState} from '../src/game/GameState.js';
import {PortSimulation} from '../src/game/PortSimulation.js';

test('Chiefs handle export and tug takes a second order during repositioning',()=>{
  const s=createInitialGameState(), sim=new PortSimulation(s);
  s.cash=5000; s.mode='playing'; s.spawnTimer=Infinity;
  for(const id of ['crewChief','truckChief','craneChief']) assert(sim.buyUpgrade(id));
  const tick=n=>{for(let i=0;i<n*60;i++)sim.update(1/60)};
  tick(75);
  const first=s.ships[0];
  assert(sim.assignTugToShipAndBerth('tug-1',first.id,'berth-2'));
  sim.spawnNextShip();
  const second=s.ships[1];
  for(let i=0;i<3600 && !first.berthId;i++)sim.update(1/60);
  assert(sim.traffic.routes.get(s.tugboats[0]).plan.reposition);
  assert(sim.assignTugToShipAndBerth('tug-1',second.id,'berth-1'));
  tick(170);
  assert.equal(s.freight.exported,4);
  assert(s.servedCount>=2);
});
