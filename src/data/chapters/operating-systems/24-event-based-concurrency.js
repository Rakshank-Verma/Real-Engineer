export default {
  id: "event-based-concurrency",
  number: 24,
  title: "Event-based concurrency",
  short: "Event loops & async I/O",
  summary:
    "Instead of threads, some servers use a single thread running an event loop: wait for something to happen, handle it, repeat. Learn select() and poll(), why handlers must never block, asynchronous I/O, continuations, and the trade-offs that led to epoll, Node.js, nginx and io_uring.",
  minutes: 11,
  objectives: [
    "Explain the event loop and how select()/poll() find ready descriptors",
    "Explain why an event handler must never block, and why no locks are needed on one CPU",
    "Describe asynchronous I/O and continuations (manual stack management)",
    "Compare event-based and thread-based designs, and connect them to epoll, Node.js and io_uring",
  ],
  walkthrough: {
    title: "An event loop",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "clients", label: "Many connections", sub: "sockets", kind: "client", x: 120, y: 180,
          info: "Thousands of clients, each a file descriptor. Most are idle at any moment." },
        { id: "poll", label: "select / epoll", sub: "which are ready?", kind: "kernel", x: 400, y: 80,
          info: "One system call reports which descriptors have data to read or room to write, without blocking on any single one." },
        { id: "loop", label: "Event loop", sub: "one thread", kind: "worker", x: 400, y: 280,
          info: "while (1) { events = getEvents(); for each e: processEvent(e); }. Only one handler runs at a time." },
        { id: "handler", label: "Handler", sub: "short, non-blocking", kind: "service", x: 720, y: 180,
          info: "Processes one event and returns quickly. For disk I/O it issues an asynchronous request and returns; completion arrives later as another event." },
      ],
      edges: [
        ["clients", "poll"],
        ["poll", "loop", { label: "ready fds" }],
        ["loop", "handler"],
        ["handler", "loop", { label: "return", dashed: true }],
      ],
      steps: [
        { title: "Wait for events", text: "The loop asks the kernel which descriptors are ready.", add: ["clients", "poll"], focus: ["poll"], flows: ["clients>poll"] },
        { title: "Dispatch", text: "For each ready descriptor, call its handler, one at a time.", add: ["loop", "handler"], focus: ["loop"], flows: ["poll>loop", "loop>handler"] },
        { title: "Never block", text: "The handler does a little work and returns. If it blocked on a disk read, the whole server would stall.", focus: ["handler"], flows: ["handler>loop"] },
      ],
    },
  },
  sections: [
    {
      id: "idea",
      title: "The basic idea",
      kicker: "Wait, then handle",
      blocks: [
        { type: "p", text: "Threads are hard to get right and give the programmer little control over scheduling. **Event-based concurrency**, used by GUI frameworks and servers like Node.js, takes another approach: a single thread waits for something (an **event**) to occur, works out what kind it is, and does the small amount of work it requires." },
        { type: "code", lang: "c", code: `while (1) {
    events = getEvents();
    for (e in events)
        processEvent(e);   // an event handler
}` },
        { type: "p", text: "Because only one handler runs at a time, deciding which event to handle next **is** scheduling, and the program controls it explicitly." },
      ],
    },
    {
      id: "select",
      title: "select() and poll()",
      kicker: "Receiving events",
      blocks: [
        { type: "p", text: "How does the server know a network packet arrived? `select()` (or `poll()`) takes sets of file descriptors and reports which are **ready**: readable (data arrived), writable (there's room to send), or have an error. With a timeout of 0 it returns immediately; with NULL it blocks until something is ready." },
        { type: "code", lang: "c", code: `fd_set readFDs;
FD_ZERO(&readFDs);
for (int fd = minFD; fd < maxFD; fd++) FD_SET(fd, &readFDs);
int rc = select(maxFD + 1, &readFDs, NULL, NULL, NULL);
for (int fd = minFD; fd < maxFD; fd++)
    if (FD_ISSET(fd, &readFDs))
        processFD(fd);` },
        { type: "insight", tone: "tip", text: "**No locks needed:** with one thread on one CPU, only one handler runs at a time and it's never interrupted by another handler, so the concurrency bugs of threaded code disappear. (Using multiple CPUs brings them back.)" },
      ],
    },
    {
      id: "blocking",
      title: "The blocking problem",
      kicker: "Asynchronous I/O and continuations",
      blocks: [
        { type: "p", text: "Suppose a request needs a file from disk. If the handler calls `read()` and the data isn't cached, the **whole server** blocks until the disk responds. The rule for event-based systems: **no blocking calls allowed**." },
        { type: "p", text: "The fix is **asynchronous I/O**. The handler fills in a control block (file, offset, buffer, length) and calls `aio_read()`, which returns immediately. Later, the program checks with `aio_error()` or gets a signal when the I/O completes." },
        { type: "p", text: "That raises **state management**: when the I/O completes, how does the code know what to do next (for example, which socket to send the data to)? In a threaded program, that state is on the thread's stack. In an event-based program you must save it yourself, a technique called **manual stack management**, using **continuations**: record the needed information (say, socket descriptor keyed by file descriptor) in a table, and look it up when the completion event arrives. Callbacks, promises and async/await are modern packaging of the same idea." },
      ],
    },
    {
      id: "tradeoffs",
      title: "Trade-offs and modern systems",
      kicker: "Events vs threads",
      blocks: [
        { type: "compare", columns: [
          { title: "Event-based", tone: "green", points: [
            "+ Explicit control of scheduling; no locks on one CPU",
            "+ Handles many idle connections with little memory",
            "- Any blocking call (even a page fault) stalls everything",
            "- Using multiple CPUs requires running several loops and brings back locking",
            "- Logic is split across callbacks; APIs change from blocking to async",
          ] },
          { title: "Thread-based", tone: "blue", points: [
            "+ Straight-line code with state on the stack",
            "+ Blocking calls are fine",
            "- Locks, races and deadlocks",
            "- Each thread needs a stack and costs context switches",
          ] },
        ] },
        { type: "list", items: [
          "**epoll** (Linux) and **kqueue** (BSD, macOS) replace select/poll with interfaces whose cost doesn't grow with the number of idle descriptors, solving the C10K problem.",
          "**nginx**, **Redis** and **Node.js** are built around event loops; Node and Redis use helper threads for blocking work like disk I/O.",
          "**io_uring** (Linux 5.1+) gives true asynchronous I/O for files and sockets through shared submission and completion rings, avoiding a system call per operation.",
          "Many high-performance servers combine both: one event loop per core, each handling thousands of connections.",
        ] },
        { type: "insight", tone: "interview", text: "Asked how a single-threaded Node.js server handles 10,000 connections: the event loop uses epoll to find ready sockets, handlers never block, slow work (file I/O, DNS, crypto) goes to a thread pool, and CPU-heavy work would stall everyone, so it belongs in worker threads or another service." },
      ],
    },
  ],
  takeaways: [
    "An event loop waits for events and runs one short handler at a time.",
    "select/poll (and epoll/kqueue) report which descriptors are ready without blocking on any one.",
    "Handlers must never block; asynchronous I/O and continuations handle slow operations.",
    "On one CPU no locks are needed, but multiple cores, page faults and API changes complicate things.",
    "nginx, Redis, Node.js and io_uring build on these ideas.",
  ],
  quiz: [
    { q: "What does select() report?", options: ["Which threads are runnable", "Which file descriptors are ready for reading, writing or have errors", "How much memory is free", "Which locks are held"], answer: 1, why: "It lets one thread wait on many descriptors at once." },
    { q: "Why must event handlers never block?", options: ["It wastes memory", "The single thread would stall and no other events would be handled", "It causes deadlock", "The kernel forbids it"], answer: 1, why: "Only one handler runs at a time." },
    { q: "Why does a single-threaded event server on one CPU need no locks?", options: ["It has no shared data", "Only one handler runs at a time and isn't interrupted by another handler", "The kernel locks for it", "It uses atomic instructions"], answer: 1, why: "There's no interleaving of handlers." },
    { q: "What is asynchronous I/O?", options: ["I/O done by another process", "An I/O call that returns immediately and completes later", "Buffered I/O", "Memory-mapped I/O"], answer: 1, why: "The program checks for or is notified of completion later." },
    { q: "What problem do continuations solve in event-based servers?", options: ["Deadlock", "Remembering the state needed to finish a request when its I/O completes", "Too many file descriptors", "Page faults"], answer: 1, why: "There's no thread stack holding that state." },
    { q: "Why does epoll scale better than select for many idle connections?", options: ["It uses threads", "Its cost depends on ready descriptors, not on all monitored ones", "It's asynchronous disk I/O", "It avoids system calls entirely"], answer: 1, why: "select scans the whole set each call." },
    { q: "What happens to a Node.js server if a handler runs a long CPU-bound computation?", options: ["Nothing", "All other requests wait until it finishes", "Node automatically spawns threads", "The kernel preempts the handler"], answer: 1, why: "The event loop is blocked while the handler runs." },
  ],
};
