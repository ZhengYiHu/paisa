export interface BudgetAmounts {
  forecast: number;
  actual: number;
  rollover: number;
}

// Splits spending into the part covered by this month's budget, the part
// covered by money rolled over from previous months, and the overspend.
export function budgetSegments({ forecast, actual, rollover }: BudgetAmounts) {
  const budget = Math.max(forecast, 0);
  const carried = Math.max(rollover, 0);
  const spent = Math.max(actual, 0);

  const withinBudget = Math.min(budget, spent);
  const fromRollover = Math.min(Math.max(spent - budget, 0), carried);
  const over = Math.max(spent - budget - carried, 0);

  return { budget, carried, withinBudget, fromRollover, over, total: budget + carried };
}
