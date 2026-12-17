// All courses use simulation seconds, metres and a clockwise bearing from +Z.
export const ANCHORAGES = [-13, 3, 25, 41].map((x) => ({ x, z: 60 }));
export const BUOYS = [[-30,44,"green"],[69,52,"red"],[8,72,"green"],[20,72,"red"]];
const markers = BUOYS.map(([x,z]) => ({x,z,length:.9,beam:.9,dx:0,dz:1}));
const EXIT_X = 14;
const SIDE = 8.8;
const SAMPLE = 1 / 30;
const hulls = {
  naval: [9, 2.65], coaster: [6.4, 2.42], bulk: [8.4, 2.95], container: [9.1, 3.05], tanker: [8.5, 2.9],
  tug: [4, 1.85], barge: [3.4, 1.75],
};

function footprint(unit, pose, gap) {
  const [length, beam] = hulls[unit.shipClass ?? (unit.id === "fuel-1" ? "barge" : "tug")];
  return { x: pose.x, z: pose.z, length: length * (unit.scale ?? 1) + gap, beam: beam * (unit.scale ?? 1) + gap,
    dx: Math.sin(pose.rotY), dz: Math.cos(pose.rotY) };
}

// Separating axes of the two oriented waterline rectangles, including clearance.
export function hullsOverlap(first, second, clearance = 0) {
  return intersects(footprint(first, first, clearance / 2), footprint(second, second, clearance / 2));
}

function intersects(a, b) {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const cos = Math.abs(a.dx * b.dx + a.dz * b.dz);
  const sin = Math.abs(a.dx * b.dz - a.dz * b.dx);
  return Math.abs(x*a.dx + z*a.dz) < a.length + cos*b.length + sin*b.beam &&
    Math.abs(x*a.dz - z*a.dx) < a.beam + cos*b.beam + sin*b.length &&
    Math.abs(x*b.dx + z*b.dz) < b.length + cos*a.length + sin*a.beam &&
    Math.abs(x*b.dz - z*b.dx) < b.beam + cos*a.beam + sin*a.length;
}

function angleDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function alongside(pose) {
  return { x: pose.x - SIDE * Math.cos(pose.rotY), z: pose.z + SIDE * Math.sin(pose.rotY), rotY: pose.rotY };
}

// A smooth stop at each change of manoeuvre. Limit peak speed and yaw independently.
function course(start, points, speed, yaw) {
  const legs = [];
  let from = { x: start.x, z: start.z, rotY: start.rotY };
  let duration = 0;
  for (const [x, z, rotY, limit = speed] of points) {
    const turn = angleDelta(from.rotY, rotY);
    const seconds = Math.max(1.5 * Math.hypot(x-from.x, z-from.z) / limit, 1.5 * Math.abs(turn) / yaw);
    if (seconds < .001) continue;
    legs.push({ from, x, z, turn, seconds, at: duration });
    duration += seconds;
    from = { x, z, rotY };
  }
  function pose(time) {
    const leg = legs.find((part) => time < part.at + part.seconds);
    if (!leg) return from;
    const t = Math.max(0, (time - leg.at) / leg.seconds);
    const blend = t*t*(3-2*t);
    return {
      x: leg.from.x + (leg.x-leg.from.x)*blend,
      z: leg.from.z + (leg.z-leg.from.z)*blend,
      rotY: leg.from.rotY + leg.turn*blend,
    };
  }
  return { duration, pose, plan: { start: pose(0), points, speed, yaw } };
}

function launchCourse(start, end) {
  // Keep harbour craft north of the anchorage and west of the finger pier.
  const points = [];
  const lane = start.x > 72 || end.x > 72 ? 34 : 25;
  const gate = (x) => x > 72 ? x : Math.max(-20, Math.min(46, x));
  if (start.z > 40) {
    points.push([gate(start.x), 32, Math.PI]);
  } else if (start.z >= 30) {
    points.push([start.x, 19, Math.PI]);
    if (lane === 34) points.push([39, 32, Math.PI/2]);
  } else if (start.z < 21) {
    points.push([start.x, lane, 0]);
  }
  if (end.z > 40) {
    points.push([gate(end.x), 32, end.rotY]);
  } else {
    points.push([end.x, lane, Math.PI]);
  }
  points.push([end.x, end.z, end.rotY]);
  // Turn onto the crossing leg, then slow and line up abeam of the target.
  const [entry, exit] = points;
  if (points.length === 3 && Math.abs(exit[0] - entry[0]) > 10) {
    const heading = Math.atan2(exit[0] - entry[0], exit[1] - entry[1]);
    points.splice(1, 0, [exit[0], exit[1], heading]);
    entry[2] = heading;
  }
  return course(start, points, 15, 2.5);
}

