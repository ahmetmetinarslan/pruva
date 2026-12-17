import { LOT, depotCapacity, freeStock, requestExport } from "./game/Freight.js";
import { createInitialGameState, UPGRADE_CATALOG } from "./game/GameState.js";
import { PortSimulation } from "./game/PortSimulation.js";
import { AudioSystem } from "./audio/AudioSystem.js";
import { createHarborView, getUnits } from "./world/HarborView.js";

const canvas = document.querySelector("#game-canvas");
const root = document.querySelector("#ui-root");
const money = new Intl.NumberFormat("tr-TR");
const formatCash = (value) => money.format(value) + " ₺";
const keysDown = new Set();
const shipStatuses = {
  calling: "Telsiz çağrısı",
  waiting_tug: "Römorkör bekliyor",
  towing_in: "Rıhtıma çekiliyor",
  needs_mooring: "Halat bekliyor",
  unloading: "Yük boşaltılıyor",
  loading: "İhracat yükleniyor",
  waiting_exit: "Çıkış sırası",
  awaiting_escort: "Römorkör geliyor",
  escorted_out: "Römorkör eşliğinde çıkıyor",
  departing: "Limandan ayrılıyor",
  leaving_missed: "Geri dönüyor",
};

root.innerHTML = `
  <div id="world-labels" class="world-labels"></div>
  <div id="hud" class="hud" hidden>
    <header class="topline">
      <div class="watch">
        <div class="dial" id="dial" title="Vardiya saati"><span id="day">1</span></div>
        <div><strong id="cash"></strong><div class="reputation" id="reputation"></div></div>
      </div>
      <nav class="tools" aria-label="Liman kontrolleri">
        <button data-action="speed" id="speed" title="Simülasyon hızı">1×</button>
        <button data-action="audio" id="audio">Ses açık</button>
        <button data-action="pause">Duraklat</button>
        <button class="blueprint" data-action="upgrades" aria-expanded="false">Liman planı</button>
      </nav>
    </header>
    <aside class="radio">
      <h2>Telsiz <span id="call-count"></span></h2>
      <div id="radio-calls"></div>
    </aside>
    <aside class="trade" id="trade">
      <div class="trade-heading"><strong>İhracat</strong><span id="stock"></span></div>
      <div id="stock-bar"></div>
      <p id="shipment"></p>
      <div class="trade-actions">
        <button data-action="auto" id="auto"></button>
        <button data-action="charter" id="charter">Gemi çağır</button>
      </div>
      <nav class="zones" aria-label="Kamera konumları">
        <button data-action="zone" data-id="west">Liman</button>
        <button data-action="zone" data-id="freight">Tır sahası</button>
        <button data-action="zone" data-id="east" id="east" hidden>Doğu</button>
      </nav>
    </aside>
    <aside id="upgrades" class="upgrades" hidden></aside>
    <footer class="command">
      <div class="prompt" id="prompt"></div>
      <div class="fleet" id="fleet" aria-label="Filo ve ekip"></div>
      <div class="record" id="record"></div>
    </footer>
  </div>
  <section class="screen title-screen" id="title-screen" aria-labelledby="game-title">
    <article class="title-card">
      <span class="compass" aria-hidden="true"></span>
      <p class="kicker">Pruva Beta · Ege kıyıları</p>
      <h1 id="game-title">Pruva</h1>
      <p class="intro">Telsizi dinle, gemileri yanaştır ve küçük bir Ege limanını büyüt.</p>
      <button id="start-btn" class="primary" data-action="start" disabled>Yükleniyor…</button>
      <details class="handbook">
        <summary>Kaptan rehberi</summary>
        <ol>
          <li>Çağrıyı kabul et ve işaretli rıhtımı seç. Römorkör yolu açılınca hareket eder.</li>
          <li>Turkuaz noktalar giriş, altın renkli noktalar çıkış rotasını gösterir.</li>
          <li>Her denizciyi ayrı seçip rıhtıma gönder. Sonra vinç veya kepçe ile kamyon ata.</li>
          <li>Her tır iki birim getirir. Dört birim hazır olduğunda liman boş gemi çağırır. İhracatta önce kamyon, ardından vinç ata.</li>
          <li>Doğu terminalini 4. ve 5. rıhtımlardan sonra genişlet. Liman, Tır sahası ve Doğu düğmeleriyle kamerayı taşı.</li>
          <li>Liman planından ikmal iskelesini aç. Askerî gemileri 5. rıhtıma al ve yakıt barjını gönder.</li>
        </ol>
      </details>
      <button hidden id="resume" class="text-button" data-action="resume">Kayıtlı limana dön</button>
      <div class="controls-copy"><span>Sol tık · seç ve emir ver</span><span>Sağ sürükle · kamerayı kaydır</span><span>Tekerlek · yakınlaş</span></div>
      <p id="load-error" role="alert" hidden></p>
    </article>
  </section>
  <section class="screen pause-screen" id="pause-screen" aria-labelledby="pause-title" hidden>
    <article class="title-card">
      <h2 id="pause-title">Vardiya duraklatıldı</h2>
      <button class="primary" data-action="pause">Devam et</button>
      <button class="text-button" data-action="camera">Kamerayı sıfırla</button>
    </article>
  </section>`;

