export default {
  id: "afs",
  number: 36,
  title: "The Andrew File System (AFS)",
  short: "Designed for scale",
  summary:
    "Carnegie Mellon's Andrew File System was built to let one server support as many clients as possible. Learn whole-file caching, why the first version didn't scale, how callbacks and file identifiers fixed it, AFS's simple consistency rules, crash recovery, and how it compares with NFS. This chapter closes the course.",
  minutes: 11,
  objectives: [
    "Explain AFS's whole-file caching on the client's local disk",
    "Explain the scaling problems of AFSv1: server-side path traversal and too many status checks",
    "Describe callbacks, file identifiers and the resulting cache-consistency semantics",
    "Explain crash recovery with callbacks and compare AFS with NFS",
  ],
  walkthrough: {
    title: "Callbacks in AFSv2",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "c1", label: "Client 1", sub: "cached copy + callback", kind: "client", x: 130, y: 90,
          info: "Fetched the whole file to its local disk. The server promised to tell it if the file changes, so it can use its copy without asking." },
        { id: "server", label: "AFS server", sub: "tracks callbacks", kind: "server", x: 450, y: 190,
          info: "Remembers which clients cache which files. This is state, unlike NFS, and it makes the server far less busy." },
        { id: "c2", label: "Client 2", sub: "edits and closes", kind: "client", x: 130, y: 290,
          info: "Writes go to its local copy. On close, the whole file is sent back to the server." },
        { id: "disk", label: "Local disk cache", sub: "whole files", kind: "disk", x: 760, y: 190,
          info: "Clients cache entire files on their local disks, so later opens may need no server contact at all." },
      ],
      edges: [
        ["c1", "server", { label: "fetch + callback", dashed: true }],
        ["c2", "server", { label: "store on close" }],
        ["server", "c1", { label: "break callback" }],
        ["c1", "disk", { dashed: true }],
      ],
      steps: [
        { title: "Fetch and register a callback", text: "Client 1 opens a file, fetches the whole thing, caches it on local disk, and the server records a callback.", add: ["c1", "server", "disk"], focus: ["c1"], flows: ["c1>server", "c1>disk"] },
        { title: "Work locally", text: "Reads and writes use the local copy. Reopening the file needs no server contact while the callback is valid.", focus: ["disk"] },
        { title: "Another client stores", text: "Client 2 edits its own copy and, on close, sends the whole file to the server.", add: ["c2"], focus: ["c2"], flows: ["c2>server"] },
        { title: "Break the callback", text: "The server tells client 1 its copy is stale. The next open refetches the new version.", focus: ["server"], flows: ["server>c1"] },
      ],
    },
  },
  sections: [
    {
      id: "v1",
      title: "AFS version 1",
      kicker: "Whole-file caching",
      blocks: [
        { type: "p", text: "AFS's main goal was **scale**: how many clients can one server support? Its key idea is **whole-file caching on the client's local disk**. On open(), the client fetches the entire file and stores it locally; reads and writes go to the local copy with no network traffic; on close(), if the file was modified, the whole file is sent back." },
        { type: "p", text: "AFSv1 checked freshness on every open with a **TestAuth** message, and sent **full pathnames** to the server, which did all the directory traversal itself." },
        { type: "list", items: [
          "**Path traversal costs:** the server spent much of its CPU walking directory paths for every client.",
          "**Too many TestAuth messages:** most of the traffic just asked \"has this file changed?\", and the answer was almost always no.",
          "**Load imbalance** and a single process per client added more overhead. Measurements showed a server could support only about 20 clients.",
        ] },
      ],
    },
    {
      id: "v2",
      title: "AFS version 2",
      kicker: "Callbacks and FIDs",
      blocks: [
        { type: "p", text: "**Callbacks** reversed the protocol: instead of clients polling, the server promises to notify a client when a file it caches is modified. Until then, the client can assume its copy is valid. This is like replacing polling with interrupts, and it eliminated most server traffic." },
        { type: "p", text: "**File identifiers (FIDs)**, similar to NFS file handles (volume, file and a uniquifier), replaced pathnames. The client now walks paths itself, caching each directory and setting a callback on it, so the server no longer traverses directories." },
        { type: "p", text: "With these changes, AFSv2 performed almost as well as a local file system when files were cached, and a server could support around 50 clients, far more than v1." },
      ],
    },
    {
      id: "consistency",
      title: "Cache consistency and crash recovery",
      kicker: "Simple rules",
      blocks: [
        { type: "list", items: [
          "**Between machines:** updates become visible at the server, and other cached copies are invalidated, when the updated file is **closed**.",
          "**On the same machine:** writes are immediately visible to other processes, as in a local file system.",
          "**Concurrent writers:** if two clients modify the same file, the **last one to close wins**: the whole file from the last close replaces the other. Updates aren't merged at block level. Applications needing more must use explicit locking.",
        ] },
        { type: "p", text: "**Crash recovery** is more involved than in NFS. A client that was down may have missed a callback break, so on reboot it treats its cached files as suspect and checks with the server (TestAuth) before using them. If the server crashes, it loses its callback records (kept in memory), so every client must realise the server restarted (via a message or heartbeats) and revalidate its caches." },
      ],
    },
    {
      id: "compare",
      title: "AFS vs NFS, and course wrap-up",
      kicker: "Two philosophies",
      blocks: [
        { type: "table", head: ["", "NFS (v2)", "AFS (v2)"], rows: [
          ["Server state", "Stateless", "Stateful (callbacks)"],
          ["Caching", "Blocks in client memory", "Whole files on client local disk"],
          ["Freshness check", "GETATTR with attribute cache", "Server breaks callbacks"],
          ["Visibility", "Flush-on-close, attribute timeouts", "On close; last closer wins"],
          ["Crash recovery", "Trivial: retry", "Clients revalidate caches"],
          ["Large file, small read", "Fast: fetch only needed blocks", "Slow: fetch the whole file first"],
          ["Repeated access", "May re-fetch", "Local disk speed"],
        ] },
        { type: "p", text: "AFS also introduced a **global namespace** (every client sees the same file tree), stronger **security** with Kerberos authentication, **access control lists**, and administrative tools for moving volumes between servers. Its ideas influenced later systems, including NFSv4 and many cloud file and sync services that cache whole files locally." },
        { type: "insight", tone: "interview", text: "This contrast is a perfect closing interview topic: **polling vs push invalidation** (GETATTR vs callbacks), **stateless vs stateful servers** (easy recovery vs efficient caching), and **caching granularity**. The same trade-offs appear in CDN invalidation, client caches in mobile apps, and distributed caches like Redis with pub/sub invalidation." },
        { type: "insight", tone: "tip", text: "You've reached the end of the course. The three easy pieces were virtualization (processes, scheduling, virtual memory), concurrency (threads, locks, condition variables, semaphores) and persistence (devices, file systems, crash consistency), plus a taste of distribution. Revisit chapters through the simulations: rerunning them with different settings is the fastest way to review." },
      ],
    },
  ],
  takeaways: [
    "AFS caches whole files on the client's local disk and sends them back on close.",
    "AFSv1 didn't scale: servers did path traversal and handled constant TestAuth checks.",
    "AFSv2's callbacks let the server notify clients of changes; FIDs moved path traversal to clients.",
    "Updates become visible on close, and the last closer wins for concurrent writers.",
    "AFS trades a stateful server and harder crash recovery for far better scalability than NFS.",
  ],
  quiz: [
    { q: "What does AFS cache on the client?", options: ["Individual blocks in memory", "Whole files on the local disk", "Only directories", "Nothing"], answer: 1, why: "Reads and writes then work on the local copy." },
    { q: "What were AFSv1's main scaling problems?", options: ["Slow disks", "Server-side path traversal and too many TestAuth (freshness) messages", "No caching", "Too much encryption"], answer: 1, why: "Most server work was traversing paths and answering 'not changed'." },
    { q: "What is a callback in AFSv2?", options: ["A client function pointer", "A server promise to notify a client when a cached file changes", "A retry timer", "An RPC reply"], answer: 1, why: "It replaces polling with server-pushed invalidation." },
    { q: "Two clients edit the same file and close it. What's the result in AFS?", options: ["Changes are merged", "The last one to close wins", "The first one to close wins", "Both get an error"], answer: 1, why: "Whole files replace each other on close." },
    { q: "Why is AFS crash recovery harder than NFS's?", options: ["AFS has no logs", "The server's callback state is lost, and clients may have missed invalidations, so caches must be revalidated", "AFS uses UDP", "It isn't"], answer: 1, why: "State makes caching efficient but recovery more complex." },
    { q: "Which workload favours NFS over AFS?", options: ["Repeatedly reading the same small file", "Reading a few bytes of a huge file once", "Working on files offline", "Many clients rereading files"], answer: 1, why: "AFS would fetch the entire file first." },
    { q: "Roughly how many clients could an AFSv2 server support compared with v1's about 20?", options: ["About 10", "About 50", "About 1,000", "Unlimited"], answer: 1, why: "Callbacks and FIDs greatly reduced server load." },
  ],
};
