export default {
  id: "locks",
  number: 19,
  title: "Locks",
  short: "Spinlocks to futexes",
  summary:
    "How do you build a lock that actually works? Learn what makes a lock good, why disabling interrupts and plain loads and stores fail, and the hardware instructions (test-and-set, compare-and-swap, load-linked/store-conditional, fetch-and-add) behind real locks. Then fix spinning with yield, queues and Linux futexes.",
  minutes: 11,
  objectives: [
    "Evaluate locks on correctness, fairness and performance",
    "Explain why disabling interrupts and naive flag-based locks fail",
    "Build spin locks with test-and-set and compare-and-swap, and a fair ticket lock with fetch-and-add",
    "Explain how yield, sleeping queues, futexes and two-phase locks avoid wasted spinning",
  ],
  walkthrough: {
    title: "Spin, then sleep",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "t", label: "Thread", sub: "lock()", kind: "thread", x: 120, y: 190,
          info: "Wants to enter a critical section." },
        { id: "atomic", label: "Atomic instruction", sub: "test-and-set / CAS", kind: "cpu", x: 420, y: 80,
          info: "The hardware reads the old value and writes the new one as one indivisible step, so two threads can't both see 'free'." },
        { id: "cs", label: "Critical section", sub: "lock acquired", kind: "lock", x: 760, y: 80,
          info: "Only one thread at a time gets here." },
        { id: "queue", label: "Wait queue", sub: "futex in the kernel", kind: "queue", x: 420, y: 300,
          info: "If the lock stays busy, spinning wastes CPU. The thread asks the kernel to sleep until the holder wakes it." },
        { id: "holder", label: "Holder", sub: "unlock()", kind: "thread", x: 760, y: 300,
          info: "On release, the holder wakes one waiter, but only makes a system call if someone is actually waiting." },
      ],
      edges: [
        ["t", "atomic"],
        ["atomic", "cs", { label: "was free" }],
        ["atomic", "queue", { label: "busy too long", dashed: true }],
        ["holder", "queue", { label: "wake one" }],
      ],
      steps: [
        { title: "Try atomically", text: "The thread uses an atomic instruction to set the lock flag and learn its old value in one step.", add: ["t", "atomic"], focus: ["atomic"], flows: ["t>atomic"] },
        { title: "Got it", text: "If the old value was 0 (free), the thread holds the lock and enters the critical section. No system call needed.", add: ["cs"], focus: ["cs"], flows: ["atomic>cs"] },
        { title: "Busy: spin briefly, then sleep", text: "If another thread holds it, spinning a short while may pay off. If not, the thread sleeps in a kernel wait queue instead of burning CPU.", add: ["queue"], focus: ["queue"], flows: ["atomic>queue"] },
        { title: "Wake on release", text: "The holder unlocks and wakes one waiting thread, which retries.", add: ["holder"], focus: ["holder"], flows: ["holder>queue"] },
      ],
    },
  },
  sections: [
    {
      id: "goals",
      title: "What makes a good lock",
      kicker: "Correctness, fairness, performance",
      blocks: [
        { type: "p", text: "A **lock** is a variable that's either **available** (free) or **acquired** (held by exactly one thread, the owner). `lock()` acquires it, waiting if needed; `unlock()` releases it. POSIX calls locks **mutexes**. A fine-grained approach (many locks, each protecting part of the data) allows more concurrency than one coarse lock." },
        { type: "list", items: [
          "**Mutual exclusion:** does it actually keep more than one thread out of the critical section?",
          "**Fairness:** does every waiting thread eventually get the lock, or can some **starve**?",
          "**Performance:** what's the overhead with no contention, with several threads on one CPU, and with threads on many CPUs?",
        ] },
      ],
    },
    {
      id: "failed",
      title: "Approaches that don't work",
      kicker: "Interrupts and plain flags",
      blocks: [
        { type: "p", text: "**Disabling interrupts** around the critical section works on a single CPU, but it's a privileged operation (a greedy program could monopolise the machine), it doesn't work on multiprocessors, lost interrupts can break the system, and it's slow. Kernels use it only briefly for their own data." },
        { type: "code", lang: "c", code: `// BROKEN: a flag with ordinary loads and stores
void lock(lock_t *m) {
    while (m->flag == 1) ;   // spin-wait while held
    m->flag = 1;             // ← an interrupt here lets two threads both proceed
}` },
        { type: "p", text: "Both threads can see `flag == 0` before either sets it, so both enter. It also **spin-waits**, wasting CPU. Software-only algorithms like Dekker's and Peterson's do work with plain loads and stores, but fail on modern hardware with relaxed memory ordering unless you add memory fences. Hardware support is simpler." },
      ],
    },
    {
      id: "hardware",
      title: "Hardware primitives",
      kicker: "Atomic read-modify-write",
      blocks: [
        { type: "code", lang: "c", code: `// Each of these runs atomically in hardware (shown as C for clarity).
int TestAndSet(int *ptr, int new) {           // x86: xchg
    int old = *ptr; *ptr = new; return old;
}
int CompareAndSwap(int *ptr, int expected, int new) {   // x86: cmpxchg
    int actual = *ptr;
    if (actual == expected) *ptr = new;
    return actual;
}
int FetchAndAdd(int *ptr) {                   // x86: lock xadd
    int old = *ptr; *ptr = old + 1; return old;
}

// Spin lock with test-and-set
void lock(lock_t *l)   { while (TestAndSet(&l->flag, 1) == 1) ; }
void unlock(lock_t *l) { l->flag = 0; }

// Ticket lock: fair, FIFO order
void lock(lock_t *l) {
    int myturn = FetchAndAdd(&l->ticket);
    while (l->turn != myturn) ;
}
void unlock(lock_t *l) { l->turn = l->turn + 1; }` },
        { type: "table", head: ["Primitive", "Notes"], rows: [
          ["Test-and-set (atomic exchange)", "Simplest spin lock; correct but not fair (a thread may spin forever)"],
          ["Compare-and-swap", "More powerful; also the basis of lock-free data structures"],
          ["Load-linked / store-conditional", "MIPS, Arm, RISC-V: the store succeeds only if nobody wrote the address since the load"],
          ["Fetch-and-add", "Enables the ticket lock, which guarantees progress for every thread"],
        ] },
        { type: "p", text: "Spin locks are **correct**. They aren't fair (except the ticket lock), and on a single CPU they're terrible: a thread that spins while the holder is descheduled wastes an entire time slice. On many CPUs, with short critical sections, spinning works well." },
      ],
    },
    {
      id: "sleeping",
      title: "Avoiding wasteful spinning",
      kicker: "Yield, queues, futexes",
      blocks: [
        { type: "steps", items: [
          { title: "Just yield", text: "If the lock is held, call `yield()` to give up the CPU. Better than spinning with two threads, but with 100 threads you still pay many context switches, and a thread can still starve." },
          { title: "Queues: sleep instead of spin", text: "Keep a queue of waiting threads. Solaris provides `park()` (sleep) and `unpark(tid)` (wake a specific thread). A guard spin lock protects the queue, and `setpark()` avoids the **wakeup/waiting race** where a thread is woken just before it sleeps and then sleeps forever." },
          { title: "Linux futex", text: "A futex is an integer in user memory plus a kernel wait queue. Lock and unlock are a single atomic instruction when there's no contention; only when the lock is busy does `futex_wait` put the thread to sleep, and `futex_wake` is called only if waiters exist. pthread mutexes on Linux are built this way." },
          { title: "Two-phase locks", text: "Spin for a short while hoping the lock frees soon, then sleep. Combines the best of both when critical sections are usually short." },
        ] },
        { type: "insight", tone: "interview", text: "Common question: **spinlock vs mutex.** Spinlocks burn CPU while waiting, so use them only for very short critical sections on multicore machines, never when the holder might sleep. Mutexes put waiters to sleep, costing a context switch but no wasted CPU. Also mention **priority inversion**: a low-priority holder blocks a high-priority waiter while medium-priority work runs (fixed with priority inheritance; this famously hit the Mars Pathfinder rover)." },
      ],
    },
  ],
  takeaways: [
    "A good lock provides mutual exclusion, fairness and low overhead.",
    "Disabling interrupts and plain-flag locks fail; real locks need atomic hardware instructions.",
    "Test-and-set and compare-and-swap give spin locks; fetch-and-add gives the fair ticket lock.",
    "Spinning wastes CPU on single cores or long waits; sleeping queues and futexes fix that.",
    "Two-phase locks spin briefly, then sleep.",
  ],
  quiz: [
    { q: "Why doesn't a lock made from a plain flag (while flag==1 spin; flag=1) work?", options: ["It's too slow", "Two threads can both see the flag as 0 before either sets it", "Flags can't be shared", "The compiler removes it"], answer: 1, why: "The check and the set aren't atomic." },
    { q: "Why is disabling interrupts a poor general locking mechanism?", options: ["It doesn't stop other threads on other CPUs, and it's privileged", "It's too fair", "It uses too much memory", "It's not supported by hardware"], answer: 0, why: "It only works on one CPU and requires trusting the program." },
    { q: "What does compare-and-swap do?", options: ["Swaps two registers", "Atomically writes a new value only if the current value equals the expected one, returning the old value", "Compares two locks", "Adds one to memory"], answer: 1, why: "It's the basis of spin locks and lock-free algorithms." },
    { q: "Which lock guarantees that every waiting thread eventually gets in, in arrival order?", options: ["Test-and-set spin lock", "Ticket lock", "Disabling interrupts", "Yield lock"], answer: 1, why: "Each thread takes a ticket number and waits for its turn." },
    { q: "Why are spin locks bad on a single CPU?", options: ["They aren't correct", "A spinning thread wastes its whole time slice while the holder can't run", "They need fetch-and-add", "They cause deadlock"], answer: 1, why: "The holder can only release the lock when it gets the CPU back." },
    { q: "What's the advantage of a Linux futex?", options: ["It never sleeps", "Uncontended lock and unlock need no system call", "It's always fair", "It works without atomic instructions"], answer: 1, why: "The kernel is involved only when there's contention." },
    { q: "What is priority inversion?", options: ["Low-priority threads run first by design", "A high-priority thread waits for a lock held by a low-priority thread that can't run because of medium-priority work", "A scheduling policy", "A deadlock"], answer: 1, why: "Priority inheritance temporarily boosts the holder." },
  ],
};
