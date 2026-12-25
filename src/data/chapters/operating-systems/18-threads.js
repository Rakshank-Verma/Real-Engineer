export default {
  id: "threads",
  number: 18,
  title: "Concurrency and the thread API",
  short: "Threads & race conditions",
  summary:
    "A thread is like a process that shares its address space with others. Threads make programs faster and more responsive, but they also make results depend on timing. See exactly how a simple counter goes wrong, learn the vocabulary of race conditions and critical sections, and meet the POSIX threads API.",
  minutes: 14,
  objectives: [
    "Explain how threads differ from processes, including per-thread stacks and registers",
    "Give the two main reasons to use threads: parallelism and overlapping I/O",
    "Explain race conditions, critical sections, mutual exclusion and atomicity with the counter example",
    "Use pthread_create, pthread_join, mutexes and condition variables correctly",
  ],
  walkthrough: {
    title: "Two threads, one counter",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "t1", label: "Thread 1", sub: "own registers + stack", kind: "thread", x: 140, y: 90,
          info: "Each thread has its own program counter, registers and stack. Switching between threads of the same process doesn't change the page table." },
        { id: "t2", label: "Thread 2", sub: "own registers + stack", kind: "thread", x: 140, y: 290,
          info: "Runs the same code on the same shared data." },
        { id: "sched", label: "Scheduler", sub: "can interrupt anywhere", kind: "kernel", x: 450, y: 190,
          info: "A timer interrupt can switch threads between any two instructions, including in the middle of counter = counter + 1." },
        { id: "counter", label: "counter", sub: "shared memory · 50", kind: "memory", x: 760, y: 190,
          info: "Both threads load, add and store this one variable. If their instructions interleave, an increment is lost." },
      ],
      edges: [
        ["t1", "counter", { label: "load / store" }],
        ["t2", "counter", { label: "load / store" }],
        ["sched", "t1", { dashed: true }],
        ["sched", "t2", { dashed: true }],
      ],
      steps: [
        { title: "Thread 1 loads", text: "Thread 1 loads counter (50) into its register and adds 1, giving 51 in its register.", add: ["t1", "counter"], focus: ["t1"], flows: ["t1>counter"] },
        { title: "Interrupted", text: "Before it can store, a timer interrupt switches to thread 2. Thread 1's register (51) is saved in its thread control block.", add: ["sched", "t2"], focus: ["sched"], flows: ["sched>t2"] },
        { title: "Thread 2 increments", text: "Thread 2 loads 50, adds 1 and stores 51.", focus: ["t2"], flows: ["t2>counter"] },
        { title: "Lost update", text: "Thread 1 resumes and stores its 51. Two increments ran, but counter went from 50 to 51.", focus: ["counter"], flows: ["sched>t1", "t1>counter"] },
      ],
    },
  },
  sections: [
    {
      id: "threads",
      title: "What a thread is",
      kicker: "Multiple points of execution",
      blocks: [
        { type: "p", text: "A classic process has a single **thread** of execution: one program counter. A **multi-threaded** program has several, each running independently but **sharing the same address space**: the same code, heap and global variables." },
        { type: "list", items: [
          "Each thread has its own **registers** and **program counter**, saved in a **thread control block (TCB)** on a switch.",
          "Each thread has its **own stack** in the shared address space, holding its local variables and call frames (sometimes called thread-local storage).",
          "Switching between threads of the same process **doesn't change the page table**, so it's cheaper than switching processes.",
        ] },
        { type: "compare", columns: [
          { title: "Processes", tone: "blue", points: [
            "Separate address spaces: strong isolation",
            "Communicate through pipes, sockets, shared memory",
            "Higher creation and switch cost",
          ] },
          { title: "Threads", tone: "violet", points: [
            "Shared address space: easy data sharing",
            "Communicate through shared variables (with synchronisation)",
            "Cheaper to create and switch; one crash kills all",
          ] },
        ] },
      ],
    },
    {
      id: "why",
      title: "Why use threads?",
      kicker: "Parallelism and overlap",
      blocks: [
        { type: "list", items: [
          "**Parallelism:** split work across CPUs. Adding two large arrays with one thread per core can run close to N times faster. Turning a single-threaded program into one that uses many CPUs is called **parallelization**.",
          "**Avoiding blocking on slow I/O:** while one thread waits for disk or network, others keep working. Web servers and databases rely on this.",
        ] },
        { type: "p", text: "You could use multiple processes instead, but threads share data naturally, which suits programs whose parts work on the same data structures." },
      ],
    },
    {
      id: "race",
      title: "Shared data goes wrong",
      kicker: "Race conditions",
      blocks: [
        { type: "p", text: "Two threads each add 1 to a shared counter 10 million times. The result should be 20 million. It's usually less, and different every run. `counter = counter + 1` compiles to three instructions:" },
        { type: "code", lang: "text", code: `mov 0x8049a1c, %eax    ; load counter into a register
add $0x1, %eax         ; add 1
mov %eax, 0x8049a1c    ; store it back` },
        { type: "p", text: "If a thread is interrupted after the load but before the store, another thread can do its own increment in between, and one update is lost. Step through it yourself:" },
        { type: "widget", name: "RaceConditionSim" },
        { type: "terms", items: [
          { term: "Race condition (data race)", def: "The result depends on the timing of execution; the program is **indeterminate**: output varies from run to run." },
          { term: "Critical section", def: "Code that accesses a shared resource and must not be run by more than one thread at a time." },
          { term: "Mutual exclusion", def: "The guarantee that if one thread is in the critical section, others are kept out." },
          { term: "Atomicity", def: "\"All or nothing\": a sequence of actions appears to happen at once, with no visible intermediate state." },
        ] },
        { type: "p", text: "The hardware could give us an atomic \"increment memory\" instruction, but we can't have a special instruction for every operation (think of updating a B-tree). Instead, hardware provides a few **synchronisation primitives**, and we build general tools on top: **locks** for mutual exclusion and **condition variables** for waiting." },
      ],
    },
    {
      id: "api",
      title: "The POSIX thread API",
      kicker: "pthreads",
      blocks: [
        { type: "code", lang: "c", code: `#include <pthread.h>

void *worker(void *arg) {                       // thread body
    long n = (long) arg;
    pthread_mutex_lock(&lock);
    counter += n;                               // critical section
    pthread_mutex_unlock(&lock);
    return NULL;
}

pthread_t t1, t2;
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
pthread_create(&t1, NULL, worker, (void *) 1);  // start threads
pthread_create(&t2, NULL, worker, (void *) 2);
pthread_join(t1, NULL);                         // wait for them to finish
pthread_join(t2, NULL);` },
        { type: "list", items: [
          "**pthread_create** starts a thread running a function with one `void *` argument. **pthread_join** waits for it and collects its return value.",
          "Never return a pointer to something on the thread's own stack: the stack is gone after it exits.",
          "**Mutexes:** `pthread_mutex_lock`/`unlock` around critical sections. Always initialise them, and check return codes (or use wrappers that do).",
          "**Condition variables:** `pthread_cond_wait(&cond, &lock)` releases the lock and sleeps; `pthread_cond_signal` wakes a waiter. Always wait in a `while` loop that rechecks the condition.",
          "Compile with `-pthread`.",
        ] },
        { type: "insight", tone: "interview", text: "\"Process vs thread\" and \"what is a race condition?\" are among the most common OS interview questions. A precise answer: threads share an address space but have their own stacks and registers; a race happens when the result depends on the interleaving of unsynchronised accesses to shared data, at least one of them a write." },
      ],
    },
  ],
  takeaways: [
    "Threads share an address space but each has its own registers, program counter and stack.",
    "Use threads for parallelism across CPUs and to avoid blocking on I/O.",
    "counter++ is three instructions; interleaving them loses updates (a race condition).",
    "Critical sections need mutual exclusion; hardware primitives let us build locks and condition variables.",
    "pthread_create/join start and wait for threads; mutexes and condition variables synchronise them.",
  ],
  quiz: [
    { q: "What do threads in the same process share?", options: ["Registers", "Stacks", "The address space (code, heap, globals)", "Program counters"], answer: 2, why: "Each thread has its own registers, PC and stack." },
    { q: "Why is switching between threads of the same process cheaper than switching processes?", options: ["Threads have no registers", "The page table (address space) doesn't change", "Threads don't use the TLB", "No scheduler is involved"], answer: 1, why: "The same address space means no page-table switch and less TLB disruption." },
    { q: "Two threads each increment a shared counter 1,000 times without a lock. Which results are possible?", options: ["Exactly 2,000", "Anywhere from far less than 2,000 up to 2,000", "More than 2,000", "Always 1,000"], answer: 1, why: "Lost updates reduce the total, by a varying amount." },
    { q: "What is a critical section?", options: ["Kernel code", "Code that accesses shared resources and must not run concurrently with itself", "The first instruction of a thread", "Code that can't be interrupted"], answer: 1, why: "It needs mutual exclusion." },
    { q: "What does atomicity mean?", options: ["Running on one CPU", "A set of actions happens all at once or not at all, with no visible middle state", "Using small data types", "Never being preempted"], answer: 1, why: "Atomic operations can't be observed half-done." },
    { q: "What's wrong with returning a pointer to a local variable from a thread function?", options: ["Nothing", "The thread's stack is freed when it exits, so the pointer dangles", "pthread_join can't read pointers", "It causes a race condition"], answer: 1, why: "Return heap memory or write into a caller-provided buffer instead." },
    { q: "Why should pthread_cond_wait always be called in a while loop?", options: ["For performance", "The condition may not hold when the thread wakes, so it must recheck", "It's a syntax requirement", "To avoid deadlock"], answer: 1, why: "Spurious wakeups and other threads can change the state before it runs." },
  ],
};
