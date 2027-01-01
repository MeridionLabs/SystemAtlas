# Case Study: URL Shortener

## 1. Overview

A URL shortener turns a long web address into a short one that's easier to share.

- Original: `https://example.com/products/category/electronics/smartphones`
- Short: `https://short.ly/00aB9x`

When someone opens the short link, the service looks up where it points and sends them there.

Three kinds of people use it:

- **Link creators**, who make short links.
- **Visitors**, who open them.
- **Administrators**, who deal with broken or abusive links.

The main challenge is to store each mapping safely and look it up quickly, even when traffic is heavy. This is a read-heavy system: a link is created once but may be opened many times.

## 2. Functional Requirements

| Requirement     | What the system does                              |
| --------------- | ------------------------------------------------- |
| Create link     | Accepts a valid long URL and returns a short one  |
| Generate code   | Gives each link a unique short code               |
| Redirect        | Sends a visitor from the code to the original URL |
| Expiration      | Lets links expire after a set period              |
| Link management | Lets links be disabled or deleted                 |
| Analytics       | Records visits and click counts                   |

| Method | Endpoint   | Purpose                      |
| ------ | ---------- | ---------------------------- |
| POST   | `/shorten` | Create a short link          |
| GET    | `/{code}`  | Redirect to the original URL |
| DELETE | `/{code}`  | Disable a short link         |

Only the link's owner or an administrator should be allowed to disable it. An unknown code returns `404 Not Found`, while an expired or disabled one can return `410 Gone`.

## 3. Non-Functional Requirements

- **Performance:** Redirects should feel instant.
- **Availability:** Existing links should keep working during failures wherever possible.
- **Scalability:** The system should cope with growing traffic.
- **Durability:** Saved mappings must survive restarts and server failures.
- **Uniqueness:** A short code must never point to more than one destination, and codes are never reused.
- **Security:** Submitted URLs are validated, and the service is protected against abuse.

## 4. Capacity Estimates

### Assumptions

| Parameter              | Value      |
| ---------------------- | ---------- |
| New links per month    | 10 million |
| Average opens per link | 100        |
| Retention period       | 5 years    |
| Storage per mapping    | 500 bytes  |
| Days in a month        | 30         |

### Total links

$$10\text{M} \times 12 \times 5 = 600\text{M}$$

We need to hold about 600 million mappings.

### Link creation rate

$$\frac{10{,}000{,}000}{30 \times 24 \times 60 \times 60} \approx 3.86 \text{ per second}$$

### Redirects per month

$$10\text{M} \times 100 = 1\text{B}$$

Each month's new links will be opened about one billion times over their lifetime. Once traffic is steady, that works out to roughly one billion redirects a month across all links.

### Redirect rate

$$\frac{1{,}000{,}000{,}000}{2{,}592{,}000} \approx 386 \text{ per second}$$

This is an average, and real traffic has peaks. If we assume a peak of 10 times the average, we should plan for about 3,900 redirects per second.

### Storage

$$600\text{M} \times 500 \text{ bytes} = 300 \text{ GB} \approx 279.4 \text{ GiB}$$

This doesn't include indexes, replicas or backups.

### Short-code length

Base62 uses 26 lowercase letters, 26 uppercase letters and 10 digits.

| Code length | Possible codes |
| ----------- | -------------- |
| 4           | 14.78 million  |
| 5           | 916.13 million |
| 6           | 56.80 billion  |
| 7           | 3.52 trillion  |

Five characters would cover 600 million links, but not for long. Codes are never reused, so at 10 million a month they would run out in about 7.6 years. **We use six characters**, which lasts for centuries at this rate.

## 5. Architecture

### Main components

1. **Load balancer:** Spreads all incoming requests across the app servers.
2. **App server:** Handles both link creation and redirects.
3. **Key generator:** Turns a unique number into a Base62 code.
4. **Database:** Permanently stores each code, its URL, owner, status and expiry time.
5. **Cache (Redis):** Keeps popular links close at hand.
6. **Message queue:** Holds click events until they're processed.
7. **Analytics worker:** Counts clicks in the background.

### Diagram

**Creating a short link**

```mermaid
flowchart TB
    C["Link creator"] -->|"POST /shorten"| LB["Load balancer"]
    LB --> APP["API server<br/>validates URL"]
    APP --> ALLOC["ID allocation<br/>next ID from reserved block"]
    ALLOC -->|"numeric ID"| ENC["Base62 encoding<br/>pad to 6 characters"]
    ENC -->|"short code"| DB[("Database<br/>save mapping")]

    classDef api fill:#cfe2ff,stroke:#5b8bd0,color:#1f2937
    classDef redis fill:#d4edda,stroke:#5a9e6f,color:#1f2937
    classDef database fill:#e6dcf5,stroke:#8b6fc0,color:#1f2937
    classDef idgen fill:#fff3bf,stroke:#c9a227,color:#1f2937
    classDef analytics fill:#ffdfc4,stroke:#d98b4a,color:#1f2937
    class APP api
    class ALLOC,ENC idgen
    class DB database
```

