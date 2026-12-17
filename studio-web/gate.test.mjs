import assert from "node:assert/strict";
import test from "node:test";
import {cutPath, seatPlan, shiftPath} from "./gate.mjs";

test("an empty socket is neutral and the other modules pair up in columns", () => {
  const plan = seatPlan([{icon: "off"}, {icon: "pmw3610"}, {icon: "encoder"}, {icon: "key"}]);
  assert.deepEqual(plan.seats, [{neutral: true}, {column: 0, end: 0}, {column: 0, end: 1}, {column: 1, end: 0}]);
  assert.equal(plan.columns, 2);
});

test("a slot without an off choice has no neutral", () => {
  const plan = seatPlan([{icon: "module"}, {icon: "module"}]);
  assert.equal(plan.neutral, -1);
  assert.deepEqual(plan.seats, [{column: 0, end: 0}, {column: 0, end: 1}]);
  assert.equal(plan.columns, 1);
  assert.ok(plan.width < seatPlan([{icon: "off"}, {icon: "module"}]).width);
});

test("the knob leaves through the rail and never crosses the plate", () => {
  const a = {x: 10, y: 0};
  const b = {x: 90, y: 100};
  assert.deepEqual(shiftPath(a, b, 50), [a, {x: 10, y: 50}, {x: 90, y: 50}, b]);
  assert.deepEqual(shiftPath(a, {x: 10, y: 100}, 50), [a, {x: 10, y: 100}]);
  assert.deepEqual(shiftPath({x: 0, y: 50}, b, 50), [{x: 0, y: 50}, {x: 90, y: 50}, b]);
  assert.deepEqual(shiftPath({x: 0, y: 10}, {x: 100, y: 90}, 50, "y"),
    [{x: 0, y: 10}, {x: 50, y: 10}, {x: 50, y: 90}, {x: 100, y: 90}]);
  assert.deepEqual(shiftPath(b, b, 50), [b]);
});

test("the cut joins every seat to the rail", () => {
  assert.equal(cutPath([{x: 0, y: 50}, {x: 40, y: 0}, {x: 40, y: 100}], 50), "M0 50L40 50M40 50L40 0M40 50L40 100");
  assert.equal(cutPath([{x: 0, y: 10}, {x: 100, y: 60}], 50, "y"), "M50 10L50 60M50 10L0 10M50 60L100 60");
});
