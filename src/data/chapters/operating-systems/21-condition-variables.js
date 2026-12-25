export default {
  id: "condition-variables",
  number: 21,
  title: "Condition variables",
  short: "Waiting for a condition",
  summary:
    "Locks give mutual exclusion, but threads also need to wait until something becomes true: a child finished, a buffer has data. Learn condition variables, why you must hold the lock and use a while loop, and work through the producer/consumer problem until every bug is gone.",
  minutes: 10,
  objectives: [
    "Explain why spinning on a shared flag is wasteful and how condition variables help",
    "Use wait() and signal() correctly: hold the lock, use a state variable, loop on the condition",
    "Solve the bounded-buffer producer/consumer problem with two condition variables",
    "Explain Mesa vs Hoare semantics and covering conditions (broadcast)",
  ],
  walkthrough: {
    title: "Producer/consumer with two condition variables",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "prod", label: "Producer", sub: "put()", kind: "thread", x: 130, y: 190,
          info: "Adds items. If the buffer is full, it waits on the 'empty' condition variable (waiting for space)." },
        { id: "lock", label: "Mutex", sub: "protects the buffer", kind: "lock", x: 450, y: 60,
          info: "Every check and update of the buffer state happens while holding this lock." },
        { id: "buf", label: "Bounded buffer", sub: "count / MAX", kind: "queue", x: 450, y: 190,
          info: "Shared fixed-size buffer: the classic producer/consumer setup (like a Unix pipe, or a web server's request queue)." },
        { id: "fill", label: "CV fill", sub: "consumers wait here", kind: "bell", x: 450, y: 320,
          info: "Consumers sleep here when the buffer is empty; producers signal it after adding." },
        { id: "cons", label: "Consumer", sub: "get()", kind: "thread", x: 770, y: 190,
          info: "Removes items. If the buffer is empty, it waits on 'fill'; after removing, it signals 'empty'." },
      ],
      edges: [
        ["prod", "buf", { label: "put" }],
        ["buf", "cons", { label: "get" }],
        ["prod", "fill", { label: "signal(fill)" }],
        ["fill", "cons", { dashed: true }],
        ["lock", "buf", { dashed: true }],
      ],
      steps: [
        { title: "Consumer waits", text: "The buffer is empty. The consumer, holding the lock, checks count == 0 in a while loop and calls wait(&fill, &mutex), which releases the lock and sleeps atomically.", add: ["cons", "buf", "fill", "lock"], focus: ["fill"], flows: ["fill>cons"] },
        { title: "Producer adds", text: "The producer takes the lock, puts an item, and signals fill, waking one consumer. Then it releases the lock.", add: ["prod"], focus: ["prod"], flows: ["prod>buf", "prod>fill"] },
        { title: "Consumer rechecks", text: "The woken consumer reacquires the lock before returning from wait, rechecks the condition (another consumer might have grabbed the item), and takes it.", focus: ["cons"], flows: ["buf>cons"] },
        { title: "Signal the other side", text: "After getting, the consumer signals 'empty' to wake a producer waiting for space. Producers and consumers wait on different variables, so the right kind of thread wakes up.", focus: ["buf"] },
      ],
    },
  },
  sections: [
    {
      id: "definition",
      title: "Waiting for a condition",
      kicker: "wait() and signal()",
      blocks: [
        { type: "p", text: "A parent thread wants to wait until its child finishes. It could spin on a shared `done` flag, but that wastes CPU and can even be incorrect. A **condition variable** is an explicit queue that threads put themselves on when some state isn't what they want, and that other threads signal when they change the state." },
        { type: "code", lang: "c", code: `int done = 0;
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t  c = PTHREAD_COND_INITIALIZER;

void thr_exit() {                 // child calls this when finished
    pthread_mutex_lock(&m);
    done = 1;
    pthread_cond_signal(&c);
    pthread_mutex_unlock(&m);
}
void thr_join() {                 // parent waits
    pthread_mutex_lock(&m);
    while (done == 0)
        pthread_cond_wait(&c, &m); // releases m while asleep, reacquires on wake
    pthread_mutex_unlock(&m);
}` },
        { type: "list", items: [
          "**wait()** takes the mutex too: it atomically releases the lock and puts the caller to sleep, and reacquires the lock before returning. That prevents a race where the signal arrives between checking and sleeping.",
          "**Keep a state variable** (`done`). Without it, if the child runs first and signals before the parent waits, the parent sleeps forever: signals aren't remembered.",
          "**Hold the lock when signalling and waiting.** Skipping it opens a window where the parent checks `done`, gets interrupted, the child signals, and the parent then sleeps forever.",
        ] },
      ],
    },
    {
      id: "pc",
      title: "The producer/consumer problem",
      kicker: "The bounded buffer",
      blocks: [
        { type: "p", text: "Producers put items into a shared, fixed-size buffer and consumers take them out. Unix pipes (`grep foo file | wc -l`) and multithreaded servers (one thread accepts requests, workers process them) work like this. Fixing a naive solution takes three steps." },
        { type: "steps", items: [
          { title: "Broken: if instead of while", text: "With one condition variable and `if`, a consumer can be woken, but another consumer sneaks in and empties the buffer before it runs. It then reads an empty buffer. Signalling only **hints** that the state changed; it doesn't guarantee the state when the woken thread runs. These are **Mesa semantics**, and they're what nearly every real system uses." },
          { title: "Still broken: one condition variable", text: "With `while`, a consumer that empties the buffer may signal and wake **another consumer** instead of the producer. Everyone ends up asleep. A signal must wake the right kind of thread." },
          { title: "Correct: two condition variables", text: "Producers wait on `empty` and signal `fill`; consumers wait on `fill` and signal `empty`. Always wait in a `while` loop." },
        ] },
        { type: "code", lang: "c", code: `void *producer(void *arg) {
    for (int i = 0; i < loops; i++) {
        pthread_mutex_lock(&mutex);
        while (count == MAX)
            pthread_cond_wait(&empty, &mutex);
        put(i);
        pthread_cond_signal(&fill);
        pthread_mutex_unlock(&mutex);
    }
}
void *consumer(void *arg) {
    for (int i = 0; i < loops; i++) {
        pthread_mutex_lock(&mutex);
        while (count == 0)
            pthread_cond_wait(&fill, &mutex);
        int tmp = get();
        pthread_cond_signal(&empty);
        pthread_mutex_unlock(&mutex);
        printf("%d\\n", tmp);
    }
}` },
        { type: "insight", tone: "tip", text: "The next chapter solves the same bounded buffer with **semaphores** and includes a simulation you can drive by hand." },
      ],
    },
    {
      id: "covering",
      title: "Covering conditions",
      kicker: "When to broadcast",
      blocks: [
        { type: "p", text: "Consider a memory allocator where threads wait for different amounts of free memory. When some memory is freed, which waiter should be woken? Signalling one might wake a thread asking for 100 bytes when only 50 are free, while another waiting for 10 bytes stays asleep." },
        { type: "p", text: "The fix is `pthread_cond_broadcast()`: wake **all** waiters, and each rechecks its own condition. That's a **covering condition**: it covers every case where a thread should wake, at the cost of waking threads that go straight back to sleep." },
        { type: "insight", tone: "interview", text: "The rule to quote: **always wait in a while loop, while holding the lock.** It handles spurious wakeups and Mesa semantics. Then: use separate condition variables for different conditions, and use broadcast only when you can't tell which waiter should proceed." },
      ],
    },
  ],
  takeaways: [
    "A condition variable is a queue threads sleep on until another thread signals a state change.",
    "wait() atomically releases the lock and sleeps, and reacquires it before returning.",
    "Always keep a state variable, hold the lock, and recheck the condition in a while loop (Mesa semantics).",
    "The bounded buffer needs two condition variables so producers wake consumers and vice versa.",
    "Broadcast (a covering condition) wakes all waiters when you can't tell which one should run.",
  ],
  quiz: [
    { q: "Why does pthread_cond_wait() take a mutex?", options: ["To protect the condition variable's memory", "To release the lock and sleep atomically, avoiding a lost wakeup", "To make it faster", "It doesn't need one"], answer: 1, why: "Otherwise a signal could arrive between checking the condition and sleeping." },
    { q: "Why must thr_join() check a done variable instead of just waiting?", options: ["For speed", "If the child already signalled, the signal is lost and the parent would sleep forever", "To avoid deadlock with other threads", "It's optional"], answer: 1, why: "Condition variables don't remember past signals." },
    { q: "Why use while instead of if around wait()?", options: ["Style only", "Under Mesa semantics the condition may no longer hold when the thread runs", "To loop forever", "It's faster"], answer: 1, why: "Another thread might have changed the state first, and spurious wakeups are possible." },
    { q: "Why does a bounded buffer with one condition variable fail even with while loops?", options: ["Producers can't wait", "A consumer may wake another consumer instead of a producer, and all threads end up asleep", "The buffer overflows", "Locks aren't released"], answer: 1, why: "Signals must be directed at the right kind of waiter." },
    { q: "Producers should wait on which condition variable in the two-CV solution?", options: ["fill", "empty", "Both", "Neither"], answer: 1, why: "They wait for empty space and signal fill after adding." },
    { q: "When is broadcast appropriate?", options: ["Always", "When waiters wait for different conditions and you can't tell which should wake", "Never", "Only with one waiter"], answer: 1, why: "It covers all cases at the cost of extra wakeups." },
    { q: "What are Mesa semantics?", options: ["The signalled thread runs immediately", "A signal only hints that state changed; the woken thread runs later and must recheck", "Signals are queued", "Waiting doesn't need a lock"], answer: 1, why: "Hoare semantics would run the woken thread immediately, but real systems use Mesa." },
  ],
};
