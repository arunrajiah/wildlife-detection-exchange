# Wildlife Detection Exchange (WDX) Specification, v0.5

Version: 0.5 (December 2026). Every v0.1, v0.2, v0.3 and v0.4 event remains valid under this version.

Status: draft proposal. This version is published to anchor discussion and reference implementations; breaking changes are expected before v1.0.

The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are to be interpreted as described in RFC 2119.

## 1. Scope

WDX defines the structure of a **detection event**: a single machine-generated assertion that a taxon was detected by a sensor at a place and time, by an identified classifier, at a stated confidence. It also defines a batch convention for transporting many events.

WDX covers acoustic detections (e.g. BirdNET, Perch), image detections (e.g. SpeciesNet, MegaDetector plus a species classifier) and is open to other machine modalities. Since v0.3 it also carries **human observations** (`detection.observationMethod: "human"`, section 5.1), so a network that shows machine detections can show human sightings beside them in one format. Darwin Core remains the better choice for archiving human observations; WDX only adds what is needed to tell the two apart honestly.

## 2. Encoding and transport

A detection event is a JSON object encoded in UTF-8, conforming to `schema/detection-event.schema.json`.

**Single event:** media type `application/json`.

**Batch:** newline-delimited JSON (NDJSON), one event per line, media type `application/x-ndjson`. A batch MUST NOT wrap events in an enclosing array. File extension SHOULD be `.wdx.ndjson`.

Producers MUST include the `wdx` version field in every event. Consumers MUST ignore unknown fields.

## 3. Top-level structure

| Field | Type | Req | Description |
|---|---|---|---|
| `wdx` | string | MUST | Spec version this event conforms to: `"0.1"`, `"0.2"`, `"0.3"`, `"0.4"` or `"0.5"`. |
| `eventId` | string | MUST | Globally unique, stable identifier for this detection event. UUIDv4 RECOMMENDED. Re-emitting the same detection MUST reuse the same `eventId`. |
| `eventStart` | string | MUST | Start of the detection window, ISO 8601 with numeric UTC offset (e.g. `2026-08-25T06:14:03+05:30`). Local offset SHOULD be preserved rather than normalised to Z. |
| `eventEnd` | string | MAY | End of the detection window, same format. Omit for instantaneous events. |
| `deployment` | object | MUST | Where and what the sensor is. See section 4. |
| `detection` | object | MUST | What was detected and by which model. See section 5. |
| `media` | object | MAY | The evidence clip or frame. See section 6. |
| `review` | object | MAY | Human verification state. See section 7. |
| `source` | object | MUST | Producing system and its local record id. See section 8. |
| `license` | string | MAY | SPDX identifier or URL for the data license of this event, e.g. `CC0-1.0`. If omitted, the license is whatever the stream's publisher declares out of band. |
| `dataset` | object | MAY | *v0.4.* The dataset the event belongs to, so every copy of the event carries its credit. See section 8.1. |
| `group` | object | MAY | *v0.5.* Ties this event to other events from the same burst, visit, track or bout. See section 3.1. |

### 3.1 `group` (v0.5)

Many pipelines emit several events for what a person would call one sighting: each image of a camera-trap burst, each time an animal re-enters a baited underwater video, each frame range of a tracked animal, each call in a bout. `group` says that these events belong together, so a consumer can count, review and display them as one.

| Field | Type | Req | Description |
|---|---|---|---|
| `groupId` | string | MUST | Opaque identifier chosen by the producer. |
| `type` | string | MAY | What holds the group together (below). Omit when unknown. |

Types:

- `sequence`: one trigger or burst of a camera trap. Corresponds to an event in Camtrap DP. It MAY hold several taxa.
- `visit`: continuous presence at the sensor, including exits and re-entries, as on baited underwater video. It MAY hold several taxa.
- `track`: one individual followed across frames, images or files. All events in a track MUST have the same taxon unless a later review corrects one.
- `bout`: a run of calls or songs, from one or more individuals.
- `other`: any other grouping; describe it in the producer's documentation.

Rules:

1. **Scope.** A `groupId` is unique within one `deployment.deploymentId` of one `source.system`. Consumers MUST compare it only within that scope and MUST NOT merge groups across deployments, even when the strings match. Producers MAY use globally unique values.
2. **Membership is per event.** An event belongs to at most one group. Events of different taxa MAY share a `sequence` or `visit` group; one image with a chital and a dhole is two events with the same `groupId`.
3. **Counting.** Consumers that count detections SHOULD count a group at most once per taxon. A `track` is one individual; a `sequence` or `visit` says nothing about how many individuals were present unless `individualCount` is given.
4. **Order and extent.** There is no member role (`first`, `last`): members are ordered by `eventStart`, then `media.frame` or `media.startOffsetSeconds`. The group's extent is the earliest `eventStart` to the latest `eventEnd` (or `eventStart`) of its members.
5. **Summaries need no group.** A producer that emits one event per sighting, with `eventStart` and `eventEnd` covering it, does not need `group`. Use it when the members are emitted as separate events.
6. **Not a trajectory.** `group` carries no geometry, re-identification score or per-frame position beyond each member's own `media.region`. Full tracks belong in a format built for them.
7. **Changing membership.** When a review splits or merges groups, the producer re-emits the affected events with their new `groupId` (section 9: same `eventId`, later `review.reviewedAt`).

A drone flight, survey transect or recorder session is a deployment, not a group: give it its own `deploymentId` (section 4).

## 4. `deployment`

| Field | Type | Req | Description |
|---|---|---|---|
| `deploymentId` | string | MUST | Stable identifier for this sensor at this placement. A re-sited sensor SHOULD get a new `deploymentId`. |
| `name` | string | MAY | Human label, e.g. `"Backyard station, Chitlapakkam"`. Producers SHOULD let operators redact this. |
| `latitude` | number | MUST | Decimal degrees, WGS84. |
| `longitude` | number | MUST | Decimal degrees, WGS84. |
| `coordinateUncertaintyMeters` | number | MAY | Uncertainty radius in meters. Operators wishing to obscure a home location SHOULD publish a generalised coordinate with an honest uncertainty (e.g. 5000) rather than a false precise one. |
| `sensorType` | string | MUST | One of `acoustic-recorder`, `camera-trap`, `other`. |
| `sensorModel` | string | MAY | Free text, e.g. `"Raspberry Pi 4 + Clippy EM272 mic"`. |

## 5. `detection`

| Field | Type | Req | Description |
|---|---|---|---|
| `scientificName` | string | SHOULD | Binomial (or higher-rank name) as output by the classifier's taxonomy, e.g. `"Orthotomus sutorius"`. MAY be omitted only when the classifier emits no taxon (e.g. MegaDetector's `animal` class), in which case `taxonRank` MUST be `"unranked"` and `vernacularName` SHOULD carry the class label. |
| `vernacularName` | string | MAY | Common name as output, e.g. `"Common Tailorbird"`. |
| `taxonRank` | string | MAY | `species`, `genus`, `family`, `order` (v0.3), `class`, `unranked`. Default `species`. |
| `taxonId` | string | MAY | Identifier in a named checklist, prefixed: `gbif:2493091`, `ebird:comtai1`, `inat:13858`. |
| `observationMethod` | string | MAY | *v0.3.* `machine` (default) or `human`. See section 5.1. |
| `individualCount` | integer | MAY | *v0.3.* Number of individuals, as reported by the source (at least 1). |
| `confidence` | number | MUST* | Classifier score in [0,1] as emitted by the model. Producers MUST NOT rescale. *v0.3: when relaying detections from a system that does not expose the score, omit it rather than invent one; consumers MUST NOT read a missing score as 0 or 1. |
| `classifier` | object | MUST | `{ "name": string, "version": string }`, e.g. `{ "name": "BirdNET", "version": "2.4" }`. The pair MUST identify the model well enough that a consumer can reproduce or discount the identification. |
| `classifiedAt` | string | MAY | When inference ran, ISO 8601 with offset, if different from `eventStart`. |
| `pipeline` | array | MAY | *v0.2.* Ordered model steps that produced this detection, first step first, e.g. a detector followed by a classifier. Each step: `role` (free text; suggested `detector`, `classifier`, `filter`, `tracker`), `name`, `version`, and optional `weights` (file hash, model registry id or URL). `classifier` stays required and names the step that produced the label, so v0.1 consumers keep working. Confidence is carried for the final label only. |