function towCourse(ship, berth, outbound) {
  const { x, z } = berth.shipPos;
  const angle = berth.shipRotY;
  const finger = berth.index === 5;
  const basinX = finger ? 44 : x;
  const basinZ = finger ? 30 : 21;
  const speed = 8.8 * 7.5 / ship.radius;
  if (berth.index >= 6) {
    // Cross the eastern pier only in the open fairway, clear of its tip.
    const fairway = [x, 35, angle];
    return course(ship, outbound ? [
      [x, 18, angle, 4.8], fairway, [49, 35, angle], [EXIT_X, 34, 0],
    ] : [
      [ship.x, 34, Math.PI], [49, 35, angle], fairway,
      [x, 18, angle], [x, z, angle, 4.8],
    ], speed, .56);
  }
  if (finger) {
    const gate = [x, 31, angle, 4.8];
    const turn = [basinX, 31, angle];
    return course(ship, outbound ? [gate, turn, [EXIT_X, 34, 0]] :
      [[ship.x, 32, Math.PI], turn, gate, [x,z,angle,4.8]], speed, .56);
  }
  if (outbound) {
    return course(ship, [
      [basinX, basinZ, angle, 4.8],
      [EXIT_X, 34, 0],
    ], speed, .56);
  }
  return course(ship, [
    [ship.x, 32, Math.PI],
    [basinX, basinZ, angle],
    [x, z, angle, 4.8],
  ], speed, .56);
}

function move(unit, pose, dt) {
  unit.speed = Math.hypot(unit.x - pose.x, unit.z - pose.z) / dt;
  unit.turnRate = angleDelta(unit.rotY, pose.rotY) / dt;
  Object.assign(unit, pose);
}

export class MarineTraffic {
  constructor(state) {
    this.state = state;
    this.routes = new Map();
  }

  // Reserve the full manoeuvre before committing. Both participants follow the
  // same clock, so the tug cannot lag behind and cut through a turning hull.
  reserve(tracks, duration, onFinish, onStep) {
    const { ships, tugboats, fuelBarge } = this.state;
    const others = [...ships, ...tugboats, ...(fuelBarge.unlocked ? [fuelBarge] : [])]
      .filter((unit) => !tracks.has(unit));
    let horizon = duration;
    for (const route of this.routes.values()) horizon = Math.max(horizon, route.duration - route.time);
    const obstacles = others.map((unit) => {
      const route = this.routes.get(unit);
      if (!route) {
        const fixed = footprint(unit, unit, .5);
        return () => fixed;
      }
      const pose = route.tracks.get(unit);
      return (t) => footprint(unit, pose(route.time + t), .5);
    });
    for (let t = 0; t <= horizon + SAMPLE; t += SAMPLE) {
      let previous;
      for (const [unit, pose] of tracks) {
        const box = footprint(unit, pose(t), .5);
        if (markers.some(marker => intersects(marker,box))) return false;
        if (previous && intersects(previous, box)) return false;
        previous = box;
        if (obstacles.some((other) => intersects(box, other(t)))) return false;
      }
    }
    return this.install(tracks, duration, 0, onFinish, onStep);
  }

  install(tracks, duration, time, onFinish, onStep) {
    const route = { tracks, duration, time, onFinish, onStep };
    for (const unit of tracks.keys()) {
      this.routes.set(unit, route);
      unit.trafficHold = false;
    }
    return true;
  }

  advance(dt) {
    for (const route of new Set(this.routes.values())) {
      route.time = Math.min(route.duration, route.time + dt);
      for (const [unit, pose] of route.tracks) move(unit, pose(route.time), dt);
      route.onStep?.(route.time);
      if (route.time < route.duration || this.routes.get(route.tracks.keys().next().value) !== route) continue;
      for (const unit of route.tracks.keys()) {
        this.routes.delete(unit);
        unit.speed = unit.turnRate = 0;
      }
      route.onFinish();
    }
  }

  schedule(unit, path, onFinish) {
    if (this.routes.has(unit) || this.state.elapsed < unit.retryAt) return;
    if (!this.reserve(new Map([[unit, path.pose]]), path.duration, onFinish)) this.hold(unit);
    else this.routes.get(unit).plan = { unitId: unit.id, ...path.plan };
  }

