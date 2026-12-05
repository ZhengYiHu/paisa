<script lang="ts">
  import BudgetCard from "$lib/components/BudgetCard.svelte";
  import {
    ajax,
    formatCurrency,
    formatPercentage,
    type AccountBudget,
    type Budget,
    helpUrl,
    now,
    isMobile
  } from "$lib/utils";
  import _ from "lodash";
  import { onMount } from "svelte";
  import type { Action } from "svelte/action";
  import { month, setAllowedDateRange } from "../../../../store";
  import COLORS from "$lib/colors";
  import LevelItem from "$lib/components/LevelItem.svelte";
  import ZeroState from "$lib/components/ZeroState.svelte";
  import { budgetColors, renderBudget, type BudgetAmounts } from "$lib/budget";

  const monthStart = now().startOf("month");
  let budgetsByMonth: Record<string, Budget> = {};
  let currentMonthAccountBudgets: AccountBudget[] = [];
  let currentMonthBudget: Budget;
  let checkingBalance: number, availableForBudgeting: number;
  let isEmpty = false;

  $: {
    currentMonthBudget = budgetsByMonth[$month];
    currentMonthAccountBudgets = budgetsByMonth[$month]?.accounts || [];
  }

  // Month totals across every budgeted category.
  $: budgeted = _.sumBy(currentMonthAccountBudgets, (b) => Math.max(b.forecast, 0));
  $: rolledOver = _.sumBy(currentMonthAccountBudgets, (b) => Math.max(b.rollover, 0));
  $: spent = _.sumBy(currentMonthAccountBudgets, (b) => b.actual);
  $: totalBudget = budgeted + rolledOver;
  $: remaining = totalBudget - spent;
  $: overCategories = _.filter(
    currentMonthAccountBudgets,
    (b) => b.actual > Math.max(b.forecast, 0) + Math.max(b.rollover, 0)
  );
  $: monthLabel = currentMonthBudget?.date.format("MMMM YYYY");
  $: isCurrentOrFuture = currentMonthBudget?.date.isSameOrAfter(monthStart);
  $: lastBudgetMonth = _.maxBy(_.values(budgetsByMonth), (b) => b.date.valueOf())?.date.format(
    "MMM YYYY"
  );
  $: totals = { forecast: budgeted, actual: spent, rollover: rolledOver } as BudgetAmounts;

  const colors = budgetColors();

  const totalChart: Action<HTMLElement, BudgetAmounts> = (element, props) => {
    renderBudget(element, props);
    return {
      update(next) {
        element.querySelector("svg").innerHTML = "";
        renderBudget(element, next);
      }
    };
  };

  onMount(async () => {
    ({ budgetsByMonth, checkingBalance, availableForBudgeting } = await ajax("/api/budget"));
    setAllowedDateRange(
      _.chain(budgetsByMonth)
        .values()
        .flatten()
        .map((b) => b.date)
        .value()
    );

    if (_.isEmpty(budgetsByMonth)) {
      isEmpty = true;
    }
  });
</script>