### 5.1 Human observations (v0.3)

When `observationMethod` is `"human"`, the identification was made by a person, not a model. Then:

- `confidence` and `classifier` become MAY instead of MUST (`classifier` stays MUST for machine detections; `confidence` is omitted when the relaying system does not expose it, see section 5). Producers MUST NOT invent a model, version or score for a human observation. If the source has a verification state of its own, carry it as `source.trusted` or as `review`.
- Consumers MUST NOT treat a missing `confidence` as 0 or 1, and SHOULD show human observations as such.
- A common name that the producer cannot map to a scientific name SHOULD be kept in `vernacularName` with `scientificName` omitted and `taxonRank` `"unranked"`, rather than dropped.

## 6. `media`

| Field | Type | Req | Description |
|---|---|---|---|
| `mediaType` | string | MUST | `audio`, `image`, `video`. |
| `url` | string | MAY | Resolvable URL of the evidence file, if the operator publishes media. |
| `fileName` | string | MAY | Local filename when no URL exists. At least one of `url`, `fileName` MUST be present. |
| `startOffsetSeconds` | number | MAY | Offset of the detection within the file. |
| `durationSeconds` | number | MAY | Length of the detection window in the file. |
| `sha256` | string | MAY | Hash of the file, for integrity across moves. |
| `region` | object | MAY | *v0.2.* Where the detected object is in the image or video frame, for review and auditing. See 6.1. |

### 6.1 `media.region` (v0.2)

One region per event: an image with three animals is three events. WDX carries a region so a detection can be checked against its evidence; it is not meant to replace annotation formats used to store training labels (COCO, Camtrap DP), which a region can be converted to.

| Field | Type | Req | Description |
|---|---|---|---|
| `type` | string | MUST | `box`, `polygon` or `point` (for example a centroid). |
| `coordinates` | array | MUST | `box`: `[x, y, width, height]`, x and y being the top-left corner (as MegaDetector and COCO). `polygon`: `[[x, y], ...]`, at least 3 points. `point`: `[x, y]`. Producers whose tools emit corner pairs (`[xMin, yMin, xMax, yMax]`) convert with width = xMax − xMin and height = yMax − yMin. |
| `units` | string | MAY | `normalized` (default): fractions 0 to 1 of the image width and height, origin top left. `pixels`: then `imageWidth` and `imageHeight` MUST be given. |
| `imageWidth`, `imageHeight` | integer | MAY | Image size in pixels. |
| `frame` | integer | MAY | Video only: the frame index the region refers to. `startOffsetSeconds` MAY be used instead. |

## 7. `review`

| Field | Type | Req | Description |
|---|---|---|---|
| `status` | string | MUST | `unreviewed`, `confirmed`, `rejected`, `uncertain`. |
| `reviewedBy` | string | MAY | Name or pseudonym of the reviewer. |
| `reviewedAt` | string | MAY | ISO 8601 with offset. |

Events with no `review` object are `unreviewed`. A `rejected` event SHOULD still be retained and transported; rejection is information.

## 8. `source`

| Field | Type | Req | Description |
|---|---|---|---|
| `system` | string | MUST | Producing software, lowercase, e.g. `birdnet-pi`, `birdnet-go`, `birdweather`, `wildecho-api`, `speciesnet-studio`, `other`. |
| `systemVersion` | string | MAY | Version of the producing software. |
| `sourceRecordId` | string | MAY | The event's primary key in the producing system, for round-tripping. |
| `provider` | string | MAY | *v0.3.* The contributing platform or organisation inside an aggregating source, e.g. `"Conserve.io"` for a sighting relayed by Acartia. |
| `trusted` | boolean | MAY | *v0.3.* The source's own verification or trust flag, passed through unchanged. |
| `providerUrl` | string | MAY | *v0.3.* Page to credit and link for the provider or dataset, e.g. an OBIS dataset page. |
| `occurrenceId` | string | MAY | *v0.3.* Darwin Core `occurrenceID` when the event is also a biodiversity occurrence. Consumers that receive the same occurrence from two aggregators (e.g. OBIS and GBIF) SHOULD keep one record and credit both. |
| `institutionCode` | string | MAY | *v0.3.* Darwin Core `institutionCode`, compared together with `occurrenceId`. |

