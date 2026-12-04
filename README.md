<p align="center"><a href="https://wlnw.org"><img src="https://raw.githubusercontent.com/wlnw-org/wildnetwork/main/public/logo.svg" width="72" alt="Wildlife Network logo" /></a></p>

# Wildlife Detection Exchange (WDX)

*An open interchange format for AI wildlife detections from community-run sensors.*

Part of [Wildlife Network](https://wlnw.org), which maintains it. The format is open and belongs to no single platform: anyone may produce or read it.

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.22200864.svg)](https://doi.org/10.5281/zenodo.22200864)

**Status: v0.5 (released 4 December 2026, still a draft ahead of v1.0)** (v0.2 added an optional model pipeline, image regions and a device health record; v0.3 added human observations; v0.4 added a dataset block for credit; v0.5 adds a group for camera-trap sequences, visits, tracks and bouts. Every earlier event stays valid; see [CHANGELOG.md](CHANGELOG.md)). Cite all versions via DOI 10.5281/zenodo.22200864; the v0.5 release is 10.5281/zenodo.24840330, the v0.4 release is 10.5281/zenodo.24548567 and the v0.1 release is 10.5281/zenodo.22200865.

> Part of an open wildlife toolkit. Not sure this is the project you need? See [which project to use](#part-of-an-open-wildlife-toolkit).

## The problem

Tens of thousands of continuous wildlife sensors are already deployed by hobbyists, farmers, campuses, small reserves and individual researchers: BirdNET-Pi and BirdNET-Go stations, BirdWeather PUCs, camera traps run through AI classifiers such as SpeciesNet and MegaDetector, and self-hosted bioacoustic pipelines built on models like Google's Perch. Every one of them produces species-level detection events, continuously.

Almost none of that becomes usable ecological evidence. Detections sit in local SQLite files and closed platforms, in incompatible formats, with no shared vocabulary for the things that matter: what was detected, where, when, by which model, at what confidence, and whether a human ever checked it.

The consequences are concrete. EarthRanger's Gundi integration catalog, the closest thing conservation technology has to a common bus, has no bioacoustic source and no AI camera trap source at all. GBIF's standards cover museum specimens, human observations and, since Camtrap DP, institutional camera trap studies, but there is no lightweight event format for the stream of machine detections that community sensors emit.

## What WDX is

WDX is a small JSON format for a single machine detection event, plus an NDJSON convention for batches. It is designed to be:

- **Emittable by a Raspberry Pi.** One JSON object per detection. No packaging, no manifest, no database export required to say "a Common Tailorbird was heard here at 06:14 with confidence 0.91".
- **Mapped to Darwin Core from day one.** Every WDX field that has a Darwin Core equivalent maps to it explicitly (see MAPPING-DARWIN-CORE.md), so any WDX stream can be batch-exported as a standard Darwin Core occurrence dataset and published to GBIF with `basisOfRecord=MachineObservation`.
- **Model-agnostic and modality-agnostic.** The same envelope carries a BirdNET acoustic detection, a Perch embedding classification and a SpeciesNet camera trap identification.
- **Honest about uncertainty.** Classifier identity, version and confidence are first-class fields, and human review status is carried separately from the machine identification, so downstream consumers can filter on either.

## What WDX is not

- **Not a replacement for Camtrap DP.** Camtrap DP is the TDWG-managed standard for packaging complete camera trap studies (deployments, media, observations) and is the right format for institutional archiving and GBIF publication of such studies. WDX is the event-level wire format upstream of it; a WDX stream from a camera trap can be aggregated into a Camtrap DP package.
- **Not a media archive format.** WDX references media by URL or filename and hash; it does not carry audio or images.
- **Not a claim of authority.** This is a v0.5 draft by a maintainer of several of the tools involved, published to have something concrete to align on. Field names and structures are expected to change with community input.

## Files

| File | What it is |
|---|---|
| SPEC.md | The v0.5 specification (every v0.1 to v0.4 event stays valid) |
| schema/detection-event.schema.json | JSON Schema (draft 2020-12) for a single detection event, v0.1 to v0.5 |
| schema/device-status.schema.json | JSON Schema for a device health report (added in v0.2, unchanged since) |
| MAPPING-DARWIN-CORE.md | Field-by-field mapping to Darwin Core, plus export notes for GBIF and Camtrap DP |
| examples/ | Real-shaped example events from BirdNET-Pi, a Perch pipeline (wildecho-api), SpeciesNet Studio, a camera-trap model pipeline, a human sighting, a dataset upload (v0.4), a camera-trap sequence (v0.5), a device status report, and an NDJSON batch (`batch.wdx.ndjson`: BirdNET-Go and camera-trap events, with a later re-emit of one event after review, as SPEC section 9 describes). Older examples keep their original `wdx` version on purpose, to show they still validate. |
| CITATION.cff | Citation metadata |
| scripts/validate-examples.mjs | `npm install && npm test` validates every example, and the v0.1.0 release examples in tests/v0.1, against the schemas |

## Implementations

- **Producer:** [wdx-agent](https://github.com/arunrajiah/wdx-agent) reads detections from BirdNET-Pi, BirdNET-Go, SpeciesNet camera trap output and BatDetect2 bat detector output, and sends them as WDX events.
- **Consumer:** [Wildlife Network](https://wlnw.org) ([source](https://github.com/wlnw-org/wildnetwork)) accepts WDX over HTTP as a single object, a JSON array or NDJSON, validates each event against the schema in this repository, and removes duplicates by `eventId`.

## Part of an open wildlife toolkit

Eight open source projects for listening to, identifying and mapping wildlife. They work together, but you rarely need more than one or two. Start from what you want to do:

| I want to | Use | What it is |
|---|---|---|
| See where birds and wildlife are moving, or download the data | [Wildlife Network](https://github.com/wlnw-org/wildnetwork) | The live map and open data: [wlnw.org](https://wlnw.org) |
| Build a monitoring station from open hardware | [Wildlife Network Base](https://github.com/arunrajiah/wildnetwork-base) | Software and a ready-to-flash SD card image (beta) for the open Wildlife Network station (Raspberry Pi, microphone, solar) |
| Share detections from a BirdNET-Pi, BirdNET-Go, camera trap or bat detector you already have | [wdx-agent](https://github.com/arunrajiah/wdx-agent) | One small program that sends your station's detections. BirdWeather stations are already included and need nothing |
| Follow your own station on your phone | [BirdEcho](https://github.com/arunrajiah/birdecho) | Android app for BirdNET-Pi, BirdNET-Go and BirdWeather stations |
| Identify a sound you just heard | [WildEcho](https://github.com/arunrajiah/wildecho) | Phone app: record a clip, get ranked species |
| Run your own sound identification server | [wildecho-api](https://github.com/arunrajiah/wildecho-api) | Self-hosted species identification from audio, on CPU, no API keys |
| Check camera trap predictions before you use them | [SpeciesNet Studio](https://github.com/arunrajiah/speciesnet-studio) | Self-hosted review of SpeciesNet results, then send them to Wildlife Network |
| Make your own software or device produce or read detections in a common format | [WDX](https://github.com/arunrajiah/wildlife-detection-exchange) (this project) | The open format for one AI wildlife detection; maps to Darwin Core |

**How this one fits.** WDX is the shared language: the Wildlife Network Base, wdx-agent, SpeciesNet Studio and WildEcho produce it, and Wildlife Network reads it. It belongs to no single tool, so any other platform can use it too.

**How they connect:** stations (a Wildlife Network Base, BirdNET-Pi, BirdNET-Go, camera traps) produce detections; wdx-agent sends them in the WDX format, SpeciesNet Studio adds a human check for camera traps, and Wildlife Network maps them. Connected today: wdx-agent, the Wildlife Network Base, SpeciesNet Studio and WildEcho (if you switch sharing on) send to Wildlife Network, BirdEcho shows Wildlife Network arrivals near your station, and WildEcho uses wildecho-api.

## License

Specification text and documentation: CC BY 4.0. JSON Schema and example files: MIT.

## Author

Arun Rajiah, Chennai, India. https://github.com/arunrajiah
