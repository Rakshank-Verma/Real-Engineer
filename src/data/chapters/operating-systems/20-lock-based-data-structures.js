export default {
  id: "lock-based-data-structures",
  number: 20,
  title: "Lock-based concurrent data structures",
  short: "Counters, lists, queues",
  summary:
    "Adding a lock makes a data structure thread-safe, but where you put the locks decides whether it scales. Work through concurrent counters (including the approximate counter), linked lists, queues and hash tables, and learn the rules of thumb for concurrent design.",
  minutes: 11,
  objectives: [
    "Make a counter thread-safe and explain why a single lock scales poorly",
    "Explain the approximate (sloppy) counter and its accuracy-performance trade-off",
    "Compare one-lock lists, hand-over-hand locking and the two-lock queue",
    "Explain why a hash table with a lock per bucket scales well, and when to stop adding concurrency",
  ],
  walkthrough: {
    title: "The approximate counter",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "c0", label: "CPU 0 local", sub: "own lock · count 3", kind: "cpu", x: 140, y: 70,
          info: "Each CPU increments its own local counter under its own lock. No contention with other CPUs." },
        { id: "c1", label: "CPU 1 local", sub: "own lock · count 4", kind: "cpu", x: 140, y: 190,
          info: "Same for every CPU." },
        { id: "c2", label: "CPU 2 local", sub: "own lock · count 5 → flush", kind: "cpu", x: 140, y: 310,
          info: "When a local count reaches the threshold S (here 5), it's added to the global counter and reset to 0." },
        { id: "global", label: "Global counter", sub: "global lock", kind: "memory", x: 520, y: 190,
          info: "Updated only once every S local increments, so its lock is rarely contended." },
        { id: "reader", label: "Reader", sub: "sees the global value", kind: "chart", x: 790, y: 190,
          info: "Reading the global counter is cheap but may lag by up to (number of CPUs × S)." },
      ],
      edges: [
        ["c0", "global", { dashed: true }],
        ["c1", "global", { dashed: true }],
        ["c2", "global", { label: "add 5" }],
        ["global", "reader"],
      ],
      steps: [
        { title: "Local increments", text: "Threads update the counter of the CPU they're running on, each with its own lock. They scale perfectly.", add: ["c0", "c1", "c2"], focus: ["c0", "c1", "c2"] },
        { title: "Flush at the threshold", text: "When CPU 2's local count hits S = 5, it takes the global lock, adds 5, and resets to 0.", add: ["global"], focus: ["c2", "global"], flows: ["c2>global"] },
        { title: "Read approximately", text: "Readers see the global counter, which can be behind by up to CPUs × S. Larger S means faster but less accurate.", add: ["reader"], focus: ["reader"], flows: ["global>reader"] },
      ],
    },
  },
  sections: [
    {
      id: "counter",
      title: "Concurrent counters",
      kicker: "Correct first, then scalable",
      blocks: [
        { type: "p", text: "The simplest thread-safe counter wraps each operation with one lock. It's correct, but on a multi-core machine it doesn't **scale**: with four threads each doing a million increments, it's many times slower than one thread doing them, because every increment contends for the same lock and the same cache line. The goal is **perfect scaling**: four threads on four CPUs finishing four times the work in the same time." },
        { type: "p", text: "The **approximate counter** (also called a sloppy counter) keeps one local counter per CPU, each with its own lock, plus a global counter with a lock. Threads update their CPU's local counter; when it reaches a **threshold S**, its value is moved to the global counter. With S around 1,024, performance nearly matches a single thread doing no locking at all, while the global value can be off by at most CPUs × S." },
        { type: "code", lang: "c", code: `void update(counter_t *c, int threadID, int amt) {
    int cpu = threadID % NUMCPUS;
    pthread_mutex_lock(&c->llock[cpu]);
    c->local[cpu] += amt;
    if (c->local[cpu] >= c->threshold) {         // transfer to global
        pthread_mutex_lock(&c->glock);
        c->global += c->local[cpu];
        pthread_mutex_unlock(&c->glock);
        c->local[cpu] = 0;
    }
    pthread_mutex_unlock(&c->llock[cpu]);
}` },
        { type: "insight", tone: "tip", text: "The Linux kernel uses this idea for many statistics (\"per-CPU counters\"). Distributed systems use it too: a rate limiter or like-counter often counts locally and flushes to a shared store periodically." },
      ],
    },
    {
      id: "lists",
      title: "Concurrent linked lists",
      kicker: "Fewer lock paths, fewer bugs",
      blocks: [
        { type: "p", text: "A single lock around list insert and lookup works. One subtle improvement: do work that doesn't touch shared state (like `malloc` for the new node) **before** taking the lock, and structure the code so there's a single unlock path. Error handling with several unlocks is where bugs hide." },
        { type: "p", text: "**Hand-over-hand locking** (lock coupling) gives each node its own lock: while traversing, lock the next node before releasing the current one. It sounds like more concurrency, but taking a lock per node is so expensive that it's usually slower than one list lock. Hybrid schemes (a lock every N nodes) can help." },
        { type: "insight", tone: "warn", text: "More concurrency isn't necessarily faster. Adding locks adds overhead; only measure-driven changes are worth their complexity." },
      ],
    },
    {
      id: "queue-hash",
      title: "Queues and hash tables",
      kicker: "Separating the hot spots",
      blocks: [
        { type: "p", text: "The **Michael and Scott two-lock queue** uses one lock for the head and one for the tail, so enqueuers and dequeuers don't block each other. A **dummy node** at the start separates the head and tail operations so they never touch the same node." },
        { type: "p", text: "A **concurrent hash table** built from a simple list per bucket, each with its own lock, scales very well: threads inserting different keys almost never contend. That's why per-bucket (or per-stripe) locking is the go-to design for concurrent maps, such as older versions of Java's ConcurrentHashMap." },
        { type: "table", head: ["Structure", "Simple design", "Scalable design"], rows: [
          ["Counter", "One lock", "Per-CPU local counters + global (approximate)"],
          ["Linked list", "One lock, single unlock path", "Hand-over-hand (rarely faster in practice)"],
          ["Queue", "One lock", "Separate head and tail locks with a dummy node"],
          ["Hash table", "One lock", "One lock per bucket"],
        ] },
      ],
    },
    {
      id: "advice",
      title: "Rules of thumb",
      kicker: "Designing for concurrency",
      blocks: [
        { type: "list", items: [
          "**Start with one big lock.** It's correct and often fast enough. Sun's and Linux's early SMP kernels used a single big kernel lock.",
          "**Measure before you optimise.** Only split locks where profiling shows contention.",
          "**Watch control flow:** every early return or error path must release the lock.",
          "**Avoid premature optimisation** (Knuth's law): complexity is a cost too.",
        ] },
        { type: "insight", tone: "interview", text: "\"Design a thread-safe counter / cache / map\" is a common senior interview prompt. Walk the same path: a coarse lock first, show where it contends, then shard (per-CPU counters, per-bucket locks), and state the trade-off you accept (approximate reads, more memory, more complex code). Lock-free structures with compare-and-swap are the next step if asked." },
      ],
    },
  ],
  takeaways: [
    "One lock makes a structure correct, but it may not scale across CPUs.",
    "Approximate counters use per-CPU locks and a threshold S to trade accuracy for speed.",
    "Hand-over-hand list locking is usually slower than one lock due to per-node lock overhead.",
    "The two-lock queue lets enqueue and dequeue run concurrently; per-bucket locks make hash tables scale.",
    "Start simple, measure, and add concurrency only where it pays off.",
  ],
  quiz: [
    { q: "Why does a counter with a single lock scale poorly?", options: ["It's incorrect", "Every thread contends for the same lock and cache line", "Locks are slow on one CPU", "It uses too much memory"], answer: 1, why: "All updates serialise on one lock." },
    { q: "In an approximate counter, what does a larger threshold S do?", options: ["Improves accuracy, hurts performance", "Improves performance, makes the global value lag more", "Has no effect", "Causes deadlock"], answer: 1, why: "Fewer transfers to the global counter, but more unflushed counts." },
    { q: "With 4 CPUs and S = 1,024, by how much can the global count lag at most?", options: ["1,024", "About 4,096", "4", "Unbounded"], answer: 1, why: "Each CPU can hold up to S unflushed counts (just under, strictly)." },
    { q: "Why is hand-over-hand locking often slower than one lock for a list?", options: ["It deadlocks", "Acquiring and releasing a lock for every node during traversal is expensive", "It's not correct", "Lists can't be locked per node"], answer: 1, why: "Lock overhead per node outweighs the extra concurrency." },
    { q: "What does the two-lock queue achieve?", options: ["Lock-free operation", "Enqueues and dequeues can proceed at the same time", "FIFO fairness for threads", "Fewer memory allocations"], answer: 1, why: "Separate head and tail locks, with a dummy node, avoid contention between the two ends." },
    { q: "Why does a hash table with a lock per bucket scale well?", options: ["Buckets are cached", "Operations on different buckets don't contend", "It needs no locks", "Hashing is fast"], answer: 1, why: "Contention only happens when threads hit the same bucket." },
    { q: "What's the recommended first step when making a structure thread-safe?", options: ["Use lock-free algorithms", "Add one big lock, then measure", "One lock per field", "Disable interrupts"], answer: 1, why: "Correct and simple first; optimise where profiling shows contention." },
  ],
};
