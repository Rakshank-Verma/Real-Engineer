export default {
  id: "multiprocessor-scheduling",
  number: 7,
  title: "Multiprocessor scheduling",
  short: "Caches, affinity & queues",
  summary:
    "Modern machines have many cores, and scheduling across them brings new problems: caches that must stay coherent, data that's warm on one core and cold on another, and locks around shared queues. Compare single-queue and multi-queue scheduling, and see how Linux balances load.",
  minutes: 9,
  objectives: [
    "Explain caches, locality and the cache coherence problem on multiprocessors",
    "Explain why synchronisation and cache affinity matter to the scheduler",
    "Compare single-queue (SQMS) and multi-queue (MQMS) multiprocessor scheduling",
    "Describe load imbalance, migration and work stealing",
  ],
  walkthrough: {
    title: "Per-core queues and work stealing",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "q0", label: "Queue 0", sub: "A, C", kind: "queue", x: 160, y: 90,
          info: "Each CPU has its own run queue, so CPUs rarely contend for a lock, and jobs stay on the same CPU (good cache affinity)." },
        { id: "cpu0", label: "CPU 0", sub: "warm cache for A, C", kind: "cpu", x: 460, y: 90,
          info: "Running the same jobs repeatedly keeps their data in this CPU's cache." },
        { id: "q1", label: "Queue 1", sub: "empty", kind: "queue", x: 160, y: 290,
          info: "When jobs finish, one queue can run dry while another is still full: load imbalance." },
        { id: "cpu1", label: "CPU 1", sub: "idle", kind: "cpu", x: 460, y: 290,
          info: "An idle CPU wastes capacity, so it looks for work elsewhere." },
        { id: "steal", label: "Work stealing", sub: "peek at busier queues", kind: "worker", x: 760, y: 190,
          info: "The idle CPU occasionally checks another queue and migrates a job over. Checking too often adds overhead; too rarely leaves imbalance." },
      ],
      edges: [
        ["q0", "cpu0"],
        ["q1", "cpu1"],
        ["cpu1", "steal", { label: "idle" }],
        ["steal", "q0", { label: "migrate C", dashed: true }],
      ],
      steps: [
        { title: "One queue per CPU", text: "Jobs are assigned to a CPU's queue and scheduled locally, using any single-CPU policy like round robin.", add: ["q0", "cpu0", "q1", "cpu1"], focus: ["q0", "q1"], flows: [["q0>cpu0", "q1>cpu1"]] },
        { title: "Load becomes uneven", text: "Queue 1's jobs finished. CPU 1 sits idle while CPU 0 alternates between two jobs.", focus: ["cpu1"] },
        { title: "Steal work", text: "CPU 1 looks at queue 0, sees it's fuller, and migrates job C. Both CPUs are busy again, at the cost of C's cache warmth.", add: ["steal"], focus: ["steal"], flows: ["cpu1>steal", "steal>q0"] },
      ],
    },
  },
  sections: [
    {
      id: "hardware",
      title: "Caches and coherence",
      kicker: "What's different with many CPUs",
      blocks: [
        { type: "p", text: "Each CPU has its own **cache**: small, fast memory holding copies of recently used data. Caches work because of **locality**: **temporal** (data used now will likely be used again soon) and **spatial** (data near something just used will likely be used soon)." },
        { type: "p", text: "With several CPUs sharing one memory, caching creates the **cache coherence** problem. CPU 1 reads address A and caches the value; CPU 2 later reads A from memory and changes it in its own cache. CPU 1's copy is now stale. Hardware solves this with **bus snooping**: each cache watches memory traffic and invalidates or updates its copy when another CPU writes to the same location." },
        { type: "insight", tone: "warn", text: "Coherence makes caches correct, not free. When two CPUs keep writing the same cache line, it bounces between their caches. This even happens to unrelated variables that happen to share a line: **false sharing**, a classic cause of mysteriously slow multithreaded code." },
      ],
    },
    {
      id: "sync-affinity",
      title: "Synchronisation and cache affinity",
      kicker: "Two scheduler concerns",
      blocks: [
        { type: "p", text: "When CPUs access shared data structures (like a shared run queue), even simple operations such as removing an item from a list need **locks** to stay correct. As CPU count grows, contention on those locks hurts performance." },
        { type: "p", text: "A process builds up state in a CPU's cache and TLB while it runs. If it runs on the same CPU next time, it starts fast; if it moves, it has to reload everything. A multiprocessor scheduler should therefore consider **cache affinity**: keep a process on the same CPU when it can." },
      ],
    },
    {
      id: "sqms-mqms",
      title: "Single-queue vs multi-queue scheduling",
      kicker: "Two designs",
      blocks: [
        { type: "compare", columns: [
          { title: "Single-queue (SQMS)", subtitle: "One global run queue", tone: "amber", points: [
            "+ Simple: reuse a single-CPU policy",
            "+ Load is naturally balanced",
            "- Every CPU locks the same queue: poor scalability",
            "- Jobs bounce between CPUs, losing cache affinity (affinity hacks add complexity)",
          ] },
          { title: "Multi-queue (MQMS)", subtitle: "One run queue per CPU", tone: "green", points: [
            "+ Scales: little lock contention",
            "+ Natural cache affinity",
            "- Load imbalance as jobs finish unevenly",
            "- Needs migration (work stealing) to rebalance",
          ] },
        ] },
        { type: "p", text: "With MQMS, if CPU 0 has jobs A and C and CPU 1 has nothing, A and C each get 50% while CPU 1 idles. The fix is **migration**: move jobs between queues. A common technique is **work stealing**: a queue that's low on jobs occasionally peeks at another queue and takes work. Peeking too often brings back the global-lock overhead; peeking too rarely leaves CPUs idle." },
      ],
    },
    {
      id: "linux",
      title: "What Linux does",
      kicker: "Real multiprocessor schedulers",
      blocks: [
        { type: "table", head: ["Scheduler", "Queues", "Idea"], rows: [
          ["O(1) scheduler", "Multiple (per CPU)", "Priority-based, similar to MLFQ"],
          ["CFS", "Multiple (per CPU)", "Proportional share with per-CPU red-black trees and periodic load balancing"],
          ["BFS", "Single", "Proportional share based on earliest eligible virtual deadline"],
        ] },
        { type: "p", text: "Linux balances load hierarchically through **scheduling domains** that mirror the hardware (hyperthreads on a core, cores on a socket, sockets on a NUMA node), preferring migrations that don't cross expensive boundaries. Users can pin threads with `taskset` or `sched_setaffinity()`." },
        { type: "insight", tone: "interview", text: "Questions about scaling a multithreaded service often come back to these ideas: per-core queues beat a single locked queue, keep work on the same core for warm caches, steal work to stay balanced, and watch out for false sharing on hot counters (pad them to separate cache lines)." },
      ],
    },
  ],
  takeaways: [
    "Per-CPU caches need hardware coherence (bus snooping); shared cache lines bounce between CPUs.",
    "Multiprocessor schedulers must handle locking of shared structures and cache affinity.",
    "SQMS is simple and balanced but scales poorly and loses affinity.",
    "MQMS scales and keeps affinity but needs migration, such as work stealing, to fix imbalance.",
    "Linux uses per-CPU queues with hierarchical load balancing across scheduling domains.",
  ],
  quiz: [
    { q: "What is the cache coherence problem?", options: ["Caches are too small", "Different CPUs can hold stale copies of the same memory location", "Caches slow down single-threaded code", "The TLB overflows"], answer: 1, why: "Writes by one CPU must invalidate or update copies in other caches." },
    { q: "What is cache affinity?", options: ["Preferring to run a process on the CPU where its data is already cached", "Binding memory to a disk", "Sharing caches between processes", "A type of lock"], answer: 0, why: "Rerunning on the same CPU avoids reloading cache and TLB state." },
    { q: "Main scalability problem of single-queue multiprocessor scheduling?", options: ["Load imbalance", "Contention on the lock protecting the single shared queue", "No fairness", "Starvation"], answer: 1, why: "Every CPU must lock the same queue to pick a job." },
    { q: "Main problem of multi-queue scheduling?", options: ["Lock contention", "Load imbalance between queues", "Loss of affinity", "It can't use round robin"], answer: 1, why: "Queues drain unevenly, leaving some CPUs idle." },
    { q: "What does work stealing do?", options: ["Kills busy processes", "An underloaded CPU takes jobs from a busier CPU's queue", "Doubles the time slice", "Moves memory between NUMA nodes"], answer: 1, why: "It migrates work to restore balance." },
    { q: "Two threads update different counters that sit in the same cache line, and performance collapses. What's this called?", options: ["Thrashing", "False sharing", "Priority inversion", "Convoy effect"], answer: 1, why: "The shared cache line bounces between CPUs even though the data is unrelated." },
  ],
};
