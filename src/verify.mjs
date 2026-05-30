#!/usr/bin/env node
// verify.mjs — State Real Estate AI Disclosure Tracker verifier.
//
// Walks states/<US-XX>.ndjson per state (one NDJSON file per state, one event
// per line, ordered by timestamp ascending), validating:
//   1. Each event against schema/disclosure-event.schema.json.
//   2. Lifecycle state-machine transitions are legal.
//   3. supersedes_event_id (when present) references a prior event in the same
//      state's stream.
//
// Exit codes:
//   0 — all events valid + transitions legal
//   1 — schema validation failed
//   2 — illegal state-machine transition
//   3 — supersedes_event_id reference invalid
//   4 — IO error

import { readFileSync, readdirSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

// Legal transitions: state graph where keys are the FROM lifecycle_state and
// values are the set of legal TO states.
const LEGAL = {
  "proposed":                  new Set(["in-committee", "passed-one-chamber", "withdrawn", "vetoed"]),
  "in-committee":              new Set(["passed-one-chamber", "withdrawn"]),
  "passed-one-chamber":        new Set(["enacted-awaiting-effective", "withdrawn", "vetoed"]),
  "enacted-awaiting-effective":new Set(["effective", "amended", "withdrawn"]),
  "effective":                 new Set(["amended", "superseded", "sunset"]),
  "amended":                   new Set(["effective", "amended", "superseded", "sunset"]),
  "superseded":                new Set(["amended", "effective"]),
  "sunset":                    new Set([]),
  "vetoed":                    new Set([]),
  "withdrawn":                 new Set([])
};

function loadJson(path) { return JSON.parse(readFileSync(path, "utf8")); }

function main() {
  const schema = loadJson(new URL("../schema/disclosure-event.schema.json", import.meta.url));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  const statesDir = new URL("../states/", import.meta.url);
  let files;
  try { files = readdirSync(statesDir).filter((n) => n.endsWith(".ndjson")); }
  catch (e) { console.error(`could not read states/: ${e.message}`); process.exit(4); }

  if (files.length === 0) {
    console.log("OK — 0 state streams (nothing to verify).");
    return;
  }

  let schemaErrors = 0, transitionErrors = 0, supersedeErrors = 0, total = 0;

  for (const file of files.sort()) {
    const raw = readFileSync(new URL(`./${file}`, statesDir), "utf8");
    const lines = raw.split(/\r?\n/).filter((l) => l.trim() !== "");
    const events = [];
    for (const [i, line] of lines.entries()) {
      try { events.push(JSON.parse(line)); }
      catch (e) { console.error(`${file}:${i+1} not valid JSON — ${e.message}`); schemaErrors++; }
    }
    total += events.length;

    for (const [i, ev] of events.entries()) {
      if (!validate(ev)) {
        schemaErrors++;
        console.error(`${file}:${i+1} (${ev.event_id ?? "?"}): schema errors`);
        for (const e of validate.errors ?? []) {
          console.error(`  - ${e.instancePath || "/"} ${e.message}`);
        }
      }
    }

    const seenIds = new Set();
    let prevState = null;
    for (const [i, ev] of events.entries()) {
      if (prevState && !LEGAL[prevState]?.has(ev.lifecycle_state)) {
        transitionErrors++;
        console.error(`${file}:${i+1} (${ev.event_id}): illegal transition ${prevState} -> ${ev.lifecycle_state}`);
      }
      if ((ev.lifecycle_state === "superseded" || ev.lifecycle_state === "amended") && ev.supersedes_event_id) {
        if (!seenIds.has(ev.supersedes_event_id)) {
          supersedeErrors++;
          console.error(`${file}:${i+1} (${ev.event_id}): supersedes_event_id ${ev.supersedes_event_id} does not reference a prior event in this state's stream`);
        }
      }
      seenIds.add(ev.event_id);
      prevState = ev.lifecycle_state;
    }
  }

  if (schemaErrors > 0)    { console.error(`schema validation failed: ${schemaErrors}/${total} events failed`); process.exit(1); }
  if (transitionErrors > 0){ console.error(`illegal transition: ${transitionErrors} event(s)`); process.exit(2); }
  if (supersedeErrors > 0) { console.error(`supersedes_event_id invalid: ${supersedeErrors} event(s)`); process.exit(3); }

  console.log(`OK — ${total} events across ${files.length} state stream(s) validated, transitions legal.`);
}

main();
