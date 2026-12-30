import test from "node:test";
import assert from "node:assert/strict";
import { createRule, validateRule } from "../src/rules.js";

test("accepts a complete supported IF/DO rule and trims text fields", () => {
  const rule = createRule({
    name: "  Welcome players ",
    condition: "Player joins",
    conditionDetails: "",
    action: "Send message",
    details: "  Hello, {player}! ",
    profileId: "profile-1",
  }, "rule-1", "2026-12-30T00:00:00.000Z");
  assert.deepEqual(rule, {
    id: "rule-1",
    name: "Welcome players",
    condition: "Player joins",
    conditionDetails: "",
    action: "Send message",
    details: "Hello, {player}!",
    profileId: "profile-1",
    createdAt: "2026-12-30T00:00:00.000Z",
  });
});

test("rejects missing and unsupported rule fields", () => {
  assert.deepEqual(validateRule({}), [
    "Enter a rule name.",
    "Choose a supported event.",
    "Choose a supported action.",
    "Choose a saved profile.",
  ]);
  assert.throws(() => createRule({
    name: "Bad rule", condition: "Unknown event",
    action: "Run arbitrary code", profileId: "profile-1",
  }), /Choose a supported event/);
});

test("requires parameters for region/timer events and actions with arguments", () => {
  const rule = {
    name: "Region reset",
    condition: "Player enters a region",
    action: "Reset player blocks",
    profileId: "profile-1",
  };
  assert.deepEqual(validateRule(rule), ["Add the region name or timer duration for this event."]);
  assert.deepEqual(validateRule({ ...rule, conditionDetails: "spawn", action: "Send message" }), [
    "Add the details this action needs.",
  ]);
  assert.deepEqual(validateRule({ ...rule, conditionDetails: "spawn", action: "Reset player blocks" }), []);
});
