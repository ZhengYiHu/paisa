import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { budgetSegments } from "./budget_segments";

describe("budgetSegments", () => {
  test("spending within budget", () => {
    assert.deepStrictEqual(budgetSegments({ forecast: 100, actual: 40, rollover: 0 }), {
      budget: 100,
      carried: 0,
      withinBudget: 40,
      fromRollover: 0,
      over: 0,
      total: 100
    });
  });

  test("overspend partly covered by rollover", () => {
    const s = budgetSegments({ forecast: 100, actual: 150, rollover: 30 });
    assert.strictEqual(s.withinBudget, 100);
    assert.strictEqual(s.fromRollover, 30);
    assert.strictEqual(s.over, 20);
    assert.strictEqual(s.total, 130);
  });

  test("overspend without rollover", () => {
    const s = budgetSegments({ forecast: 1000, actual: 2700, rollover: 0 });
    assert.strictEqual(s.withinBudget, 1000);
    assert.strictEqual(s.fromRollover, 0);
    assert.strictEqual(s.over, 1700);
  });

  test("ignores negative values", () => {
    const s = budgetSegments({ forecast: -10, actual: -5, rollover: -3 });
    assert.deepStrictEqual(
      [s.budget, s.carried, s.withinBudget, s.fromRollover, s.over],
      [0, 0, 0, 0, 0]
    );
  });
});
