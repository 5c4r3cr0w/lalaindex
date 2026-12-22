import test from "node:test"
import assert from "node:assert/strict"
import { toSlug } from "./slug.js"

test("toSlug matches the seeded slug style", () => {
  assert.equal(toSlug("Mahindra & Mahindra"), "mahindra-and-mahindra")
  assert.equal(toSlug("BYJU'S"), "byjus")
  assert.equal(toSlug("  Foo / Bar (India) Pvt. Ltd. "), "foo-bar-india-pvt-ltd")
  assert.equal(toSlug("टाटा"), "टाटा")
  assert.equal(toSlug("!!!"), "")
})