**Following a short link**

```mermaid
flowchart TB
    V["Visitor"] -->|"GET /code"| LB["Load balancer"]
    LB --> APP["API server"]
    APP --> CACHE{"In Redis cache?"}
    CACHE -->|"Hit"| CHECK["Check expiry and status"]
    CACHE -->|"Miss"| DB[("Read database")]
    DB -->|"Found"| FILL["Save to Redis"]
    FILL --> CHECK
    CHECK -->|"Active"| RED["302 redirect"]
    RED -.->|"click event"| MQ["Message queue"]
    MQ --> AN["Analytics worker"]

    classDef api fill:#cfe2ff,stroke:#5b8bd0,color:#1f2937
    classDef redis fill:#d4edda,stroke:#5a9e6f,color:#1f2937
    classDef database fill:#e6dcf5,stroke:#8b6fc0,color:#1f2937
    classDef idgen fill:#fff3bf,stroke:#c9a227,color:#1f2937
    classDef analytics fill:#ffdfc4,stroke:#d98b4a,color:#1f2937
    class APP api
    class CACHE,FILL redis
    class DB database
    class MQ,AN analytics
```

Unknown codes return `404`, and expired or disabled links return `410`.

### Generating short codes

| Method                 | How it works           | Good             | Not so good                         |
| ---------------------- | ---------------------- | ---------------- | ----------------------------------- |
| Sequential ID + Base62 | Encode a unique number | Unique by design | Codes are easy to guess             |
| Random Base62          | Pick random characters | Harder to guess  | Must check for collisions and retry |

We use **sequential IDs**. To avoid every request waiting on one central counter, each app server reserves its own block of numbers:

- Server A: 1 to 1,000,000
- Server B: 1,000,001 to 2,000,000
- Server C: 2,000,001 to 3,000,000

The allocator saves which blocks it has handed out and never issues one twice. If a server crashes, its unused numbers are simply skipped.

Small numbers produce very short codes (ID 1 would become just `1`), so we pad every code with leading zeros to six characters. Reserved words such as `shorten` are never issued as codes.

## 6. Request Flow

### Creating a link

1. The client sends a long URL to `POST /shorten`.
2. The app server validates it.
3. The key generator takes the next ID and encodes it.
4. The database saves the mapping.
5. The service returns the short link.

### Following a link

1. The visitor opens the short link.
2. The load balancer passes the request to an app server.
3. The server checks Redis.
4. On a miss, it reads the database and caches the result.
5. It checks that the link hasn't expired or been disabled.
6. It returns a `302` redirect.
7. It records a click event without making the visitor wait.

When a link is disabled or deleted, its cache entry must be removed too. Each cache entry should also expire no later than the link itself. Otherwise, Redis could keep serving a link that should be dead.

## 7. Bottlenecks and Failures

| Problem           | What could happen                         | How we handle it                                                                                                                           |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Database outage   | Uncached links stop working               | Replication and failover                                                                                                                   |
| Redis outage      | All reads hit the database                | Fall back to it, with capacity to spare                                                                                                    |
| Traffic spike     | Slower responses                          | Add servers and apply rate limits                                                                                                          |
| Cache stampede    | Many requests query the same link at once | Combine them into one query                                                                                                                |
| Duplicate ID      | Two links get the same code               | Enforce a database uniqueness constraint and investigate allocation failures. If a collision occurs, allocate a fresh ID and retry safely. |
| Analytics failure | Clicks are delayed or lost                | Durable queue and retries                                                                                                                  |
| Hot keys          | One popular link overloads a node         | Replicate it or cache it on app servers                                                                                                    |

If the database goes down, cached links can still redirect. Uncached ones will fail, and new links can't be created because there's nowhere safe to save them. Replicas help, but a lagging replica may not yet have the newest links, and they could be lost in a failover unless writes are replicated synchronously.

## 8. Trade-offs

### Sequential or random codes?

Sequential codes are simple and never collide when IDs are allocated correctly, but people can guess their way through them. If links need to be hard to discover, random codes are the better choice.

### Redis or database only?

Redis makes popular links faster and takes load off the database. The price is more infrastructure, more memory and the job of keeping the cache up to date.

### 301 or 302?

A `301` means the move is permanent, and browsers may cache it even without explicit instructions. A `302` is temporary and is normally cached only when the response headers allow it.

We use `302` with `Cache-Control: no-store`, so that visits keep reaching our service. This gives better click counts and lets disabled links take effect for new requests, at the cost of more traffic.

## 9. References

1. [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
2. [Redis documentation](https://redis.io/docs/latest/)
3. [PostgreSQL: Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
4. [Designed to Scale: URL Shortener](https://designed-to-scale.vercel.app/#/design-url-shortener/12)
