export default {
  id: "swapping-policies",
  number: 16,
  title: "Swapping: policies",
  short: "Page replacement",
  summary:
    "When memory is full, which page should go? Measure policies by average memory access time, then compare the optimal policy, FIFO, random, LRU and the clock algorithm. See Belady's anomaly, why workloads matter, and what thrashing is and how systems survive it.",
  minutes: 14,
  objectives: [
    "Compute average memory access time and explain why even a small miss rate hurts",
    "Explain the optimal policy and use it as a benchmark",
    "Compare FIFO, random, LRU and clock on different workloads, including Belady's anomaly",
    "Describe dirty-page handling, prefetching, clustering and thrashing",
  ],
  walkthrough: {
    title: "The clock algorithm",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "fault", label: "Page fault", sub: "memory full", kind: "kernel", x: 120, y: 180,
          info: "A page must be evicted to make room." },
        { id: "hand", label: "Clock hand", sub: "points at a frame", kind: "worker", x: 400, y: 180,
          info: "Frames are arranged in a circle. The hand sweeps around them." },
        { id: "used", label: "Use bit = 1", sub: "clear it, move on", kind: "cache", x: 700, y: 80,
          info: "The page was used recently. Give it a second chance: clear its bit and advance the hand." },
        { id: "evict", label: "Use bit = 0", sub: "evict this page", kind: "disk", x: 700, y: 280,
          info: "Not used since the hand last passed: a good approximation of 'least recently used'. Prefer clean pages, since dirty ones must be written to disk first." },
      ],
      edges: [
        ["fault", "hand"],
        ["hand", "used", { label: "bit set" }],
        ["used", "hand", { label: "next frame", dashed: true }],
        ["hand", "evict", { label: "bit clear" }],
      ],
      steps: [
        { title: "Need a victim", text: "A page fault arrives and no frame is free.", add: ["fault", "hand"], focus: ["fault"], flows: ["fault>hand"] },
        { title: "Second chance", text: "The hand looks at a frame whose use bit is 1. The hardware set it when the page was accessed. Clear it and move on.", add: ["used"], focus: ["used"], flows: ["hand>used", "used>hand"] },
        { title: "Evict", text: "The next frame's use bit is 0: it hasn't been touched for a whole sweep. Evict it. Cheap to implement, and close to LRU in practice.", add: ["evict"], focus: ["evict"], flows: ["hand>evict"] },
      ],
    },
  },
  sections: [
    {
      id: "amat",
      title: "Cost of a miss",
      kicker: "Average memory access time",
      blocks: [
        { type: "p", text: "Think of memory as a cache for pages on disk. Its effectiveness is measured by **average memory access time (AMAT)**:" },
        { type: "code", lang: "text", code: `AMAT = T_M + (P_miss × T_D)

T_M = memory access ≈ 100 ns     T_D = disk access ≈ 10 ms

90% hit rate:   100 ns + 0.1   × 10 ms ≈ 1 ms      (10,000× slower than memory)
99.9% hit rate: 100 ns + 0.001 × 10 ms ≈ 10.1 µs   (still 100× slower)` },
        { type: "p", text: "Disk is so much slower than memory that even tiny miss rates dominate. Replacement policy matters a lot." },
        { type: "terms", items: [
          { term: "Compulsory (cold) miss", def: "The first access to a page; unavoidable." },
          { term: "Capacity miss", def: "The cache ran out of space and evicted a page that's needed again." },
          { term: "Conflict miss", def: "Due to limits on where a page can go in hardware caches. Not an issue for the OS's page cache, which is fully associative." },
        ] },
      ],
    },
    {
      id: "policies",
      title: "The policies",
      kicker: "Optimal, FIFO, random, LRU",
      blocks: [
        { type: "p", text: "**Optimal (Belady's MIN)** evicts the page that will be used **furthest in the future**. It needs to see the future, so it can't be implemented, but it's the perfect benchmark: you know how far from ideal your real policy is." },
        { type: "table", head: ["Policy", "Evicts", "Notes"], rows: [
          ["Optimal", "Page used furthest in the future", "Impossible in practice; benchmark only"],
          ["FIFO", "Page that arrived first", "Simple, ignores how often a page is used; suffers Belady's anomaly"],
          ["Random", "A random page", "Simple, no pathological worst case; performance varies"],
          ["LRU", "Least recently used page", "Exploits temporal locality; expensive to track exactly"],
          ["LFU", "Least frequently used page", "Frequency instead of recency"],
          ["Clock", "First page with use bit 0", "Approximates LRU cheaply with one hardware bit"],
        ] },
        { type: "widget", name: "PageReplacementSim" },
        { type: "insight", tone: "warn", text: "**Belady's anomaly:** with FIFO, giving the cache *more* frames can cause *more* misses. The reference string 1 2 3 4 1 2 5 1 2 3 4 5 has 9 misses with 3 frames and 10 with 4. LRU and optimal are **stack policies** (a bigger cache always holds a superset of a smaller one's contents), so they never suffer it." },
      ],
    },
    {
      id: "workloads",
      title: "Workloads change everything",
      kicker: "No single winner",
      blocks: [
        { type: "list", items: [
          "**No locality** (random accesses): every realistic policy performs the same, and hit rate depends only on cache size.",
          "**80-20 workload** (80% of accesses go to 20% of pages): LRU does better than FIFO and random by keeping the hot pages.",
          "**Looping sequential** (cycle through 50 pages with a 49-page cache): LRU and FIFO evict exactly the page needed next, so they get a 0% hit rate. Random does much better. Databases see this pattern often.",
        ] },
        { type: "p", text: "Perfect LRU would need to update a data structure on **every memory access**, far too costly. Hardware instead provides a **use (reference) bit** per page, set on access, and the OS approximates LRU with the clock algorithm. A common refinement also considers the **dirty bit**: evicting a clean page is free, while a dirty one must first be written to disk, so prefer unused, clean pages." },
      ],
    },
    {
      id: "other",
      title: "Other VM policies and thrashing",
      kicker: "Beyond replacement",
      blocks: [
        { type: "list", items: [
          "**Demand paging:** load a page only when it's accessed.",
          "**Prefetching:** if page P is loaded, page P+1 is likely next, so read it too.",
          "**Clustering (grouping) writes:** collect pending dirty pages and write them together, which disks do much more efficiently.",
        ] },
        { type: "p", text: "When the combined **working sets** of all running processes exceed physical memory, the system spends its time paging instead of computing: **thrashing**. Older systems used **admission control**: run fewer processes so their working sets fit. Linux runs an **out-of-memory (OOM) killer** that picks a memory-hungry process and kills it." },
        { type: "insight", tone: "interview", text: "Interviewers love LRU, partly because \"design an LRU cache\" is a coding question (hash map plus doubly linked list, O(1) get and put). Connect it back here: the OS can't afford exact LRU per memory access, so it approximates with use bits and clock." },
      ],
    },
  ],
  takeaways: [
    "AMAT = T_M + P_miss × T_D; because disks are so slow, tiny miss rates dominate.",
    "Optimal evicts the page used furthest in the future; it's the benchmark for real policies.",
    "LRU exploits locality but is expensive; clock approximates it with a use bit.",
    "FIFO can get worse with more memory (Belady's anomaly); looping workloads defeat LRU.",
    "Thrashing happens when working sets exceed memory; systems use admission control or an OOM killer.",
  ],
  quiz: [
    { q: "Memory takes 100 ns, disk 10 ms, and the miss rate is 0.1%. What's the AMAT?", options: ["About 100 ns", "About 10 µs", "About 1 ms", "About 10 ms"], answer: 1, why: "100 ns + 0.001 × 10 ms ≈ 10.1 µs." },
    { q: "What does the optimal replacement policy evict?", options: ["The oldest page", "The least recently used page", "The page that will be used furthest in the future", "A random page"], answer: 2, why: "Belady's MIN needs future knowledge, so it's a benchmark only." },
    { q: "What is Belady's anomaly?", options: ["LRU fails on loops", "With FIFO, more frames can cause more misses", "Random beats optimal", "Thrashing"], answer: 1, why: "FIFO isn't a stack policy." },
    { q: "On a workload that loops over 50 pages with a 49-page cache, which policy does best?", options: ["LRU", "FIFO", "Random", "They're all equal"], answer: 2, why: "LRU and FIFO always evict the page about to be needed." },
    { q: "How does the clock algorithm approximate LRU?", options: ["With timestamps on every access", "With a use bit per page that the hand clears and checks", "With a hash table", "By counting accesses"], answer: 1, why: "Pages unused since the last sweep are evicted." },
    { q: "Why prefer evicting clean pages?", options: ["They're more popular", "They don't need to be written to disk first", "They're smaller", "They're shared"], answer: 1, why: "A dirty page needs a disk write before its frame can be reused." },
    { q: "What is thrashing?", options: ["Disk fragmentation", "Constant paging because working sets exceed physical memory", "TLB flushing", "A crash during a write"], answer: 1, why: "The system spends most of its time moving pages instead of computing." },
  ],
};