### 8.1 `dataset` (v0.4)

Detections are often collected as a dataset: a field season, a park's recorders, a lab's archive. `dataset` names it, so aggregators can credit the people and institution behind every event and point to one citation, however the event was copied or relayed.

| Field | Type | Req | Description |
|---|---|---|---|
| `datasetId` | string | MUST | Stable identifier of the dataset, unique within the producing system (e.g. a slug or a GBIF dataset key). |
| `title` | string | MAY | Human title of the dataset. |
| `rightsHolder` | string | MAY | Person or institution holding the rights (`dcterms:rightsHolder`). |
| `recordedBy` | array of string | MAY | People to credit, as names or ORCID iD URLs (`https://orcid.org/0000-...`). |
| `citation` | string | MAY | Preferred citation text. |
| `doi` | string | MAY | DOI of the dataset, without the resolver prefix (e.g. `10.15468/abcd12`). |
| `url` | string | MAY | Landing page of the dataset. |

Consumers that display or redistribute events SHOULD credit the dataset by its `title` (or `rightsHolder`) and link its `doi` or `url`. `license` stays per event; within one dataset it SHOULD be the same for every event.

## 9. Identity and deduplication

`eventId` is the identity. Consumers MUST treat two events with the same `eventId` as the same event, keeping the one with the later `review.reviewedAt` (or the later-received one when neither is reviewed). This makes review-state updates a re-emit, not a new protocol verb.

## 10. Privacy

Home-based operators are the majority of the intended producers. Implementations MUST make coordinate generalisation (section 4) available at the point of publishing, and SHOULD default `deployment.name` to omitted when publishing beyond the operator's own systems.

## 10a. Device status (v0.2)

A device MAY send health reports as a separate record type, validated by `schema/device-status.schema.json`. A status record is not a detection: receivers keep it apart and never show it as an observation.

| Field | Type | Req | Description |
|---|---|---|---|
| `wdx` | string | MUST | `"0.2"`. |
| `kind` | string | MUST | `"device-status"`. |
| `deviceId` | string | MUST | The device's id at the receiver (for example from a device registry), or the producer's stable station id. |
| `at` | string | MUST | When the report was taken, ISO 8601 with offset. |
| `battery` | object | MAY | `percent` (0 to 100), `volts`, `charging`. |
| `storage` | object | MAY | `freeMb`, `totalMb`. |
| `temperatureC` | number | MAY | Device or enclosure temperature. |
| `uptimeSeconds` | integer | MAY | Time since the last start. |
| `network` | object | MAY | `type` (free text: `4g`, `wifi`, `ethernet`, `lora`, `none`) and `signalDbm`. |
| `queue` | object | MAY | `pending`: detections recorded but not yet delivered. |
| `software` | object | MAY | Component name to version string. |
| `location` | object | MAY | `latitude`, `longitude`. Producers SHOULD leave it out unless the receiver needs it; the same privacy rules as `deployment` apply. |

## 11. Versioning

The `wdx` field carries the spec version: `"0.1"`, `"0.2"`, `"0.3"`, `"0.4"` or `"0.5"`. Version 0.2 only adds optional fields (`detection.pipeline`, `media.region`), so every v0.1 event is also valid under the v0.2 schema. Version 0.3 adds optional fields (`detection.observationMethod`, `detection.individualCount`, `source.provider`, `source.trusted`, `source.providerUrl`, `source.occurrenceId`, `source.institutionCode`), the `order` rank, and relaxes `confidence` (omitted when the relaying system has none) and, for human observations, `classifier`, so every v0.1 and v0.2 event is valid under the v0.3 schema. A v0.3 human observation without `confidence` is not valid under the v0.2 schema, which is why it carries `"wdx": "0.3"`. Version 0.4 adds only the optional `dataset` object, so every earlier event is valid under the v0.4 schema. Version 0.5 adds only the optional `group` object, so every earlier event is valid under the v0.5 schema. See CHANGELOG.md. Within 0.x, breaking changes MAY occur at each minor version. From 1.0, breaking changes require a major version. Consumers SHOULD accept any 0.x event on a best-effort basis.
