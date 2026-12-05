import * as d3 from "d3";
import { darkLightColor } from "./utils";
import _ from "lodash";
import COLORS from "./colors";
import { budgetSegments, type BudgetAmounts } from "./budget_segments";

export { budgetSegments, type BudgetAmounts };

// Distinct hues so every segment stands out against the neutral track.
export function budgetColors() {
  return {
    track: darkLightColor("hsl(220, 10%, 26%)", "hsl(0, 0%, 88%)"),
    spent: COLORS.gainText,
    rollover: "#e6a700",
    over: COLORS.lossText,
    marker: darkLightColor("hsl(0, 0%, 92%)", "hsl(0, 0%, 29%)")
  };
}

export function renderBudget(element: Element, accountBudget: BudgetAmounts) {
  const svg = d3.select(element).select("svg"),
    margin = { top: 2, right: 10, bottom: 2, left: 10 },
    width = element.clientWidth - margin.left - margin.right,
    height = +svg.attr("height") - margin.top - margin.bottom;

  const colors = budgetColors();
  const s = budgetSegments(accountBudget);
  const spent = s.withinBudget + s.fromRollover + s.over;
  const max = _.max([s.total, spent]);
  if (!max) return;

  const x = d3.scaleLinear().domain([0, max]).range([0, width]);
  const g = svg.append("g").attr("transform", "translate(" + margin.left + "," + margin.top + ")");
  const y = height / 2;
  const thickness = Math.max(height - 2, 4);

  function renderLine(amount: number, color: string) {
    if (amount <= 0) return;

    g.append("line")
      .attr("stroke", color)
      .attr("stroke-linecap", "round")
      .attr("stroke-width", thickness)
      .attr("x1", 0)
      .attr("x2", x(amount))
      .attr("y1", y)
      .attr("y2", y);
  }

  // Longest first, so shorter segments are drawn on top.
  renderLine(s.total, colors.track);
  renderLine(spent, colors.over);
  renderLine(s.withinBudget + s.fromRollover, colors.rollover);
  renderLine(s.withinBudget, colors.spent);

  // When overspent, mark where the budget ended.
  if (s.over > 0 && s.total > 0) {
    g.append("line")
      .attr("stroke", colors.marker)
      .attr("stroke-width", 2)
      .attr("x1", x(s.total))
      .attr("x2", x(s.total))
      .attr("y1", 0)
      .attr("y2", height);
  }
}
