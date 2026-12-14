import assert from "node:assert/strict";
import test from "node:test";
import { addLocalCartUnit, cartQuantity, isAdding } from "../cart.client.ts";

const values = new Map();
globalThis.localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => { values.set(key, String(value)); },
};
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: true } });

function reset() { values.set("local-cart-v1", "{}"); }
function success() { return { ok: true, json: async () => ({ ok: true }) }; }

test("one intent for repeated same-SKU submissions", async () => {
  reset();
  let resolve;
  let requests = 0;
  globalThis.fetch = async () => { requests++; return new Promise(done => { resolve = done; }); };
  const first = addLocalCartUnit("sku-a", 1999);
  assert.equal(isAdding("sku-a"), true);
  assert.deepEqual(await addLocalCartUnit("sku-a", 1999), { kind: "busy" });
  resolve(success());
  assert.equal((await first).kind, "success");
  assert.equal(requests, 1);
  assert.equal(cartQuantity("sku-a"), 1);
});

test("overlapping different-SKU validations retain both units", async () => {
  reset();
  const completions = [];
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.existingQuantity, 0);
    return new Promise(done => completions.push(done));
  };
  const a = addLocalCartUnit("sku-a", 1999);
  const b = addLocalCartUnit("sku-b", 2999);
  assert.equal(completions.length, 2);
  completions[1](success());
  completions[0](success());
  assert.equal((await a).kind, "success");
  assert.equal((await b).kind, "success");
  assert.equal(cartQuantity("sku-a"), 1);
  assert.equal(cartQuantity("sku-b"), 1);
});

test("definitive rejection leaves basket unchanged and permits a retry", async () => {
  reset();
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1
    ? { ok: false, json: async () => ({ code: "quantity-limit", message: "Maximum available quantity reached." }) }
    : success();
  const rejected = await addLocalCartUnit("sku-a", 1999);
  assert.equal(rejected.kind, "error");
  assert.equal(rejected.code, "quantity-limit");
  assert.equal(cartQuantity("sku-a"), 0);
  assert.equal(isAdding("sku-a"), false);
  assert.equal((await addLocalCartUnit("sku-a", 1999)).kind, "success");
  assert.equal(cartQuantity("sku-a"), 1);
});