<section class="section">
  <div class="container is-fluid">
    <div class="columns is-flex-wrap-wrap is-centered">
      {#if currentMonthBudget}
        <div class="column is-12">
          <nav class="level {isMobile() && 'grid-2'}">
            <LevelItem
              title="Total Budget"
              value={formatCurrency(totalBudget)}
              subtitle={rolledOver > 0
                ? `${formatCurrency(budgeted)} budgeted + ${formatCurrency(rolledOver)} rolled over`
                : `for ${monthLabel}`}
            />
            <LevelItem
              title="Total Spent"
              value={formatCurrency(spent)}
              subtitle={totalBudget > 0 ? `${formatPercentage(spent / totalBudget)} of budget` : ""}
            />
            <LevelItem
              title={remaining >= 0 ? "Left to Spend" : "Over Budget"}
              color={remaining >= 0 ? COLORS.gainText : COLORS.lossText}
              value={formatCurrency(Math.abs(remaining))}
              subtitle={overCategories.length > 0
                ? `${overCategories.length} of ${currentMonthAccountBudgets.length} categories over budget`
                : "all categories within budget"}
            />
            {#if isCurrentOrFuture}
              <LevelItem
                title="Projected Month-End Balance"
                color={currentMonthBudget.endOfMonthBalance < 0 ? COLORS.lossText : null}
                value={formatCurrency(currentMonthBudget.endOfMonthBalance)}
                subtitle="in checking, if you spend what's left"
              />
            {/if}
          </nav>
        </div>

        <div class="column is-12">
          <div style="max-width: 800px; min-width: 350px; width: 100%; margin: auto;">
            <div class="box px-3 py-3 mb-3">
              <div class="is-flex is-justify-content-space-between is-size-7 has-text-grey mx-2">
                <span class="has-text-weight-bold">{monthLabel}</span>
                <span>
                  {formatCurrency(spent)} of {formatCurrency(totalBudget)}
                </span>
              </div>
              <div use:totalChart={totals}>
                <svg height="18" width="100%"></svg>
              </div>
              <div class="budget-legend is-flex is-flex-wrap-wrap is-size-7 has-text-grey mx-2">
                <span><i style="background: {colors.spent}" />Spent within budget</span>
                {#if rolledOver > 0}
                  <span><i style="background: {colors.rollover}" />Covered by rollover</span>
                {/if}
                <span><i style="background: {colors.over}" />Over budget</span>
                <span><i style="background: {colors.track}" />Not spent yet</span>
              </div>

              {#if isCurrentOrFuture}
                <div class="budget-explainer is-size-7 mt-3 mx-2">
                  <p>
                    <strong>Checking balance: {formatCurrency(checkingBalance)}</strong> — what's in
                    your <code>Assets:Checking</code> accounts today.
                  </p>
                  <p>
                    <strong
                      >Projected month-end balance: {formatCurrency(
                        currentMonthBudget.endOfMonthBalance
                      )}</strong
                    >
                    — your checking balance minus the {formatCurrency(
                      currentMonthBudget.availableThisMonth
                    )} still unspent in categories that aren't over budget, assuming you spend all of
                    it. Income isn't counted.
                  </p>
                  <p>
                    {#if availableForBudgeting >= 0}
                      <strong
                        >Unbudgeted cash through {lastBudgetMonth}: {formatCurrency(
                          availableForBudgeting
                        )}</strong
                      >
                      — what's left in checking after setting aside every remaining budget up to {lastBudgetMonth}.
                    {:else}
                      <strong class="has-text-danger"
                        >Shortfall through {lastBudgetMonth}: {formatCurrency(
                          -availableForBudgeting
                        )}</strong
                      >
                      — how much more than your checking balance you'd need to cover every remaining
                      budget up to {lastBudgetMonth}, before any income.
                    {/if}
                  </p>
                </div>
              {/if}
            </div>
          </div>
        </div>
      {/if}
      <div class="column">
        <div class="is-flex">
          <div style="max-width: 800px; min-width: 350px; width: 100%; margin: auto;">
            <ZeroState item={!isEmpty}>
              <strong>Oops!</strong> You haven't set a budget yet. Checkout the
              <a href={helpUrl("budget")}>docs</a> page to get started.
            </ZeroState>

            {#each currentMonthAccountBudgets as accountBudget (accountBudget)}
              <BudgetCard {accountBudget} />
            {/each}
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<style lang="scss">
  .budget-legend {
    gap: 0.25rem 1rem;

    i {
      display: inline-block;
      width: 0.75rem;
      height: 0.75rem;
      border-radius: 3px;
      margin-right: 0.35rem;
      vertical-align: -1px;
    }
  }

  .budget-explainer p + p {
    margin-top: 0.35rem;
  }
</style>