const ui = Object.fromEntries([...root.querySelectorAll("[id]")].map((element) => [element.id, element]));
const audio = new AudioSystem();
const sound = {
  radioCall: "playRadioCall", horn: "playHorn", orderConfirm: "playOrderConfirm",
  select: "playSelect", ropeTie: "playRopeTie", cargoDrop: "playCargoDrop",
  fuelPump: "playFuelPump", cashEarned: "playCashEarned", warning: "playWarning",
};
let warning = false;
let state = createInitialGameState();
const events = {
  onSound: (event, arg) => audio[sound[event]]?.(arg),
  onBanner: (_text, kind) => { warning = kind === "warn"; },
};
let sim = new PortSimulation(state, events);
let nextSave = 10;
const saveKey = "pruva-beta-v1";
function savePort() {
  if (state.mode === "title") return;
  try { localStorage.setItem(saveKey, sim.save()); } catch {}
}
window.addEventListener("pagehide", savePort);

function updateMarkup(element, markup) {
  if (element.renderedMarkup === markup) return;
  element.renderedMarkup = markup;
  const focused = element.contains(document.activeElement) ? document.activeElement : null;
  const action = focused?.dataset.action;
  const id = focused?.dataset.id;
  element.innerHTML = markup;
  if (action) {
    [...element.querySelectorAll("[data-action]")].find((button) =>
      button.dataset.action === action && button.dataset.id === id)?.focus({ preventScroll: true });
  }
}

function handleOrder(kind, id) {
  sim.handleWorldClick(kind, id);
}

function berthTask(ship) {
  if (!ship) return null;
  const id = ship.berthId;
  if (ship.status === "needs_mooring") {
    const count = state.sailors.filter((unit) => unit.targetShipId === ship.id).length;
    if (count < ship.requiredSailors) return { kind: "sailor", label: "Denizci " + count + "/" + ship.requiredSailors };
    return { label: "Halat %" + Math.floor(100 * ship.moorProgress / ship.moorWork) };
  }
  if (ship.status === "waiting_exit") return { label: "Çıkış sırası" };
  if (ship.status === "awaiting_escort") return { label: "Eskort geliyor" };
  const assigned = (unit) => unit.assignedBerthId === id;
  if (ship.status === "loading") {
    if (ship.reserved && !state.trucks.some(assigned)) return { kind: "truck", label: "Yük getir" };
    if (!state.cranes.some(assigned)) return { kind: "crane", label: "Vinçle yükle" };
    return { label: "Yüklendi " + ship.cargoOnShip + "/" + ship.cargoTotal };
  }
  if (ship.status !== "unloading") return null;
  if (ship.cargoOnShip && !state.cranes.some(assigned) && !state.excavators.some(assigned)) {
    return ship.cargoType === "bulk" ? { kind: "excavator", label: "Kepçe gönder" } :
      { kind: "crane", label: "Vinç gönder" };
  }
  if ((ship.cargoOnShip || sim.getBerth(id).quayCargo) && !state.trucks.some(assigned)) {
    return { kind: "truck", label: "Kamyon gönder" };
  }
  if (ship.wantsFuel && state.fuelBarge.unlocked && !ship.fuelDone) {
    if (state.fuelBarge.targetShipId !== ship.id) {
      const timer = ship.cargoDelivered === ship.cargoTotal && ship.shipClass !== "naval"
        ? " · " + Math.ceil(9-ship.departureGrace) + " sn" : "";
      return { kind: "fuelBarge", label: "Yakıt +" + ship.fuelBonus + " ₺" + timer };
    }
    if (state.fuelBarge.trafficHold) return { label: "Barj sıra bekliyor" };
    if (state.fuelBarge.state === "to_ship") return { label: "Barj geliyor" };
    return { label: "İkmal %" + Math.floor(100 * ship.fuelProgress / ship.fuelWork) };
  }
  return { label: "Antrepo " + ship.cargoDelivered + "/" + ship.cargoTotal };
}

