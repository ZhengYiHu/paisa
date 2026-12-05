<script lang="ts">
  import * as d3 from "d3";
  import _ from "lodash";
  import type { Action } from "svelte/action";
  import type { Legend } from "$lib/utils";

  export let clazz = "";
  export let legends: Legend[];
  // When true each legend toggles on/off independently (its onClick is
  // expected to flip `legend.selected`), and All / None buttons are shown
  // if onSelectAll is given.
  export let multiple = false;
  export let onSelectAll: (selected: boolean) => void = null;

  const textureScale = 14;
  const texture: Action<SVGSVGElement, { texture: any }> = (element, props) => {
    const svg = d3.select(element);
    svg.call(props.texture);
    svg
      .append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("height", textureScale)
      .attr("width", textureScale)
      .attr("fill", props.texture.url());

    return {};
  };

  let selectedLegend: Legend;

  function onClick(legend: Legend) {
    if (!legend.onClick) {
      return;
    }

    legend.onClick(legend);
    if (multiple) {
      legends = legends;
      return;
    }

    if (selectedLegend == legend) {
      // toggle
      legend.selected = false;
      selectedLegend = null;
    } else {
      selectedLegend && (selectedLegend.selected = false);
      legend.selected = true;
      selectedLegend = legend;
    }
  }

  function onKeydown(e: KeyboardEvent, legend: Legend) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick(legend);
    }
  }

  function selectAll(selected: boolean) {
    onSelectAll?.(selected);
    legends = legends;
  }

  $: allSelected = _.every(legends, (l) => l.selected !== false);
  $: noneSelected = _.every(legends, (l) => l.selected === false);
</script>

<div class="flex justify-start items-center gap-0 {clazz}">
  {#if multiple && onSelectAll && legends.length > 0}
    <div class="buttons has-addons mb-0 mr-2 flex-nowrap">
      <button class="button is-small mb-0" disabled={allSelected} on:click={() => selectAll(true)}
        >All</button
      >
      <button class="button is-small mb-0" disabled={noneSelected} on:click={() => selectAll(false)}
        >None</button
      >
    </div>
  {/if}
  {#each legends as legend}
    <!-- tabindex is only set together with role="checkbox" -->
    <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
    <div
      class="flex flex-col p-1.5 gap-2 legend-box {legend.onClick && 'cursor-pointer'}"
      class:selected={!multiple && selectedLegend == legend}
      class:deselected={multiple && legend.selected === false}
      role={multiple ? "checkbox" : undefined}
      tabindex={multiple ? 0 : undefined}
      aria-checked={multiple ? legend.selected !== false : undefined}
      on:click={(_e) => onClick(legend)}
      on:keydown={(e) => multiple && onKeydown(e, legend)}
    >
      {#if legend.texture}
        <svg
          use:texture={{ texture: legend.texture }}
          class="self-center"
          height="1rem"
          width="1rem"
          viewBox="0 0 {textureScale} {textureScale}"
        ></svg>
      {:else if legend.shape == "square"}
        <div
          class="self-center"
          style="background-color: {legend.color}; height: 1rem; width: 1rem;"
        ></div>
      {:else if legend.shape == "line"}
        <div
          class="self-center"
          style="border-top: 3px solid {legend.color}; height: 0.1rem; width: 2rem;"
        ></div>
      {/if}
      <div class="legend-label whitespace-pre is-size-6-5 has-text-grey custom-icon">
        {legend.label}
      </div>
    </div>
  {/each}
</div>

<style>
  .deselected {
    opacity: 0.35;
  }
  .deselected .legend-label {
    text-decoration: line-through;
  }
</style>
