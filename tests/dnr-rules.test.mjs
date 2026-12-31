/**
 * Telemetry-beacon ruleset tests: pins dnr/yt-beacons.json against the
 * documented privacy contract — blocks verified telemetry endpoints from
 * BOTH YouTube hosts, never touches watch-time reporting.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import url from "node:url";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const rules = JSON.parse(readFileSync(path.join(ROOT, "dnr", "yt-beacons.json"), "utf8"));

test("ruleset parses and every rule is a well-formed block rule scoped to both hosts", () => {
  assert.ok(Array.isArray(rules) && rules.length > 0);
  const ids = new Set();
  for (const rule of rules) {
    assert.equal(rule.action.type, "block", rule.id);
    assert.equal(rule.priority, 1);
    assert.ok(typeof rule.condition.urlFilter === "string" && rule.condition.urlFilter.length > 0);
    assert.deepEqual(
      [...rule.condition.initiatorDomains].sort(),
      ["music.youtube.com", "youtube.com"],
      `rule ${rule.id} must be scoped to exactly youtube.com + music.youtube.com`
    );
    assert.ok(Array.isArray(rule.condition.resourceTypes) && rule.condition.resourceTypes.length > 0);
    ids.add(rule.id);
  }
  assert.equal(ids.size, rules.length, "rule ids must be unique");
});

test("only blocks telemetry prefixes, leaving connectivity and playback alone", () => {
  // /gen_204 is telemetry. The player uses HEAD /generate_204 to check connectivity.
  assert.deepEqual(rules.map((r) => r.condition.urlFilter).sort(), [
    "||play.google.com/log",
    "||youtube.com/api/stats/ads",
    "||youtube.com/api/stats/atr",
    "||youtube.com/api/stats/qoe",
    "||youtube.com/csi_204",
    "||youtube.com/gen_204",
    "||youtube.com/ptracking",
    "||youtube.com/youtubei/v1/log_event",
  ]);
});

test("watch-time reporting is deliberately NOT blocked (history stays intact)", () => {
  const blocked = rules.map((r) => r.condition.urlFilter).join("\n");
  assert.ok(!blocked.includes("watchtime"), "must not block api/stats/watchtime");
  assert.ok(!blocked.includes("api/stats/watch"));
});