function guidance() {
  const selected = state.selection;
  const vessel = selected?.kind === "ship" && sim.getShip(selected.id);
  const calls = state.ships.filter((ship) => ["calling", "waiting_tug"].includes(ship.status) && !ship.assignedTugId);
  const incoming = state.pendingTow ? sim.getShip(state.pendingTow.shipId) : vessel;
  const free = state.berths.filter((b) => sim.isBerthFreeForTow(b, incoming));
  const tug = state.tugboats.find((unit) => unit.state === "idle");
  const units = getUnits(state);
  if (state.pendingTow || calls.includes(vessel)) {
    if (!state.pendingTow && !tug) return { text: "Römorkör görevde. Dönüşünü bekle veya başka birim seç." };
    if (incoming?.shipClass === "naval") return {
      text: free.length ? "İkmal için doğudaki 5. rıhtıma tıkla." : "5. rıhtımın boşalmasını bekle.",
      targets: free.map((b) => b.id),
    };
    return { text: free.length ? "Gemiyi yanaştırmak için turkuaz rıhtımlardan birine tıkla." : "Tüm rıhtımlar dolu. Önce bir gemiyi uğurla.",
      targets: free.map((b) => b.id) };
  }
  const jobs = state.berths.filter((b) => b.shipId).map((berth) => {
    const ship = sim.getShip(berth.shipId);
    return { berth, ship, task: berthTask(ship) };
  });
  const unit = units.find(([item]) => item.id === selected?.id)?.[0];
  if (unit && selected.kind === "tug") {
    if (unit.state !== "idle") return { text: unit.label + " görevde. Başka birim seç veya Esc ile bırak." };
    const exits = jobs.filter(({ship}) => ship.status === "waiting_exit");
    if (exits.length && unit.state === "idle") return { text: "Uğurlamak için geminin rıhtımına tıkla.", targets: exits.map(({berth}) => berth.id) };
    return { text: calls.length ? "Telsizdeki gemiye veya denizdeki işaretine tıkla." : "Yeni bir çağrı bekle.",
      calls: true };
  }
  if (unit) {
    const valid = jobs.filter(({ ship }) => {
      if (selected.kind === "sailor") return ship.status === "needs_mooring";
      if (selected.kind === "fuelBarge") return ship.wantsFuel && !ship.fuelDone && ["needs_mooring","unloading"].includes(ship.status);
      if (selected.kind === "excavator" && ship.exporting) return false;
      return ship.cargoTotal > 0 && ["unloading","loading","needs_mooring"].includes(ship.status);
    });
    return { text: unit.label + (valid.length ? " seçildi. Hedef rıhtımın işaretine tıkla." : " için uygun gemi yok. Esc ile seçimi bırak."),
      targets: valid.map(({ berth }) => berth.id) };
  }
  for (const { berth, ship, task } of jobs) {
    if (task?.label === "Çıkış sırası" && tug) return { unit: tug.id, text: ship.name + " hazır. Römorkörü seç veya otomatik çıkışı bekle." };
    if (!task?.kind) continue;
    const available = units.find(([item, kind]) => kind === task.kind && item.state === "idle");
    if (available) return { text: berth.label + " • Önce " + available[0].label + " düğmesine, sonra rıhtıma tıkla.", unit: available[0].id };
  }
  const held = [...state.tugboats, state.fuelBarge].find((item) => item.trafficHold);
  if (held) return { text: held.label + " • Geçiş yolu dolu. Yol açılınca hareket edecek." };
  const escort = state.ships.find((ship) => ["escorted_out","awaiting_escort"].includes(ship.status));
  if (escort) return { text: escort.name + " • " + shipStatuses[escort.status] };
  if (calls.length && free.length && tug) return { calls: true, text: "Telsizden bir çağrı kabul et veya önce römorkörü seç." };
  const underway = state.ships.find((ship) => ship.assignedTugId);
  if (underway) return { text: underway.name + " • " + (underway.status === "waiting_tug" ? "Römorkör yolda" : shipStatuses[underway.status]) };
  if (jobs.length) return { text: jobs[0].ship.name + " • " + jobs[0].task?.label };
  return { text: "Telsizi izle. Çağrı gelince süreye ve kazanca göre gemi seç." };
}

