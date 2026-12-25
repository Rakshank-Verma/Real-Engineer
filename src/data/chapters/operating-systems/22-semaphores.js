export default {
  id: "semaphores",
  number: 22,
  title: "Semaphores",
  short: "One primitive for all",
  summary:
    "Dijkstra's semaphore is a single primitive that can act as a lock or as a condition variable. Learn sem_wait and sem_post, then use semaphores for locks, ordering, the bounded buffer, reader-writer locks, throttling and the dining philosophers, and see how to build a semaphore from a lock and a condition variable.",
  minutes: 17,
  objectives: [
    "Define a semaphore and the behaviour of sem_wait() and sem_post()",
    "Use binary semaphores as locks and semaphores initialised to 0 for ordering",
    "Solve the bounded buffer correctly, including the mutex placement that avoids deadlock",
    "Explain reader-writer locks, the dining philosophers, throttling, and building a semaphore from locks and CVs",
  ],
  walkthrough: {
    title: "A semaphore as a lock",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "t0", label: "Thread 0", sub: "sem_wait → value 0", kind: "thread", x: 140, y: 90,
          info: "The semaphore starts at 1. sem_wait decrements it to 0 and returns immediately: Thread 0 holds the 'lock'." },
        { id: "sem", label: "Semaphore", sub: "value starts at 1", kind: "lock", x: 450, y: 180,
          info: "An integer plus a queue of sleeping threads. When negative, its absolute value is the number of waiters." },
        { id: "t1", label: "Thread 1", sub: "sem_wait → value −1, sleeps", kind: "thread", x: 140, y: 280,
          info: "Decrements to −1, which is negative, so it sleeps." },
        { id: "cs", label: "Critical section", sub: "one at a time", kind: "memory", x: 760, y: 180,
          info: "When Thread 0 calls sem_post, the value goes back to 0 and Thread 1 wakes up and enters." },
      ],
      edges: [
        ["t0", "sem", { label: "wait" }],
        ["t1", "sem", { label: "wait", dashed: true }],
        ["sem", "cs"],
      ],
      steps: [
        { title: "First thread enters", text: "Value 1 → 0. Thread 0 continues into the critical section.", add: ["t0", "sem", "cs"], focus: ["t0"], flows: ["t0>sem", "sem>cs"] },
        { title: "Second thread waits", text: "Value 0 → −1. Thread 1 sleeps in the semaphore's queue.", add: ["t1"], focus: ["t1"], flows: ["t1>sem"] },
        { title: "Post wakes the waiter", text: "Thread 0 calls sem_post: value −1 → 0 and one waiter wakes and enters.", focus: ["sem", "cs"], flows: ["sem>cs"] },
      ],
    },
  },
  sections: [
    {
      id: "definition",
      title: "What a semaphore is",
      kicker: "An integer with two operations",
      blocks: [
        { type: "p", text: "A **semaphore**, invented by Edsger Dijkstra, is an object with an integer value manipulated by two routines. In POSIX they're `sem_wait()` and `sem_post()` (Dijkstra called them P and V). The initial value decides how it behaves." },
        { type: "code", lang: "c", code: `#include <semaphore.h>
sem_t s;
sem_init(&s, 0, 1);        // value 1; 0 = shared between threads of this process

int sem_wait(sem_t *s) {   // decrement; if the value is now negative, sleep
}
int sem_post(sem_t *s) {   // increment; if any threads are waiting, wake one
}` },
        { type: "p", text: "When the value is negative, its magnitude equals the number of waiting threads (in Dijkstra's version; Linux's implementation never lets it go below 0, but behaves the same)." },
      ],
    },
    {
      id: "uses",
      title: "Locks and ordering",
      kicker: "Two classic uses",
      blocks: [
        { type: "p", text: "**Binary semaphore (a lock):** initialise to **1**. `sem_wait` before the critical section, `sem_post` after. The first thread through drops the value to 0; others sleep until it posts." },
        { type: "p", text: "**Ordering (like a condition variable):** initialise to **0**. A parent that wants to wait for its child calls `sem_wait`; the child calls `sem_post` when done. If the child runs first, the value becomes 1 and the parent's wait returns at once; if the parent runs first, it sleeps until the post. Unlike a condition variable, the semaphore **remembers** the post." },
        { type: "insight", tone: "tip", text: "A useful rule for the initial value: how many resources are available to give away immediately? A lock: one. Ordering: zero (the event hasn't happened yet). A bounded buffer's empty slots: the buffer size." },
      ],
    },
    {
      id: "bounded",
      title: "The bounded buffer with semaphores",
      kicker: "And a deadlock to avoid",
      blocks: [
        { type: "code", lang: "c", code: `sem_t empty;   // initialised to MAX: free slots
sem_t full;    // initialised to 0: filled slots
sem_t mutex;   // initialised to 1: protects the buffer

void *producer(void *arg) {
    for (int i = 0; i < loops; i++) {
        sem_wait(&empty);     // wait for a free slot
        sem_wait(&mutex);     // lock goes INSIDE
        put(i);
        sem_post(&mutex);
        sem_post(&full);      // one more filled slot
    }
}
void *consumer(void *arg) {
    for (int i = 0; i < loops; i++) {
        sem_wait(&full);
        sem_wait(&mutex);
        int tmp = get();
        sem_post(&mutex);
        sem_post(&empty);
    }
}` },
        { type: "insight", tone: "warn", text: "If you take the mutex **outside** the empty/full waits, a consumer can grab the mutex, find no data, and sleep on `full` **while holding the mutex**. The producer then blocks on the mutex, and nobody ever runs again: a deadlock. Keep the lock's scope tight." },
        { type: "widget", name: "BoundedBufferSim" },
      ],
    },
    {
      id: "rw-dining",
      title: "Reader-writer locks and dining philosophers",
      kicker: "Classic problems",
      blocks: [
        { type: "p", text: "A **reader-writer lock** allows many concurrent readers or one writer. The first reader to arrive acquires the write lock on behalf of all readers; the last reader to leave releases it. Writers must wait until all readers are gone, so a steady stream of readers can **starve writers**. Reader-writer locks also add overhead, so they only pay off with read-heavy workloads and long critical sections." },
        { type: "p", text: "In the **dining philosophers** problem, five philosophers sit around a table with a fork between each pair. Each needs both neighbouring forks to eat. If everyone grabs their left fork first, all hold one fork and wait for the other forever: **deadlock**. The fix is to **break the cycle**: have one philosopher pick up the right fork first." },
        { type: "widget", name: "DiningPhilosophersSim" },
      ],
    },
    {
      id: "throttle-impl",
      title: "Throttling and implementation",
      kicker: "Semaphores in practice",
      blocks: [
        { type: "p", text: "**Throttling:** to stop too many threads doing a memory-intensive phase at once (and thrashing), initialise a semaphore to the maximum allowed and wrap that phase with wait and post. This is **admission control**, the same idea as a connection pool or a rate limiter's concurrency cap." },
        { type: "code", lang: "c", code: `// A semaphore built from a lock and a condition variable ("Zemaphore")
typedef struct { int value; pthread_cond_t cond; pthread_mutex_t lock; } Zem_t;

void Zem_wait(Zem_t *s) {
    Mutex_lock(&s->lock);
    while (s->value <= 0)
        Cond_wait(&s->cond, &s->lock);
    s->value--;
    Mutex_unlock(&s->lock);
}
void Zem_post(Zem_t *s) {
    Mutex_lock(&s->lock);
    s->value++;
    Cond_signal(&s->cond);
    Mutex_unlock(&s->lock);
}` },
        { type: "insight", tone: "interview", text: "\"Mutex vs semaphore?\" A mutex has an owner and is for mutual exclusion; only the holder unlocks it. A semaphore is a counter with no owner, useful for signalling (one thread posts, another waits) and for limiting concurrency to N. A binary semaphore can act as a lock but loses ownership checks." },
      ],
    },
  ],
  takeaways: [
    "A semaphore is an integer: sem_wait decrements and may sleep; sem_post increments and wakes a waiter.",
    "Initialised to 1 it's a lock; initialised to 0 it orders events (and remembers posts).",
    "The bounded buffer uses empty, full and a mutex; take the mutex inside the other waits to avoid deadlock.",
    "Reader-writer locks allow concurrent readers but can starve writers; dining philosophers deadlock unless the cycle is broken.",
    "Semaphores can throttle concurrency and can be built from a lock and a condition variable.",
  ],
  quiz: [
    { q: "What initial value makes a semaphore act as a lock?", options: ["0", "1", "MAX", "−1"], answer: 1, why: "One thread can enter; the rest sleep until it posts." },
    { q: "A parent waits for its child with a semaphore. What initial value?", options: ["0", "1", "2", "It doesn't matter"], answer: 0, why: "The event hasn't happened yet; the child's post lets the parent through." },
    { q: "What happens if the child calls sem_post before the parent calls sem_wait (initial value 0)?", options: ["The post is lost", "The value becomes 1, so the parent's wait returns immediately", "Deadlock", "The parent sleeps forever"], answer: 1, why: "Semaphores remember posts in their value, unlike condition variables." },
    { q: "In the semaphore bounded buffer, why must the mutex be acquired inside sem_wait(&full)?", options: ["For performance", "Otherwise a consumer can sleep on full while holding the mutex, deadlocking the producer", "The mutex must be first", "It doesn't matter"], answer: 1, why: "Never sleep holding a lock the waker needs." },
    { q: "What's a known problem with simple reader-writer locks?", options: ["Readers can't share", "Writers can starve if readers keep arriving", "They're always slower", "They deadlock"], answer: 1, why: "The lock stays held while any reader is present." },
    { q: "How do you prevent deadlock in the dining philosophers problem?", options: ["Add more forks", "Have one philosopher pick up forks in the opposite order", "Use a faster CPU", "Let them eat in random order"], answer: 1, why: "That breaks the circular wait." },
    { q: "Key difference between a mutex and a semaphore?", options: ["Mutexes are faster", "A mutex has an owner who must unlock it; a semaphore is an ownerless counter", "Semaphores can't be used as locks", "Mutexes can count"], answer: 1, why: "Semaphores are general signalling tools; mutexes are specifically for mutual exclusion." },
  ],
};
