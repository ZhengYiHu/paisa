import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { appendSeparator, parseStoredEntry, renderEntry, validateEntry, type Entry } from "./entry";

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    date: "2026-12-02",
    status: "",
    payee: "Grocery Store",
    note: "",
    postings: [
      { account: "Expenses:Food", amount: "500", commodity: "INR" },
      { account: "Assets:Checking:SBI", amount: "", commodity: "INR" }
    ],
    ...overrides
  };
}

describe("entry", () => {
  test("renders a ledger transaction with aligned amounts", () => {
    assert.strictEqual(
      renderEntry(entry({ status: "*", note: "weekly shopping" }), "ledger"),
      [
        "2026/12/02 * Grocery Store",
        "    ; weekly shopping",
        "    Expenses:Food                                500 INR",
        "    Assets:Checking:SBI"
      ].join("\n")
    );
  });

  test("renders a beancount transaction", () => {
    assert.strictEqual(
      renderEntry(entry({ payee: 'Say "hi"' }), "beancount"),
      [
        '2026-12-02 * "Say \\"hi\\""',
        "    Expenses:Food                                500 INR",
        "    Assets:Checking:SBI"
      ].join("\n")
    );
  });

  test("quotes ledger commodities that contain digits", () => {
    const text = renderEntry(
      entry({
        postings: [
          { account: "Assets:Equity", amount: "10", commodity: "NIFTY50" },
          { account: "Assets:Checking", amount: "", commodity: "" }
        ]
      }),
      "ledger"
    );
    assert.match(text, /10 "NIFTY50"/);
  });

  test("skips empty posting rows and strips thousands separators", () => {
    const text = renderEntry(
      entry({
        postings: [
          { account: "Expenses:Rent", amount: "15,000", commodity: "INR" },
          { account: "", amount: "", commodity: "INR" },
          { account: "Assets:Checking", amount: "", commodity: "INR" }
        ]
      }),
      "ledger"
    );
    assert.strictEqual(text.split("\n").length, 3);
    assert.match(text, /15000 INR/);
  });

  test("valid entry has no errors", () => {
    assert.deepStrictEqual(validateEntry(entry(), "ledger"), []);
  });

  test("reports missing fields", () => {
    const errors = validateEntry(
      entry({
        date: "",
        payee: " ",
        postings: [{ account: "Expenses:Food", amount: "", commodity: "" }]
      }),
      "ledger"
    );
    assert.deepStrictEqual(errors, [
      "Date is required",
      "Payee / description is required",
      "At least two postings are required"
    ]);
  });

  test("rejects more than one blank amount and bad amounts", () => {
    const errors = validateEntry(
      entry({
        postings: [
          { account: "A", amount: "", commodity: "" },
          { account: "B", amount: "", commodity: "" },
          { account: "C", amount: "1x", commodity: "" }
        ]
      }),
      "ledger"
    );
    assert.ok(errors.includes('Posting 3: "1x" is not a valid amount'));
    assert.ok(errors.includes("Only one posting can leave the amount blank"));
  });

  test("checks balance when every amount is filled", () => {
    const unbalanced = entry({
      postings: [
        { account: "Expenses:Food", amount: "500", commodity: "INR" },
        { account: "Assets:Checking", amount: "-400", commodity: "INR" }
      ]
    });
    assert.match(validateEntry(unbalanced, "ledger")[0], /do not balance \(off by 100 INR\)/);

    unbalanced.postings[1].amount = "-500";
    assert.deepStrictEqual(validateEntry(unbalanced, "ledger"), []);
  });

  test("beancount requires a commodity on amounts", () => {
    const errors = validateEntry(
      entry({
        postings: [
          { account: "Expenses:Food", amount: "500", commodity: "" },
          { account: "Assets:Checking", amount: "", commodity: "" }
        ]
      }),
      "beancount"
    );
    assert.deepStrictEqual(errors, ["Posting 1: commodity is required for beancount"]);
  });

  test("parseStoredEntry round trips a saved entry", () => {
    const saved = entry({ status: "*", note: "n" });
    assert.deepStrictEqual(parseStoredEntry(JSON.stringify(saved)), saved);
  });

  test("parseStoredEntry rejects or cleans malformed data", () => {
    assert.strictEqual(parseStoredEntry(null), null);
    assert.strictEqual(parseStoredEntry("not json"), null);
    assert.strictEqual(parseStoredEntry('{"date":"2026-01-01"}'), null);
    assert.deepStrictEqual(
      parseStoredEntry(
        JSON.stringify({
          date: "yesterday",
          status: "x",
          payee: 1,
          postings: [{ account: "A", amount: 5 }, "junk"]
        })
      ),
      {
        date: "",
        status: "",
        payee: "",
        note: "",
        postings: [{ account: "A", amount: "", commodity: "" }]
      }
    );
  });

  test("appendSeparator keeps one blank line between entries", () => {
    assert.strictEqual(appendSeparator(""), "");
    assert.strictEqual(appendSeparator("a"), "\n\n");
    assert.strictEqual(appendSeparator("a\n"), "\n");
    assert.strictEqual(appendSeparator("a\n\n"), "");
  });
});
