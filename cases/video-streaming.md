# Case Study: Video Streaming Platform

## Overview

This case study describes an on-demand video streaming platform where **creators** upload videos and **viewers** discover and stream them on demand. Unlike live broadcasts, uploaded files are processed asynchronously (in the background after upload completes) so they can play reliably across diverse devices and fluctuating network speeds. The system's central engineering challenge is bridging three distinct workloads: accepting large uploads without saturating application servers, running background **transcoding** (converting raw video into standardized streamable formats and bitrates), and delivering high-volume playback reliably to large audiences.

- **What can a creator do?** Request upload permission, upload raw video directly to durable storage, track lifecycle status, and publish finished videos.
- **What does a viewer expect on Play?** Fast startup, minimal buffering, and smooth quality adaptation matched to their device and bandwidth.
- **Why isn't storing the raw file enough?** Raw uploads vary widely in **codecs** (compression algorithms), **containers** (file wrappers holding audio, video, and metadata), and bitrates. Serving one monolithic file delays startup, degrades seeking, and stalls weak connections; streamable delivery requires segments, multiple qualities, and a **manifest** (an index file describing available renditions and segments).

## Functional Requirements

1. A creator can request time-limited permission to upload a video.
2. A creator can upload a large video directly to object storage without routing file bytes through the application server.
3. The platform stores video metadata and exposes lifecycle status (_uploaded_, _processing_, _ready_, _failed_).
4. The platform processes each uploaded source into multiple playback qualities.
5. A viewer can request playback details for a _ready_ video and is blocked from streaming unready or failed videos.
6. The player switches quality automatically as network conditions change.
7. The platform retries failed processing jobs and exposes a final _failed_ state once retries are exhausted.

## Non-Functional Requirements

- **Availability:** Ready videos stay playable even if an upload component or processing worker fails.
- **Low startup delay:** Playback starts quickly after Play is pressed without downloading the entire file first.
- **Scalability:** Delivery absorbs large concurrent viewership without overloading origin storage or API servers.
- **Durability:** Original uploads and processed outputs survive single-machine or disk failures.
- **Reliability:** Failed processing tasks are detected, retried safely, and escalated when retries run out.
- **Performance:** Video segments are delivered from locations close to viewers rather than forcing every request to the central origin.

Numeric service-level objectives (SLOs) for uptime, startup latency, and peak traffic are not provided in the issue and must be defined separately based on product requirements.

## Capacity Estimates

All calculations below use the given assumptions and decimal units ($1\text{ MB} = 10^6\text{ bytes}$, $1\text{ GB} = 10^3\text{ MB}$, $1\text{ TB} = 10^3\text{ GB}$, $1\text{ PB} = 10^3\text{ TB}$):

| Input                | Given value |
| -------------------- | ----------: |
| Daily viewers        |   1,000,000 |
| Average viewing time |  30 min/day |
| Average bitrate      |      5 Mbps |
| Daily uploads        |       1,000 |
| Average upload size  |      500 MB |

- **A. Daily viewing time:** Each viewer watches $30 \times 60 = 1{,}800\text{ s}$. Across $1{,}000{,}000$ viewers, total viewing time is $1.8 \times 10^9\text{ viewer-seconds/day}$, or $1.8 \times 10^9 \div 3{,}600 = \mathbf{500{,}000\text{ viewer-hours/day}}$.
- **B. Average concurrent viewers:** Spread evenly across $24 \times 60 \times 60 = 86{,}400\text{ s}$, baseline concurrency is $1.8 \times 10^9 \div 86{,}400 \approx \mathbf{20{,}833\text{ viewers}}$. Real traffic clusters around peak hours, so peak concurrency requires a peak-to-average factor not supplied here.
- **C. Average bandwidth:** $20{,}833 \times 5\text{ Mbps} \approx \mathbf{104.2\text{ Gbps}}$ before protocol overhead, bitrate variance, or peak demand. A CDN changes where traffic is served from, not the total bits viewers consume.
- **D. Daily playback transfer:** $(1.8 \times 10^9 \times 5 \times 10^6) \div 8 = \mathbf{1.125 \times 10^{15}\text{ bytes/day}}$ ($\mathbf{1.125\text{ PB/day}}$).
- **E. Raw storage growth:** $1{,}000 \times 500\text{ MB} = \mathbf{500\text{ GB/day}}$ ($\mathbf{0.5\text{ TB/day}}$), equal to **15 TB** over 30 days and **182.5 TB** over 365 days. Processed storage cannot be calculated because rendition count, bitrates, encoding efficiency, and retention policy are unspecified.

## Architecture

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 110, "rankSpacing": 120, "curve": "basis"}}}%%
flowchart TB
    CR("Creator")
    API("API Server<br/>upload and playback permission")
    DB[("Database<br/>video info and status")]
    V("Viewer<br/>video player")

    RAW("Raw Video Storage<br/>original file")
    H("Completion Handler<br/>verifies upload & object identity,<br/>idempotent job publish + retry")
    Q("Message Queue<br/>pending jobs")
    W("Transcoding Workers<br/>make renditions, segments<br/>and manifest")
    DLQ("Dead-Letter Queue<br/>jobs after retry limit")

    OUT("Origin Storage<br/>processed segments + manifest")
    CDN("CDN<br/>copies near viewers")

    CR <-->|"1. ask to upload, get pre-signed URL"| API
    CR -->|"2. upload directly with that URL"| RAW
    RAW -.->|"3. upload completed"| H
    H -.->|"4. publish job (idempotent, retry on fail)"| Q
    Q -->|"5. deliver job to worker"| W
    W -.->|"retryable failure: retry with backoff"| Q
    Q -.->|"retry limit reached"| DLQ
    W ---->|"6. save all outputs"| OUT
    W -.->|"7. mark READY after all required outputs are saved"| DB

    API <--> DB
    V <-->|"A. press play, get manifest URL"| API
    V -->|"B. get manifest, then segments"| CDN
    CDN -->|"C. only on cache miss"| OUT

    classDef user fill:#DDF5EA,stroke:#7FC4A5,stroke-width:1.5px,color:#24292F,rx:12,ry:12
    classDef server fill:#DCEBFF,stroke:#8FB6E6,stroke-width:1.5px,color:#24292F,rx:12,ry:12
    classDef store fill:#FFF6CC,stroke:#E0C973,stroke-width:1.5px,color:#24292F,rx:12,ry:12
    classDef work fill:#FFE2EC,stroke:#E59DB5,stroke-width:1.5px,color:#24292F,rx:12,ry:12
    classDef net fill:#EAE2FF,stroke:#B29EE6,stroke-width:1.5px,color:#24292F,rx:12,ry:12
    class CR,V user
    class API,H server
    class RAW,OUT,DB store
    class Q,W,DLQ work
    class CDN net