  hold(unit) {
    unit.trafficHold = true;
    unit.retryAt = this.state.elapsed + .5;
  }

  launch(unit, target, done) {
    if (this.routes.has(unit) || this.state.elapsed < unit.retryAt) return;
    this.schedule(unit, launchCourse(unit, target), done);
  }

  withdraw(ship, done) {
    if (this.routes.has(ship) || this.state.elapsed < ship.retryAt) return;
    const x = ship.anchorPos.x;
    this.schedule(ship, course(ship, [[x, 80, Math.PI], [x, 87, 0], [x, 109, 0]], 8, .65), done);
    const route = this.routes.get(ship);
    if (route) route.plan.withdraw = true;
  }

  arrive(ship) {
    const { x, z } = ship.anchorPos;
    const path = course(ship, [[x, z, Math.PI]], 4, .6);
    if (!this.reserve(new Map([[ship, path.pose]]), path.duration, () => {})) return false;
    this.routes.get(ship).plan = { unitId: ship.id, ...path.plan };
    return true;
  }

  snapshot() {
    return Array.from(new Set(this.routes.values()), ({ plan, time }) => ({ ...plan, time }));
  }

  restoreSingle(unit, plan, done) {
    const path = course(plan.start, plan.points, plan.speed, plan.yaw);
    this.install(new Map([[unit, path.pose]]), path.duration, plan.time, done);
    this.routes.get(unit).plan = plan;
  }

  dispatch(tug, ship, berth, connected, released, saved) {
    if ((this.routes.has(tug) && !this.routes.get(tug).plan?.reposition) || this.routes.has(ship) || this.state.elapsed < tug.retryAt) return;
    const outbound = saved?.outbound ?? (tug.state === "to_exit");
    const startShip = saved ? { ...ship, ...saved.shipStart } : ship;
    const approach = launchCourse(saved?.tugStart ?? tug, alongside(startShip));
    const tow = towCourse(startShip, berth, outbound);
    const releaseTime = approach.duration + tow.duration;
    const end = tow.pose(tow.duration);
    const home = launchCourse(alongside(end), { ...tug.standbyPos, rotY: Math.PI });
    const exit = outbound && course(end, [[EXIT_X, 99, 0]], 10, .6);
    const shipPose = (t) => outbound && t > releaseTime ? exit.pose(t-releaseTime) : tow.pose(t-approach.duration);
    const tugPose = (t) => {
      if (t < approach.duration) return approach.pose(t);
      if (t < releaseTime) return alongside(shipPose(t));
      return home.pose(t-releaseTime);
    };
    const tracks = new Map([[ship, shipPose], [tug, tugPose]]);
    const duration = releaseTime + Math.max(home.duration, exit ? exit.duration : 0);
    let joined = saved ? saved.time >= approach.duration : false;
    let detached = saved ? saved.time >= releaseTime : false;
    const finish = () => {
      tug.state = "idle";
      if (outbound) this.state.ships = this.state.ships.filter((item) => item !== ship);
    };
    const step = (t) => {
      if (!joined && t >= approach.duration) {
        joined = true;
        connected();
      }
      if (!detached && t >= releaseTime) {
        detached = true;
        released();
        // The original reservation already covers both independent tracks.
        // A subsequent order can replace the tug track once its route clears.
        this.routes.delete(ship);
        this.routes.delete(tug);
        const elapsed = Math.max(0, t-releaseTime);
        this.install(new Map([[tug, home.pose]]), home.duration, elapsed, () => {});
        this.routes.get(tug).plan = {unitId:tug.id, ...home.plan, reposition:true};
        if (outbound) {
          this.install(new Map([[ship,exit.pose]]), exit.duration, elapsed, () => {
            this.state.ships = this.state.ships.filter(s => s !== ship);
          });
          this.routes.get(ship).plan = {unitId:ship.id,...exit.plan,withdraw:true};
        }
      }
    };
    const ok = saved ? this.install(tracks, duration, saved.time, finish, step)
      : this.reserve(tracks, duration, finish, step);
    if (!ok) this.hold(tug);
    else this.routes.get(tug).plan = {
      tugId: tug.id, shipId: ship.id, berthId: berth.id, outbound,
      tugStart: approach.pose(0), shipStart: tow.pose(0),
    };
  }
}
