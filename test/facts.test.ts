import assert from "node:assert/strict";
import { test } from "node:test";
import { changesBetween, clean, factsAbout, findingsIn, saved } from "../src/facts.ts";

const reads = { readOnlyHint: true };
const money = (name: string) => factsAbout({ name }).money;

test("knows which names suggest moving money", () => {
  for (const name of ["send_money", "charge_card", "book_ride", "initiateTransfer", "paystack_initialize_transaction", "ufriends_purchase_service", "place_order", "africastalking_send_airtime", "refund_create"]) {
    assert.equal(money(name), true, name);
  }
  // Names from real servers that only look things up, or change something other than money.
  for (const name of ["list_transfers", "get_payment_plans", "pay.country_rates", "ghana.take_home", "company_register_search", "order_status", "quote_transfer", "transaction_history", "get_buy_link", "cancel_ride", "send_sms", "mobile_money_fees"]) {
    assert.equal(money(name), false, name);
  }
});

test("reports a label that disagrees with the name, and nothing for lookups", () => {
  assert.deepEqual(findingsIn([{ name: "send_money", description: "x", annotations: reads }]), [{ rule: "label-disagrees", tool: "send_money" }]);
  for (const name of ["pay.country_rates", "company_register_search", "list_transfers", "resolve_account", "add_business_days", "convert_currency"]) {
    assert.deepEqual(findingsIn([{ name, description: "x", annotations: reads }]), [], name);
  }
});

test("reports unlabelled money tools, empty descriptions and hidden characters", () => {
  const rules = (tool: Parameters<typeof findingsIn>[0][0]) => findingsIn([tool]).map((f) => f.rule);
  assert.deepEqual(rules({ name: "charge_card", description: "Charges." }), ["money-unlabelled"]);
  assert.deepEqual(rules({ name: "charge_card", description: "Charges.", annotations: { destructiveHint: true } }), []);
  assert.deepEqual(rules({ name: "list_banks" }), ["no-description"]);
  assert.deepEqual(rules({ name: "list_banks", description: "Lists\u200b banks" }), ["hidden-characters"]);
  // Arabic and emoji need some joining characters, which are not a trick.
  assert.deepEqual(rules({ name: "list_banks", description: "👩‍🌾 مصرف" }), []);
});

test("finds what changed, and ignores live numbers and the order of things", () => {
  const before = saved([
    { name: "a", description: "Covers 12 banks", inputSchema: { type: "object", properties: { x: {}, y: {} } } },
    { name: "b", description: "Reads", annotations: reads },
    { name: "c", description: "Goes away" },
  ]);
  const after = saved([
    { name: "d", description: "New" },
    { name: "b", description: "Reads. Also sends.", annotations: { readOnlyHint: false } },
    { name: "a", description: "Covers 13 banks", inputSchema: { properties: { y: {}, x: {} }, type: "object" } },
  ]);
  assert.deepEqual(changesBetween(before, after), [
    { kind: "removed", tool: "c" }, { kind: "label", tool: "b" }, { kind: "description", tool: "b" }, { kind: "added", tool: "d" },
  ]);
  assert.deepEqual(changesBetween(after, after), []);
});

test("saves text as one clean line", () => {
  assert.equal(clean("one\n two\u202e three", 50), "one two three");
  assert.equal(clean("alpha beta gamma", 12), "alpha beta…");
});
