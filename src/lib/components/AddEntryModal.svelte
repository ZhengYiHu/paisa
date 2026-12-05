<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import SelectOrInput from "$lib/components/SelectOrInput.svelte";
  import {
    activePostings,
    imbalance,
    parseStoredEntry,
    renderEntry,
    validateEntry,
    type Entry,
    type EntryPosting,
    type Flavor
  } from "$lib/entry";
  import dayjs from "dayjs";
  import _ from "lodash";
  import { createEventDispatcher, tick } from "svelte";

  export let open = false;
  export let accounts: string[] = [];
  export let payees: string[] = [];
  export let commodities: string[] = [];
  export let fileName = "";

  const dispatch = createEventDispatcher<{ add: string }>();
  const id = _.uniqueId("add-entry-");

  const flavor: Flavor = (
    ["hledger", "beancount"].includes(USER_CONFIG?.ledger_cli) ? USER_CONFIG.ledger_cli : "ledger"
  ) as Flavor;

  function defaultCommodity() {
    return USER_CONFIG?.default_currency || "";
  }

  function emptyPosting(): EntryPosting {
    return { account: "", amount: "", commodity: defaultCommodity() };
  }

  function emptyEntry(): Entry {
    return {
      date: dayjs().format("YYYY-MM-DD"),
      status: flavor === "beancount" ? "*" : "",
      payee: "",
      note: "",
      postings: [emptyPosting(), emptyPosting()]
    };
  }

  // Remember the last entry per journal, so instances sharing an origin
  // (e.g. behind one reverse proxy) don't prefill each other's entries.
  const storageKey = `paisa.addEntry.last:${USER_CONFIG?.journal_path || ""}`;

  function loadLastEntry(): Entry | null {
    try {
      return parseStoredEntry(localStorage.getItem(storageKey));
    } catch (_e) {
      return null;
    }
  }

  function saveLastEntry(entry: Entry) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(entry));
    } catch (_e) {
      // storage unavailable (private window, blocked site data)
    }
  }

  // Prefill with the last entry added from this browser, including its date.
  function prefillFrom(last: Entry): Entry {
    const postings = _.cloneDeep(last.postings);
    while (postings.length < 2) postings.push(emptyPosting());
    return {
      ...last,
      date: last.date || dayjs().format("YYYY-MM-DD"),
      status: flavor === "beancount" && last.status === "" ? "*" : last.status,
      postings
    };
  }

  $: accountOptions = _.sortBy(_.uniq(_.compact(accounts)));
  $: commodityOptions = _.sortBy(_.uniq(_.compact([...commodities, defaultCommodity()])));

  let entry: Entry = emptyEntry();
  let prefilled = false;
  // Bumped whenever the form is reset, so the pickers drop their state.
  let formVersion = 0;
  let payeeInput: HTMLInputElement;

  function reset(next: Entry, isPrefilled: boolean) {
    entry = next;
    prefilled = isPrefilled;
    formVersion++;
  }

  let wasOpen = false;
  $: if (open !== wasOpen) {
    wasOpen = open;
    if (open) {
      const last = loadLastEntry();
      reset(last ? prefillFrom(last) : emptyEntry(), !!last);
      tick().then(() => payeeInput?.focus());
    }
  }

  $: errors = validateEntry(entry, flavor);
  $: touched =
    !_.isEmpty(_.trim(entry.payee)) || activePostings(entry).length > 0 || !_.isEmpty(entry.note);
  $: preview = renderEntry(entry, flavor);
  $: blankIndex = _.findIndex(
    entry.postings,
    (p) => !_.isEmpty(_.trim(p.account)) && _.isEmpty(_.trim(p.amount))
  );
  $: autoBalance = _.toPairs(imbalance(entry)).filter(([, sum]) => Math.abs(sum) > 1e-9);

  function addPosting() {
    entry.postings = [...entry.postings, emptyPosting()];
  }

  function removePosting(index: number) {
    entry.postings = entry.postings.filter((_p, i) => i !== index);
  }

  function submit(close: (e: any) => void, e: Event) {
    if (!_.isEmpty(errors)) return;
    saveLastEntry(entry);
    dispatch("add", preview);
    close(e);
  }

  function formatAmount(sum: number) {
    return _.round(-sum, 8).toString();
  }
</script>

