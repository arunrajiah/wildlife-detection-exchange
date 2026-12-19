// Validates every file in examples/ (single events and .wdx.ndjson batches) against the WDX schemas.
// Detection events go against schema/detection-event.schema.json,
// records with "kind": "device-status" against schema/device-status.schema.json.
// Also checks that the v0.1.0 release examples (tests/v0.1) are still accepted.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const event = ajv.compile(read("schema/detection-event.schema.json"));
const status = ajv.compile(read("schema/device-status.schema.json"));

let failed = 0;
const versions = new Set();
for (const name of readdirSync(join(root, "examples")).filter((f) => f.endsWith(".json")).sort()) {
  const doc = read(join("examples", name));
  const items = Array.isArray(doc) ? doc : [doc];
  for (const item of items) {
    const validate = item.kind === "device-status" ? status : event;
    if (validate(item)) {
      if (validate === event) versions.add(item.wdx);
      console.log(`ok    ${name} (wdx ${item.wdx}${validate === status ? ", device status" : ""})`);
    } else {
      failed++;
      console.log(`FAIL  ${name}`);
      for (const e of validate.errors) console.log(`      ${e.instancePath || "/"} ${e.message}`);
    }
  }
}

// Batches (SPEC section 2): one event per line, no enclosing array, no blank lines.
for (const name of readdirSync(join(root, "examples")).filter((f) => f.endsWith(".wdx.ndjson")).sort()) {
  const lines = readFileSync(join(root, "examples", name), "utf8").replace(/\n$/, "").split("\n");
  lines.forEach((line, i) => {
    let item;
    try { item = JSON.parse(line); } catch { item = null; }
    if (item && !Array.isArray(item) && typeof item === "object" && event(item)) { versions.add(item.wdx); console.log(`ok    ${name} line ${i + 1} (wdx ${item.wdx})`); }
    else { failed++; console.log(`FAIL  ${name} line ${i + 1}`); for (const e of event.errors ?? []) console.log(`      ${e.instancePath || "/"} ${e.message}`); }
  });
}

// The examples exactly as published in the v0.1.0 release (tests/v0.1) must still validate.
for (const name of readdirSync(join(root, "tests/v0.1")).filter((f) => f.endsWith(".json")).sort()) {
  const doc = read(join("tests/v0.1", name));
  if (event(doc)) console.log(`ok    v0.1.0 release: ${name}`);
  else {
    failed++;
    console.log(`FAIL  v0.1.0 release: ${name}`);
    for (const e of event.errors) console.log(`      ${e.instancePath || "/"} ${e.message}`);
  }
}

// Guard against a validator that accepts anything: an unknown version must fail.
const bad = { ...read("examples/birdnet-pi.json"), wdx: "9.9" };
if (event(bad)) { failed++; console.log("FAIL  an event with an unknown wdx version was accepted"); }
else console.log("ok    an event with an unknown wdx version is rejected");

// A group must name its groupId.
const noId = { ...read("examples/birdnet-pi.json"), wdx: "0.5", group: { type: "visit" } };
if (event(noId)) { failed++; console.log("FAIL  a group without groupId was accepted"); }
else console.log("ok    a group without groupId is rejected");

// SPEC section 5: without scientificName, taxonRank must be given and be "unranked".
const base = read("examples/birdnet-pi.json");
const { scientificName: _omit, ...noName } = base.detection;
for (const [label, det, ok] of [
  ["no scientificName and no taxonRank", { ...noName, taxonRank: undefined }, false],
  ["no scientificName with taxonRank species", { ...noName, taxonRank: "species" }, false],
  ["no scientificName with taxonRank unranked", { ...noName, taxonRank: "unranked", vernacularName: "animal" }, true],
]) {
  const d = JSON.parse(JSON.stringify(det));
  if (event({ ...base, detection: d }) === ok) console.log(`ok    ${label} is ${ok ? "accepted" : "rejected"}`);
  else { failed++; console.log(`FAIL  ${label} was ${ok ? "rejected" : "accepted"}`); }
}

if (!versions.has("0.1")) { failed++; console.log("FAIL  no v0.1 example in examples/"); }
const enumVersions = read("schema/detection-event.schema.json").properties.wdx.enum;
const current = enumVersions[enumVersions.length - 1];
if (!versions.has(current)) { failed++; console.log(`FAIL  no example for the current version ${current}`); }

console.log(failed ? `\n${failed} failed` : `\nall passed (versions shown: ${[...versions].sort().join(", ")})`);
process.exit(failed ? 1 : 0);