function renderHud(guide) {
  ui.hud.hidden = state.mode === "title";
  ui.hud.inert = state.mode !== "playing";
  ui["title-screen"].hidden = state.mode !== "title";
  ui["pause-screen"].hidden = state.mode !== "paused";
  if (state.mode === "title") return;

  const yard = state.freight;
  const available = freeStock(state);
  const capacity = depotCapacity(state);
  ui.trade.hidden = !ui.upgrades.hidden;
  ui.stock.textContent = yard.stock + "/" + capacity;
  updateMarkup(ui["stock-bar"], Array.from({length:capacity}, (_,i) =>
    '<i class="' + (i < yard.stock - available ? "reserved" : i < yard.stock ? "ready" : "") + '"></i>').join(""));
  const orders = state.ships.filter(ship => ship.exporting && !["leaving_missed","departing","escorted_out"].includes(ship.status));
  const truck = yard.truck;
  const freightStatus = yard.stock === capacity ? "Depo dolu" :
    truck && !truck.unloaded ? (truck.distance >= 146 ? "Tır boşaltılıyor" : "Tır yolda") : "Tır bekleniyor";
  ui.shipment.textContent = freightStatus + " · " + available + " hazır" +
    (orders.length ? " · " + orders.length + " sefer" : " · " + LOT + " gerekli");
  ui.auto.textContent = yard.auto ? "Otomatik" : "Elle çağır";
  ui.auto.setAttribute("aria-pressed", String(yard.auto));
  ui.auto.title = "Dört birimde otomatik gemi çağrısını aç veya kapat";
  ui.charter.disabled = available < LOT || orders.length >= 1 + state.upgrades.depot;
  ui.east.hidden = !state.upgrades.east;
  ui.cash.textContent = formatCash(state.cash);
  ui.day.textContent = state.day;
  ui.dial.style.setProperty("--hand", state.shiftTime * 3 + "deg");
  const stars = Math.round(state.reputation);
  ui.reputation.textContent = "★".repeat(stars) + "☆".repeat(5 - stars);
  ui.reputation.setAttribute("aria-label", "İtibar " + state.reputation.toFixed(1) + "/5");
  ui.speed.textContent = state.speedMultiplier + "×";
  ui.audio.textContent = audio.muted ? "Ses kapalı" : "Ses açık";
  ui.record.textContent = state.servedCount + " tamamlandı  ·  " + state.missedCount + " kaçırıldı  ·  " + yard.exported + " ihraç edildi";
  ui.prompt.textContent = state.statusBanner && warning ? state.statusBanner : guide.text;
  ui.prompt.classList.toggle("warning", Boolean(state.statusBanner && warning));

  const calls = state.ships.filter((ship) =>
    ship.status === "calling" || (ship.status === "waiting_tug" && !ship.assignedTugId));
  ui["call-count"].textContent = calls.length || "";
  updateMarkup(ui["radio-calls"], calls.length ? calls.map((ship) => `
    <article class="ticket ${ship.shipClass === "naval" ? "special" : ship.exporting ? "export" : ""}" data-ship="${ship.id}" aria-label="${ship.name}">
      <div class="ticket-heading"><strong>${ship.name}</strong><span>${formatCash(ship.baseReward)}</span></div>
      <div class="manifest">${ship.flag} · ${ship.shipClass === "naval" ? ship.classLabel + " • Rıhtım 5" : ship.exporting ? "İhracat · Boş gemi • " + ship.cargoTotal + " yükle" : ship.classLabel + " · " + ship.cargoTotal + " indir"}
        ${ship.wantsFuel ? "<div>İkmal +" + formatCash(ship.fuelBonus) + "</div>" : ""}</div>
      <div class="patience"><span></span></div>
      <div class="ticket-actions">
        <button data-action="call" data-id="${ship.id}">${ship.status === "calling" ? "Kabul et" : "Gemi seç"}</button>
        <button data-action="reject" data-id="${ship.id}" aria-label="${ship.name} çağrısını geri çevir" title="Geri çevir">×</button>
        <output></output>
      </div>
    </article>`).join("") : '<p class="standby">Çağrı bekleniyor</p>');
  for (const [index, ship] of calls.entries()) {
    const ticket = ui["radio-calls"].children[index];
    ticket.querySelector(".patience span").style.width = 100 * ship.patienceLeft / ship.patienceMax + "%";
    ticket.querySelector("output").textContent = Math.ceil(ship.patienceLeft) + " sn";
    ticket.querySelector("button").classList.toggle("suggested", Boolean(guide.calls));
    ticket.classList.toggle("urgent", ship.patienceLeft < 12);
  }

  updateMarkup(ui.fleet, getUnits(state).map(([unit, kind, model]) => `
    <button data-action="unit" data-id="${unit.id}" data-kind="${kind}"
      class="unit ${kind} ${unit.state === "idle" ? "" : "busy"}" title="${unit.label}"
      aria-label="${unit.label}" aria-pressed="${state.selection?.id === unit.id}">
      <span class="portrait" style="background-image:var(--${model})" aria-hidden="true"></span><small>${unit.label}</small>
    </button>`).join(""));

  for (const button of ui.fleet.children) {
    button.classList.toggle("suggested", button.dataset.id === guide.unit);
  }

  if (!ui.upgrades.hidden) {
    updateMarkup(ui.upgrades, `<h2>Liman planı</h2><p class="port-stats">${state.berths.filter(b=>b.unlocked).length} ticari rıhtım · ${state.refuels} ikmal · ${formatCash(state.cash)}</p>` + UPGRADE_CATALOG.map((item) => {
      const level = state.upgrades[item.id];
      const locked = !sim.canBuild(item);
      const maxed = level === item.maxLevel;
      const cost = item.cost;
      return `<div class="upgrade">
        <div><strong>${item.name}${item.maxLevel > 1 ? " · " + level + "/" + item.maxLevel : ""}</strong><p>${item.desc}</p></div>
        <button data-action="buy" data-id="${item.id}" ${locked || maxed || state.cash < cost ? "disabled" : ""}
          aria-label="${item.name} satın al">${locked ? "Kilitli" : maxed ? "Alındı" : formatCash(cost)}</button>
      </div>`;
    }).join(""));
  }
}