```

- **Creator / Viewer:** End users and client applications uploading or watching videos.
- **API Server:** Handles upload authorization (issuing **pre-signed URLs**, time-limited direct-upload links), metadata operations, and playback permission without proxying raw media bytes.
- **Database:** Stores video metadata and lifecycle states (_processing_, _ready_, _failed_).
- **Raw Video Storage:** Durable object storage holding unmodified original uploads.
- **Completion Handler:** Verifies finished uploads and publishes jobs **idempotently** (safe to repeat without creating duplicate work).
- **Message Queue:** A **message queue** buffers pending jobs asynchronously, decoupling uploads from worker capacity.
- **Transcoding Workers:** Encode source files into multiple renditions, segments, and manifests.
- **Dead-Letter Queue (DLQ):** A **dead-letter queue** isolates exhausted jobs for operator investigation rather than acting as automatic recovery.
- **Origin Storage:** Stores finalized manifests and segments.
- **CDN:** Caches segments near viewers, fetching from origin on misses.

**Why multiple qualities?** **Adaptive bitrate (ABR)** streaming (dynamically switching video quality levels during playback) lets players match bitrates to device capabilities and network throughput.

## Request Flow

Upload completion and video readiness are distinct events: a video can be uploaded completely while still processing.

**Upload and processing:** Steps 1–2 cover upload authorization and direct upload to raw storage using a pre-signed URL. Steps 3–4 cover completion verification and idempotent job publishing to the message queue. Step 5 delivers the job to a transcoding worker. Steps 6–7 save all required outputs to origin storage and mark the video `READY` only after verification; retryable errors loop back with backoff, while exhausted jobs move to the DLQ.

**Playback:** (A) The viewer requests playback permission and the API verifies `READY` status before returning a manifest URL. (B) The player fetches the manifest and sequential segments via the CDN. (C) Edge cache hits serve directly from nearby nodes; misses fetch from origin according to cache policy, and ABR selects the next rendition at segment boundaries.

**How does quality adapt on slow connections?** The player estimates throughput and buffer health, then requests lower-bitrate segments at the next boundary without modifying segments already downloaded.

**How does a CDN improve speed and reduce load?** Edge cache hits reduce latency and origin requests, though concurrent cache misses can still trigger duplicate origin fetches unless request collapsing is enabled.

## Bottlenecks and Failures

| Failure / Bottleneck         | Impact                    | Recovery                                                            |
| ---------------------------- | ------------------------- | ------------------------------------------------------------------- |
| Interrupted upload           | Incomplete file           | Multipart/resumable uploads; verify final object                    |
| Duplicate upload event       | Duplicate jobs            | Idempotency keys; workers handle repeat runs safely                 |
| Queue backlog                | Slow readiness            | Monitor queue depth; scale workers; apply backpressure              |
| Worker crash                 | Stalled job               | Lease/visibility timeout; safe retry on another worker              |
| Repeated transcoding failure | Never `READY`             | Bounded retries; move to DLQ for investigation                      |
| Origin outage                | Write or miss failures    | Transient retries; durable replicated storage                       |
| CDN miss or edge outage      | Higher latency/errors     | Retries; requires configured origin-fallback and routing mechanisms |
| Database outage              | No auth or status updates | Replication, backups, and recovery procedures                       |

**What if processing fails halfway?** Duplicate job delivery and partial crashes are possible, so workers must execute idempotently, never mark a video `READY` until every required output is verified, keep partial artifacts hidden behind unready status, and clean up or overwrite orphaned files before retrying or routing exhausted jobs to the DLQ.

## Trade-offs

- **Direct upload vs. API server upload:** Direct upload keeps large bytes off API servers and protects control-plane responsiveness, at the cost of managing pre-signed URL expiry and completion verification.
- **Asynchronous vs. synchronous processing:** Async processing decouples upload completion from transcoding time and enables independent worker scaling, at the cost of delayed readiness and queue/DLQ management.
- **Multiple renditions vs. single quality:** Multiple renditions improve ABR playback continuity across devices and networks, at the cost of higher compute and storage usage.

## References

1. [HTTP Live Streaming (HLS) — Apple Developer](https://developer.apple.com/streaming/) — Playlists, manifests, segments, and ABR concepts.
2. [MPEG-DASH — DASH Industry Forum](https://dashif.org/) — Open adaptive streaming standard.
3. [Amazon S3 Presigned URLs — AWS Documentation](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) — Time-limited direct upload access.
4. [Amazon CloudFront — AWS Documentation](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html) — CDN edge caching and delivery.
5. [Amazon SQS Dead-Letter Queues — AWS Documentation](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html) — Isolating failed messages for inspection.
