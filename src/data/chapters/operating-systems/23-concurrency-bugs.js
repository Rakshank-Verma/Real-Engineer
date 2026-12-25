export default {
  id: "concurrency-bugs",
  number: 23,
  title: "Common concurrency problems",
  short: "Atomicity, order & deadlock",
  summary:
    "What bugs do real concurrent programs have? A study of MySQL, Apache, Mozilla and OpenOffice found most are atomicity or order violations, plus deadlocks. Learn to recognise and fix each kind, the four conditions for deadlock, and the strategies for preventing, avoiding, or detecting and recovering from it.",
  minutes: 13,
  objectives: [
    "Recognise and fix atomicity-violation and order-violation bugs",
    "State the four conditions necessary for deadlock",
    "Prevent deadlock by breaking each condition, especially with lock ordering",
    "Explain deadlock avoidance (the banker's algorithm idea) and detection and recovery",
  ],
  walkthrough: {
    title: "A deadlock cycle",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "t1", label: "Thread 1", sub: "holds L1, wants L2", kind: "thread", x: 160, y: 90,
          info: "Thread 1 locked L1 first and now waits for L2." },
        { id: "l1", label: "Lock L1", sub: "held by T1", kind: "lock", x: 680, y: 90,
          info: "Held by thread 1." },
        { id: "t2", label: "Thread 2", sub: "holds L2, wants L1", kind: "thread", x: 680, y: 270,
          info: "Thread 2 locked L2 first and now waits for L1." },
        { id: "l2", label: "Lock L2", sub: "held by T2", kind: "lock", x: 160, y: 270,
          info: "Held by thread 2. Each thread waits for a lock the other holds: a cycle, so neither can ever proceed." },
      ],
      edges: [
        ["l1", "t1", { label: "held by" }],
        ["t1", "l2", { label: "waits for", dashed: true }],
        ["l2", "t2", { label: "held by" }],
        ["t2", "l1", { label: "waits for", dashed: true }],
      ],
      steps: [
        { title: "Thread 1 takes L1", text: "Thread 1 runs lock(L1) and is then interrupted.", add: ["t1", "l1"], focus: ["l1"], flows: ["l1>t1"] },
        { title: "Thread 2 takes L2", text: "Thread 2 runs lock(L2).", add: ["t2", "l2"], focus: ["l2"], flows: ["l2>t2"] },
        { title: "Each waits for the other", text: "Thread 1 calls lock(L2) and blocks; thread 2 calls lock(L1) and blocks. The wait-for graph has a cycle. Fix it by having every thread acquire L1 before L2.", focus: ["t1", "t2"], flows: [["t1>l2", "t2>l1"]] },
      ],
    },
  },
  sections: [
    {
      id: "study",
      title: "What bugs exist",
      kicker: "Evidence from real software",
      blocks: [
        { type: "p", text: "A study by Lu and colleagues examined 105 concurrency bugs from MySQL, Apache, Mozilla and OpenOffice. 74 were **non-deadlock** bugs and 31 were **deadlocks**. Of the non-deadlock bugs, **97%** were one of two kinds: atomicity violations or order violations. Knowing these patterns helps you spot them in code review." },
      ],
    },
    {
      id: "non-deadlock",
      title: "Non-deadlock bugs",
      kicker: "Atomicity and order violations",
      blocks: [
        { type: "p", text: "An **atomicity violation**: the code assumes a sequence of accesses happens atomically, but nothing enforces it. This MySQL-style bug checks a pointer and then uses it, while another thread can clear it in between:" },
        { type: "code", lang: "c", code: `// Thread 1                               // Thread 2
if (thd->proc_info) {                      thd->proc_info = NULL;
    fputs(thd->proc_info, ...);  // may crash: NULL now
}
// Fix: wrap both threads' accesses in the same lock.` },
        { type: "p", text: "An **order violation**: the code assumes A always happens before B, but nothing enforces the order. Here thread 2 can run before thread 1 has initialised `mThread`:" },
        { type: "code", lang: "c", code: `// Thread 1                               // Thread 2
void init() {                              void mMain() {
    mThread = PR_CreateThread(mMain, ...);     mState = mThread->State;  // may be NULL
}                                          }
// Fix: thread 2 waits on a condition variable (or semaphore)
//      until thread 1 sets mtInit = 1 and signals.` },
        { type: "widget", name: "RaceConditionSim" },
      ],
    },
    {
      id: "deadlock",
      title: "Deadlock",
      kicker: "Four conditions",
      blocks: [
        { type: "p", text: "Deadlock happens when threads each hold a resource and wait for another held by someone else in a cycle. Large systems make it easy: components depend on each other, and encapsulation hides the locks. Java's `v1.addAll(v2)` locks both vectors; if another thread calls `v2.addAll(v1)` at the same time, they can deadlock." },
        { type: "table", head: ["Condition", "Meaning", "Prevention"], rows: [
          ["Mutual exclusion", "Threads claim exclusive control of resources", "Lock-free designs using compare-and-swap"],
          ["Hold-and-wait", "Threads hold resources while waiting for others", "Acquire all locks at once (under a global prevention lock)"],
          ["No preemption", "Resources can't be forcibly taken", "trylock(): if the second lock fails, release the first and retry (watch out for livelock; add random backoff)"],
          ["Circular wait", "A cycle of threads, each waiting for the next", "A total (or partial) order on lock acquisition"],
        ] },
        { type: "p", text: "All four must hold for deadlock to occur, so breaking any one prevents it. **Lock ordering** is the most practical. The Linux kernel documents lock orders in comments (for example, in its memory-mapping code). When locks are passed in dynamically, order them by **address**: always lock the lower address first." },
        { type: "code", lang: "c", code: `void do_something(mutex_t *m1, mutex_t *m2) {
    if (m1 > m2) { lock(m1); lock(m2); }   // consistent order by address
    else         { lock(m2); lock(m1); }   // (assumes m1 != m2)
}` },
      ],
    },
    {
      id: "avoid-detect",
      title: "Avoidance, detection and recovery",
      kicker: "When prevention isn't practical",
      blocks: [
        { type: "p", text: "**Avoidance via scheduling:** if the scheduler knows which locks each thread might take, it can avoid running threads together when doing so could deadlock. Dijkstra's **banker's algorithm** is the classic version. It's only practical in limited settings (embedded systems with known workloads), and it limits concurrency." },
        { type: "p", text: "**Detect and recover:** let deadlocks happen occasionally, then detect them by building a resource graph and finding cycles, and recover by aborting or restarting something. Databases do exactly this: they detect a cycle among transactions and abort one, which retries." },
        { type: "insight", tone: "interview", text: "Name the four Coffman conditions, then give practical fixes: a global lock order (by address if needed), trylock with backoff, timeouts, holding as few locks as possible, and never calling unknown code while holding a lock. If the interviewer mentions databases, describe deadlock detection with a wait-for graph and transaction abort." },
      ],
    },
  ],
  takeaways: [
    "Most non-deadlock concurrency bugs are atomicity violations or order violations.",
    "Fix atomicity violations with locks and order violations with condition variables or semaphores.",
    "Deadlock needs all four conditions: mutual exclusion, hold-and-wait, no preemption and circular wait.",
    "A consistent lock order (by address if needed) is the most practical prevention.",
    "Avoidance needs global knowledge; databases detect cycles and abort a transaction.",
  ],
  quiz: [
    { q: "A thread checks if (ptr) then uses ptr, while another thread sets ptr = NULL. What kind of bug is this?", options: ["Order violation", "Atomicity violation", "Deadlock", "Livelock"], answer: 1, why: "The check and use were assumed to be atomic." },
    { q: "Thread 2 uses a variable that thread 1 is supposed to initialise first, but nothing enforces it. What kind of bug?", options: ["Atomicity violation", "Order violation", "Deadlock", "Priority inversion"], answer: 1, why: "Fix it by waiting on a condition variable or semaphore." },
    { q: "Which is NOT one of the four conditions for deadlock?", options: ["Mutual exclusion", "Hold-and-wait", "Starvation", "Circular wait"], answer: 2, why: "The fourth is no preemption." },
    { q: "What's the most practical deadlock prevention technique?", options: ["Removing all locks", "Acquiring locks in a consistent global order", "Using a faster CPU", "Banker's algorithm everywhere"], answer: 1, why: "It breaks circular wait." },
    { q: "How can you order locks passed as function arguments?", options: ["Alphabetically", "By their memory address", "Randomly", "You can't"], answer: 1, why: "Always lock the lower (or higher) address first." },
    { q: "What risk comes with the trylock-and-release approach?", options: ["Deadlock", "Livelock, where threads keep retrying without progress", "Data races", "Memory leaks"], answer: 1, why: "Random backoff reduces it." },
    { q: "How do databases usually handle deadlock?", options: ["Prevent it with lock ordering", "Detect cycles in the wait-for graph and abort a transaction", "Ignore it", "Use one global lock"], answer: 1, why: "The aborted transaction can retry." },
  ],
};