function renderWorld(view, guide) {
  const waiting = state.ships.filter((ship) => ["calling","waiting_tug"].includes(ship.status) && !ship.assignedTugId);
  updateMarkup(ui["world-labels"], state.mode !== "playing" ? "" : state.berths.map((berth) =>
    `<button class="berth-label" data-action="berth" data-id="${berth.id}"><strong>${berth.label}</strong><small></small></button>`
  ).join("") + waiting.map((ship) =>
    `<button class="ship-tag" data-action="ship" data-id="${ship.id}">${ship.name}</button>`
  ).join("") + state.floatingPopups.map(() => '<span class="popup"></span>').join(""));
  if (state.mode !== "playing") return;

  for (const [index, berth] of state.berths.entries()) {
    const label = ui["world-labels"].children[index];
    const ship = sim.getShip(berth.shipId);
    const station = berth.index === 5 && state.fuelBarge.unlocked;
    const open = berth.unlocked || station;
    const free = sim.isBerthFreeForTow(berth);
    const reserved = station && !free && sim.isBerthFreeForTow(berth, { shipClass: "naval" });
    const destination = guide.targets?.includes(berth.id);
    const task = berthTask(ship);
    const detail = destination ? "Buraya gönder" : task?.label ?? (!open ? "Kilitli" : reserved ? "İkmal" : free ? "Boş" : "Manevra");
    label.disabled = !open;
    label.classList.toggle("working", Boolean(task && !task.kind));
    label.classList.toggle("request", Boolean(task?.kind));
    const point = view.project(berth.shipPos.x, 1.1, berth.shipPos.z + (index === 4 ? 4 : 7));
    label.hidden = !point.visible;
    label.style.left = point.x + "px";
    label.style.top = point.y + "px";
    label.dataset.state = !open ? "locked" : free ? "free" : "busy";
    label.classList.toggle("destination", Boolean(destination));
    label.querySelector("small").textContent = detail;
  }
  for (const [index, ship] of waiting.entries()) {
    const tag = ui["world-labels"].children[state.berths.length + index];
    const point = view.project(ship.x, 6, ship.z - ship.radius);
    tag.hidden = !point.visible || point.y > innerHeight - 130;
    tag.style.left = point.x + "px";
    tag.style.top = point.y + "px";
    tag.classList.toggle("suggested", Boolean(guide.calls));
  }
  for (const [index, popup] of state.floatingPopups.entries()) {
    const label = ui["world-labels"].children[state.berths.length + waiting.length + index];
    const point = view.project(popup.x, popup.y, popup.z);
    label.hidden = !point.visible;
    label.style.left = point.x + "px";
    label.style.top = point.y + "px";
    label.style.color = popup.color;
    label.style.opacity = 1 - popup.age / popup.duration;
    label.textContent = popup.text;
  }
}