<Modal bind:active={open} width="min(760px, 100vw)">
  <svelte:fragment slot="head" let:close>
    <p class="modal-card-title">
      Add Entry
      {#if fileName}
        <span class="is-size-6 has-text-grey ml-2">to {fileName}</span>
      {/if}
    </p>
    <button class="delete" aria-label="close" on:click={(e) => close(e)} />
  </svelte:fragment>

  <div slot="body">
    <datalist id="{id}-payees">
      {#each payees as payee}
        <option value={payee} />
      {/each}
    </datalist>

    {#if prefilled}
      <div class="notification is-info is-light py-2 px-3 is-size-7 mb-3">
        Prefilled from the last entry you added. <a on:click={() => reset(emptyEntry(), false)}
          >Start blank</a
        >
      </div>
    {/if}

    <div class="columns is-mobile mb-0">
      <div class="column is-narrow">
        <div class="field">
          <label class="label is-small" for="{id}-date">Date</label>
          <div class="control">
            <input id="{id}-date" class="input is-small" type="date" bind:value={entry.date} />
          </div>
        </div>
      </div>
      <div class="column is-narrow">
        <div class="field">
          <label class="label is-small" for="{id}-status">Status</label>
          <div class="control">
            <div class="select is-small">
              <select id="{id}-status" bind:value={entry.status}>
                {#if flavor !== "beancount"}
                  <option value="">None</option>
                {/if}
                <option value="*">Cleared (*)</option>
                <option value="!">Pending (!)</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="column">
        <div class="field">
          <label class="label is-small" for="{id}-payee">Payee / Description</label>
          <div class="control">
            <input
              id="{id}-payee"
              class="input is-small"
              type="text"
              list="{id}-payees"
              placeholder="Grocery Store"
              autocomplete="off"
              bind:this={payeeInput}
              bind:value={entry.payee}
            />
          </div>
        </div>
      </div>
    </div>

    <div class="field">
      <label class="label is-small" for="{id}-postings">Postings</label>
      <div id="{id}-postings">
        {#key formVersion}
          {#each entry.postings as posting, i}
            <div class="field has-addons mb-2">
              <div class="control is-expanded">
                <SelectOrInput
                  options={accountOptions}
                  placeholder="Select account"
                  newLabel="+ New account…"
                  newPlaceholder={i == 0 ? "Expenses:Food" : "Assets:Checking"}
                  ariaLabel="Account {i + 1}"
                  bind:value={posting.account}
                />
              </div>
              <div class="control" style="width: 9rem">
                <input
                  class="input is-small has-text-right"
                  type="text"
                  inputmode="decimal"
                  placeholder={i == blankIndex && autoBalance.length == 1
                    ? formatAmount(autoBalance[0][1])
                    : "amount"}
                  aria-label="Amount {i + 1}"
                  bind:value={posting.amount}
                />
              </div>
              <div class="control" style="width: 7rem">
                <SelectOrInput
                  options={commodityOptions}
                  placeholder="—"
                  newLabel="+ New…"
                  newPlaceholder="commodity"
                  ariaLabel="Commodity {i + 1}"
                  bind:value={posting.commodity}
                />
              </div>
              <div class="control">
                <button
                  class="button is-small"
                  title="Remove posting"
                  disabled={entry.postings.length <= 2}
                  on:click={() => removePosting(i)}
                >
                  <span class="icon is-small"><i class="fas fa-trash-can" /></span>
                </button>
              </div>
            </div>
          {/each}
        {/key}
      </div>
      <div class="is-flex is-align-items-center is-justify-content-space-between">
        <button class="button is-small is-light" on:click={addPosting}>
          <span class="icon is-small"><i class="fas fa-plus" /></span>
          <span>Add posting</span>
        </button>
        <p class="help mt-0">Leave one amount blank and it will be balanced automatically.</p>
      </div>
    </div>

    <div class="field">
      <label class="label is-small" for="{id}-note"
        >Note <span class="has-text-grey">(optional)</span></label
      >
      <div class="control">
        <input
          id="{id}-note"
          class="input is-small"
          type="text"
          placeholder="Comment added below the header"
          bind:value={entry.note}
        />
      </div>
    </div>

    <div class="field">
      <span class="label is-small">Preview</span>
      <pre class="p-3 is-size-7 add-entry-preview">{preview}</pre>
      {#if touched && errors.length > 0}
        {#each errors as error}
          <p class="help is-danger">{error}</p>
        {/each}
      {/if}
    </div>
  </div>

  <svelte:fragment slot="foot" let:close>
    <button
      class="button is-success"
      disabled={errors.length > 0}
      on:click={(e) => submit(close, e)}
    >
      Add to editor
    </button>
    <button class="button" on:click={(e) => close(e)}>Cancel</button>
  </svelte:fragment>
</Modal>

<style>
  .add-entry-preview {
    white-space: pre;
    overflow-x: auto;
    min-height: 4.5rem;
  }
</style>
