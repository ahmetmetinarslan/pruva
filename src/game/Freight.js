export const LOT = 4;
export const depotCapacity = state => 8 + 4 * state.upgrades.depot;
export const freeStock = state => state.freight.stock - state.ships.reduce(
  (sum, ship) => sum + (ship.reserved || 0), 0);

export function createFreight() {
  return { stock: 0, received: 0, exported: 0, deliveries: 0, nextTruck: 2,
    auto: true, retry: 0, truck: null };
}

// The trailer stays in the yard until its complete consignment fits.
export function advanceFreight(sim, dt) {
  const state = sim.state;
  const yard = state.freight;
  if (!yard.truck && state.elapsed >= yard.nextTruck && yard.stock < depotCapacity(state)) {
    yard.truck = { distance: 0, wait: 4, amount: 2, unloaded: false };
  }
  const truck = yard.truck;
  if (truck) {
    if (!truck.unloaded && truck.distance >= 146) {
      if (yard.stock + truck.amount <= depotCapacity(state)) truck.wait -= dt;
      if (truck.wait <= 0) {
        truck.unloaded = true;
        yard.stock += truck.amount;
        yard.received += truck.amount;
        yard.deliveries++;
        sim.addPopup(30, 5, -23, "+2 ihracat", "#fff2b1");
        sim.emitSound("cargoDrop");
      }
    } else {
      truck.distance += dt * (state.upgrades.depot ? 13 : 10);
      if (!truck.unloaded) truck.distance = Math.min(truck.distance, 146);
      if (truck.distance > 315) {
        yard.truck = null;
        yard.nextTruck = state.elapsed + (state.upgrades.depot ? 4 : 13);
      }
    }
  }
  if (yard.auto && state.elapsed >= yard.retry && freeStock(state) >= LOT) requestExport(sim);
}

export function requestExport(sim) {
  const state = sim.state;
  const yard = state.freight;
  if (freeStock(state) < LOT) return false;
  yard.retry = state.elapsed + 3;
  const count = state.ships.filter(ship => ship.exporting &&
    !["departing","leaving_missed","escorted_out"].includes(ship.status)).length;
  if (count >= 1 + state.upgrades.depot) return false;
  return sim.spawnNextShip(false, true);
}

// Once a truck collects a batch, keep its original destination even if
// the dispatcher gives it a different job before the truck reaches the quay.
export function haulExports(sim, truck, berth, move, speed, dt, bay) {
  const current = sim.getShip(truck.exportShipId);
  const ship = current || sim.getShip(berth?.shipId);
  if (!ship?.exporting) return false;
  const destination = sim.getBerth(ship.berthId);
  if (!current && !ship.reserved) {
    truck.state = "idle";
    truck.assignedBerthId = null;
    return true;
  }
  if (!current) {
    truck.state = "export_pickup";
    if (ship.status !== "loading" || !move(truck, bay.x, bay.z, 11.2 * speed, dt)) return true;
    const amount = Math.min(2, ship.reserved);
    sim.state.freight.stock -= amount;
    ship.reserved -= amount;
    truck.carrying = amount;
    truck.exportShipId = ship.id;
    truck.state = "export_delivery";
    return true;
  }
  const stop = destination.truckStopPos;
  if (truck.state === "export_delivery") {
    if (!move(truck, stop.x, stop.z, 10.5 * speed, dt)) return true;
    truck.state = "export_drop";
    truck.phaseTimer = .95 / speed;
  }
  truck.phaseTimer -= dt;
  if (truck.phaseTimer <= 0) {
    destination.quayCargo += truck.carrying;
    truck.carrying = 0;
    truck.exportShipId = null;
    truck.state = berth ? "to_berth" : "idle";
    sim.emitSound("cargoDrop");
  }
  return true;
}