window.render_game_to_text = () => JSON.stringify({
  coordinates: "world units in metres; +x east, +z offshore, +y up",
  mode: state.mode, day: state.day, elapsed: state.elapsed, cash: state.cash,
  reputation: state.reputation, served: state.servedCount, missed: state.missedCount,
  guide: guidance(), selection: state.selection, pendingTow: state.pendingTow, banner: state.statusBanner,
  freight: { ...state.freight, available: freeStock(state) },
  upgrades: state.upgrades, refuels: state.refuels,
  ships: state.ships.map((ship) => ({
    id: ship.id, exporting: ship.exporting, aboard: ship.cargoOnShip, reserved: ship.reserved, scale: ship.scale, flag: ship.flag, heading: ship.rotY, speed: ship.speed, name: ship.name, class: ship.shipClass, status: ship.status, berth: ship.berthId,
    patience: Math.ceil(ship.patienceLeft), x: ship.x, z: ship.z, wantsFuel: ship.wantsFuel,
    sailors: ship.requiredSailors, cargo: ship.cargoTotal, delivered: ship.cargoDelivered,
  })),
  berths: state.berths.map(({ id, unlocked, shipId, quayCargo }) => ({ id, unlocked, shipId, quayCargo })),
  units: getUnits(state).map(([{ id, x, z, state: activity, trafficHold, rotY }, kind]) => ({ id, kind, x, z, activity, trafficHold, heading: rotY })),
});

