// The shift gate: module choices sit at the ends of grooves cut into a plate,
// and a knob travels along the grooves to the chosen one. "オフ" is neutral,
// on the rail itself. Layout and path are plain data so they can be tested.

const NEUTRAL_REM = 7.1;
const COLUMN_REM = 6.9;

// Seats in reading order: column by column, first end then second end.
export function seatPlan(modes) {
  const neutral = modes.findIndex(mode => mode.icon === "off");
  let next = 0;
  const seats = modes.map((mode, index) => {
    if (index === neutral) return {neutral: true};
    const seat = {column: Math.floor(next / 2), end: next % 2};
    next += 1;
    return seat;
  });
  const columns = Math.max(1, Math.ceil(next / 2));
  return {seats, columns, neutral, width: (neutral < 0 ? 0 : NEUTRAL_REM) + columns * COLUMN_REM};
}

// Out of the old groove, along the rail, into the new one. `rail` is the
// rail's position across the grooves; `along` names the axis the rail runs on.
export function shiftPath(from, to, rail, along = "x") {
  const same = (a, b) => Math.abs(a - b) < 1;
  if (same(from.x, to.x) && same(from.y, to.y)) return [to];
  if (same(from[along], to[along])) return [from, to];
  const onRail = point => along === "x" ? {x: point.x, y: rail} : {x: rail, y: point.y};
  return [from, onRail(from), onRail(to), to]
    .filter((point, i, all) => !i || !same(point.x, all[i - 1].x) || !same(point.y, all[i - 1].y));
}

// One SVG path for the whole cut: the rail plus a groove to every seat.
export function cutPath(seats, rail, along = "x") {
  const ends = seats.map(seat => seat[along]);
  const at = (a, b) => along === "x" ? `${a} ${b}` : `${b} ${a}`;
  const across = along === "x" ? "y" : "x";
  return [`M${at(Math.min(...ends), rail)}L${at(Math.max(...ends), rail)}`,
    ...seats.filter(seat => Math.abs(seat[across] - rail) >= 1)
      .map(seat => `M${at(seat[along], rail)}L${at(seat[along], seat[across])}`)].join("");
}

const SVG = "http://www.w3.org/2000/svg";
const still = matchMediaSafe("(prefers-reduced-motion: reduce)");

function matchMediaSafe(query) {
  return globalThis.matchMedia?.(query) ?? {matches: false};
}

// Draws the grooves under the `.seat` elements of `plate` and drives its knob.
// `width` is the room, in rem, the sideways gate needs; narrower plates turn it upright.
export function mountGate(plate, {width = 0} = {}) {
  const cut = document.createElementNS(SVG, "svg");
  cut.classList.add("cut");
  cut.setAttribute("aria-hidden", "true");
  const paths = ["rim", "wall", "floor"].map(name => {
    const path = document.createElementNS(SVG, "path");
    path.classList.add(name);
    cut.append(path);
    return path;
  });
  const knob = document.createElement("span");
  knob.className = "knob";
  knob.setAttribute("aria-hidden", "true");
  plate.prepend(cut);
  plate.append(knob);

  let seats = [];
  let rail = 0;
  let along = "x";
  let current = -1;
  let motion;

  function measure() {
    const box = plate.getBoundingClientRect();
    if (!box.width) return false;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    along = box.width >= width * rem ? "x" : "y";
    plate.dataset.along = along;
    const origin = plate.getBoundingClientRect();
    seats = [...plate.querySelectorAll(".seat")].map(seat => {
      const rect = seat.getBoundingClientRect();
      return {x: rect.x - origin.x + rect.width / 2, y: rect.y - origin.y + rect.height / 2};
    });
    const across = seats.map(seat => seat[along === "x" ? "y" : "x"]);
    rail = (Math.min(...across) + Math.max(...across)) / 2;
    cut.setAttribute("viewBox", `0 0 ${origin.width} ${origin.height}`);
    for (const path of paths) path.setAttribute("d", cutPath(seats, rail, along));
    return true;
  }

  function settle() {
    motion?.cancel();
    const seat = seats[current];
    if (seat) knob.style.transform = `translate(${seat.x}px, ${seat.y}px)`;
  }

  new ResizeObserver(() => {
    if (measure()) settle();
  }).observe(plate);

  return {
    knob,
    // Moves to seat `index`; `from` is the seat to start at, or -1 for the rail.
    shift(index, from = current) {
      const moved = from !== index;
      current = index;
      if (!measure()) return;
      const start = seats[from] ?? (along === "x" ? {x: Math.min(...seats.map(seat => seat.x)), y: rail}
        : {x: rail, y: Math.min(...seats.map(seat => seat.y))});
      settle();
      if (!moved || still.matches) return;
      const points = shiftPath(start, seats[index], rail, along);
      if (points.length < 2) return;
      const lengths = points.map((point, i) => i ? Math.hypot(point.x - points[i - 1].x, point.y - points[i - 1].y) : 0);
      const total = lengths.reduce((sum, length) => sum + length, 0);
      let travelled = 0;
      motion = knob.animate(points.map((point, i) => ({
        transform: `translate(${point.x}px, ${point.y}px)`,
        offset: Math.min(1, (travelled += lengths[i]) / total),
        easing: "cubic-bezier(.45, 0, .25, 1)",
      })), {duration: Math.min(460, 180 + total * .7)});
    },
  };
}
