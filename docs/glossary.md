# System Design Glossary

This page helps beginners understand common system design terms using plain language and everyday examples.

## Availability

How often a system is up and working when users try to access it. High availability means the service stays reachable with very little downtime.

**Example:** A banking app that stays online almost every minute of the year so customers can check their balance at any time has high availability.

## Cache

A fast storage area that keeps a temporary copy of frequently requested data so future requests do not have to fetch it from a slower source again.

**Example:** A news website stores its trending articles in memory so thousands of readers see the homepage right away without loading them from the main database each time.

## Database Replication

Keeping copies of the same database across multiple servers so data stays safe and can be read from more than one place. If one server has trouble, the other copies still hold the information.

**Example:** A music app keeps one main copy of its song library for saving updates and sends extra copies to nearby servers so listeners can browse playlists quickly from anywhere.

## Failover

Automatically switching to a backup server or system when the main one stops working. This helps keep a service running while the broken part is being fixed.

**Example:** If a store's main checkout server crashes during a sale, traffic moves right away to a standby server so shoppers can still pay for their orders.

## Horizontal Scaling

Handling more work by adding more servers instead of upgrading a single machine. The extra servers share the load together so the system can keep growing.

**Example:** When a coffee shop gets busier, it hires more baristas to work side by side rather than asking one barista to make every drink faster.

## Latency

The wait time between sending a request and receiving a response. Lower latency makes an app or website feel quick and responsive.

**Example:** When you tap the play button on a video and it starts playing half a second later, the latency is about half a second.

## Load Balancer

A tool that sits in front of multiple servers and spreads incoming requests evenly among them. It helps keep any single server from getting overloaded and avoids sending users to servers that are down.

**Example:** At a busy airport, a line director sends each traveler to the next open security lane so no single lane gets stuck with everyone.

## Message Queue

A waiting line where tasks or updates are stored until another part of the system is ready to process them. It lets slow or busy jobs finish in the background without making the user wait.

**Example:** When you place a food order online, the app confirms your order right away and puts it in a kitchen queue so the cooks prepare orders one by one.

## Rate Limiting

Setting a limit on how many requests a user or app can make within a certain amount of time. This protects the system from overload, bugs, and unfair use.

**Example:** A login page that allows only five password attempts per minute prevents someone from guessing passwords thousands of times in a row.

## Sharding

Splitting a large database into smaller, separate pieces called shards and storing each piece on its own server. Each server handles only a portion of the data, making the whole database easier to scale.

**Example:** A library with millions of books splits them across separate buildings by the first letter of the author's last name so visitors can find titles faster without crowding one building.

## Throughput

The amount of work a system can finish in a given period of time, such as requests handled per second. Higher throughput means the system can serve more users at once.

**Example:** A highway toll booth that clears 60 cars per minute has higher throughput than one that only clears 20 cars per minute.

## Vertical Scaling

Handling more work by upgrading a single server with more power, such as a faster processor or extra memory. It is simple to set up, though a single machine eventually reaches a physical limit.

**Example:** Instead of opening a second bakery, a baker replaces a small oven with a much bigger oven to bake more loaves at once.