function startGame(view) {
  let manualTime = false;
  let accumulator = 0;
  let clock = 0;
  const step = 1 / 60;
  const togglePause = () => {
    if (state.mode !== "title") state.mode = state.mode === "paused" ? "playing" : "paused";
  };

  function update(dt) {
    view.updateCamera(dt, keysDown);
    clock += dt;
    accumulator += dt;
    while (accumulator + 1e-8 >= step) {
      sim.update(step);
      if (state.elapsed >= nextSave) {
        savePort();
        nextSave = state.elapsed + 10;
      }
      audio.update(step);
      accumulator -= step;
    }
  }

  function render() {
    view.draw(state, state.mode === "title" ? clock : state.elapsed, sim.traffic);
    const guide = guidance();
    renderWorld(view, guide);
    renderHud(guide);
  }

  window.advanceTime = (milliseconds) => {
    if (!Number.isFinite(milliseconds) || milliseconds < 0) return;
    manualTime = true;
    update(milliseconds / 1000);
    render();
  };

  root.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, id, kind } = button.dataset;
    warning = false;
    switch (action) {
      case "resume":
        try {
          sim = PortSimulation.resume(localStorage.getItem(saveKey), events);
          state = sim.state;
          nextSave = state.elapsed + 10;
          audio.unlock();
        } catch { ui.resume.textContent = "Kayıt okunamadı"; }
        break;
      case "start":
        audio.unlock();
        state.mode = "playing";
        break;
      case "pause":
        togglePause();
        break;
      case "camera":
        view.resetCamera();
        break;
      case "audio":
        audio.toggleMute();
        break;
      case "speed":
        state.speedMultiplier = state.speedMultiplier === 1 ? 2 : 1;
        break;
      case "upgrades":
        ui.upgrades.hidden = !ui.upgrades.hidden;
        button.setAttribute("aria-expanded", String(!ui.upgrades.hidden));
        break;
    }
    if (state.mode === "playing") {
      if (action === "unit") handleOrder(kind, id);
      if (action === "berth") handleOrder("berth", id);
      if (action === "call" || action === "ship") {
        if (state.selection?.kind !== "tug") sim.clearSelection();
        handleOrder("ship", id);
      }
      if (action === "reject") sim.rejectCall(id);
      if (action === "zone") view.focusPort(id, state.upgrades.east);
      if (action === "auto") state.freight.auto = !state.freight.auto;
      if (action === "charter" && !requestExport(sim)) sim.notify("Demir yeri dolu. Biraz sonra tekrar dene.", "warn");
      if (action === "buy" && sim.buyUpgrade(id) && id === "east") {
        view.focusPort("east", state.upgrades.east);
        ui.upgrades.hidden = true;
        root.querySelector('[data-action="upgrades"]').setAttribute("aria-expanded", "false");
      }
    }
    render();
  });

  let pointer;
  canvas.addEventListener("pointerdown", (event) => {
    pointer = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (state.mode !== "playing" || !pointer || event.button === 1 ||
      Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 5) return;
    const target = view.pick(event);
    if (target) handleOrder(target.kind, target.id);
    else if (event.button === 0) sim.clearSelection();
    render();
  });

  window.addEventListener("keydown", (event) => {
    if (event.code.startsWith("Arrow")) event.preventDefault();
    keysDown.add(event.code);
    if (event.repeat) return;
    if (event.code === "Space" && state.mode !== "title") {
      event.preventDefault();
      togglePause();
    }
    if (event.code === "Escape") {
      sim.clearSelection();
      ui.upgrades.hidden = true;
      root.querySelector('[data-action="upgrades"]').setAttribute("aria-expanded", "false");
    }
    if (event.code === "KeyF") {
      const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
      request?.catch(() => {});
    }
    if (manualTime) render();
  });
  window.addEventListener("keyup", (event) => keysDown.delete(event.code));
  window.addEventListener("blur", () => keysDown.clear());

  try { ui.resume.hidden = !localStorage.getItem(saveKey); } catch {}
  ui["start-btn"].disabled = false;
  ui["start-btn"].textContent = "Vardiyaya başla";
  render();
  let last = performance.now();
  function frame(now) {
    if (!manualTime) {
      update(Math.max(0, Math.min(0.1, (now - last) / 1000)));
      render();
    }
    last = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

createHarborView(canvas).then(startGame).catch((error) => {
  console.error(error);
  ui["start-btn"].textContent = "Liman yüklenemedi";
  ui["load-error"].textContent = "3B sahne açılamadı. WebGL destekli bir tarayıcıyla sayfayı yeniden aç.";
  ui["load-error"].hidden = false;
});

