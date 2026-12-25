export default {
  id: "proportional-share",
  number: 6,
  title: "Proportional-share scheduling",
  short: "Lottery, stride & CFS",
  summary:
    "Instead of optimising turnaround or response time, a proportional-share scheduler guarantees each job a fixed fraction of the CPU. See how lottery scheduling uses randomness, how stride scheduling does it deterministically, and how Linux's Completely Fair Scheduler uses virtual runtime and a red-black tree.",
  minutes: 15,
  objectives: [
    "Explain tickets as a share of the CPU, and how lottery scheduling picks a winner",
    "Describe ticket currency, transfer and inflation",
    "Compare lottery and stride scheduling",
    "Explain Linux CFS: virtual runtime, sched_latency, min_granularity, nice weights and the red-black tree",
  ],
  walkthrough: {
    title: "How CFS picks the next task",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "tree", label: "Red-black tree", sub: "ordered by vruntime", kind: "db", x: 160, y: 180, w: 180,
          info: "CFS keeps runnable tasks in a balanced tree keyed by virtual runtime, so finding the smallest is O(log n) and insertion is O(log n). Sleeping tasks aren't in the tree." },
        { id: "sched", label: "CFS", sub: "pick min vruntime", kind: "kernel", x: 450, y: 180,
          info: "At each scheduling decision CFS runs the task that has had the least (weighted) CPU time so far." },
        { id: "cpu", label: "CPU", sub: "runs for its slice", kind: "cpu", x: 750, y: 90,
          info: "The slice is sched_latency divided among runnable tasks by weight, but never below min_granularity." },
        { id: "acct", label: "vruntime += ", sub: "runtime × 1024 / weight", kind: "chart", x: 750, y: 270,
          info: "Higher-priority (lower nice) tasks have larger weights, so their vruntime grows more slowly and they get picked more often." },
      ],
      edges: [
        ["tree", "sched", { label: "leftmost" }],
        ["sched", "cpu"],
        ["cpu", "acct"],
        ["acct", "tree", { label: "reinsert", dashed: true }],
      ],
      steps: [
        { title: "Pick the leftmost task", text: "The task with the smallest virtual runtime is the one furthest behind its fair share. CFS picks it.", add: ["tree", "sched"], focus: ["tree"], flows: ["tree>sched"] },
        { title: "Run it for a slice", text: "With n runnable tasks and sched_latency of 48 ms, each gets about 48/n ms, weighted by priority, with a floor of min_granularity (about 6 ms).", add: ["cpu"], focus: ["cpu"], flows: ["sched>cpu"] },
        { title: "Charge it weighted time", text: "Its vruntime grows by its runtime, scaled by its weight. A nice -5 task's clock ticks about three times slower than a nice 0 task's.", add: ["acct"], focus: ["acct"], flows: ["cpu>acct"] },
        { title: "Reinsert and repeat", text: "The task goes back into the tree at its new position. Over time, all tasks' vruntimes stay close together: that's fairness.", focus: ["tree"], flows: ["acct>tree"] },
      ],
    },
  },
  sections: [
    {
      id: "lottery",
      title: "Lottery scheduling",
      kicker: "Tickets represent your share",
      blocks: [
        { type: "p", text: "In **proportional-share** (or fair-share) scheduling, the goal is that each job gets a certain percentage of the CPU. The simplest version is **lottery scheduling**: each job holds some number of **tickets**, and the share of tickets it holds is the share of the CPU it should get. At every time slice, the scheduler draws a random winning ticket, and the job holding it runs." },
        { type: "code", lang: "c", code: `// Pick a winner: walk the job list until the running total passes the draw.
int counter = 0;
int winner = random() % total_tickets;   // 0 .. total-1
node_t *current = head;
while (current) {
    counter += current->tickets;
    if (counter > winner) break;          // found the winner
    current = current->next;
}
// run current` },
        { type: "p", text: "Randomness has real advantages: no corner-case behaviour like LRU's worst case, almost no per-job state, and decisions are fast. The catch is that fairness is only **probabilistic**: over short periods a job can get much more or less than its share. The longer jobs run, the closer they get to their target." },
        { type: "widget", name: "LotterySim" },
      ],
    },
    {
      id: "mechanisms",
      title: "Ticket mechanisms",
      kicker: "Currency, transfer, inflation",
      blocks: [
        { type: "terms", items: [
          { term: "Ticket currency", def: "A user can give their own jobs tickets in a local currency, which the system converts into global tickets. User A with 100 global tickets can split them 500/500 between two jobs in A's currency." },
          { term: "Ticket transfer", def: "A process can hand its tickets to another temporarily. A client waiting on a server can give the server its tickets so the request finishes faster." },
          { term: "Ticket inflation", def: "A process can raise or lower its own ticket count. Only safe when processes trust each other, since a greedy one could grab the whole machine." },
        ] },
        { type: "insight", tone: "warn", text: "Lottery and stride scheduling leave open the hardest question: **how many tickets should each job get?** For a general-purpose OS with unknown jobs there's no good answer, which is why they're used where shares are known (like virtual machines on a host) rather than as a desktop's main scheduler." },
      ],
    },
    {
      id: "stride",
      title: "Stride scheduling",
      kicker: "Deterministic fair share",
      blocks: [
        { type: "p", text: "**Stride scheduling** removes the randomness. Each job's **stride** is a large number divided by its tickets (say 10,000 / tickets). Each job also has a **pass** value starting at 0. The scheduler always runs the job with the lowest pass, then adds its stride to its pass." },
        { type: "table", head: ["Run", "A (100 tickets, stride 100)", "B (50, stride 200)", "C (250, stride 40)", "Who runs"], rows: [
          ["1", "0", "0", "0", "A"],
          ["2", "100", "0", "0", "B"],
          ["3", "100", "200", "0", "C"],
          ["4", "100", "200", "40", "C"],
          ["5", "100", "200", "80", "C"],
          ["6", "100", "200", "120", "A"],
        ] },
        { type: "p", text: "After a full cycle, C has run five times, A twice and B once, exactly matching 250:100:50. The trade-off: stride needs global state. When a new job arrives, what should its pass be? Set it to 0 and it monopolises the CPU. Lottery handles arrivals trivially: just add tickets to the total." },
      ],
    },
    {
      id: "cfs",
      title: "Linux's Completely Fair Scheduler",
      kicker: "Fair share at scale",
      blocks: [
        { type: "p", text: "Linux's **CFS** achieves fair sharing without tickets. Each task accumulates **virtual runtime (vruntime)** as it runs. At each decision, CFS picks the task with the **lowest vruntime**: the one that has had the least CPU so far." },
        { type: "list", items: [
          "**sched_latency** (typically 48 ms): the window over which CFS tries to run every runnable task once. With n tasks, each slice is about sched_latency / n.",
          "**min_granularity** (typically 6 ms): a floor on the slice so that with hundreds of tasks the CPU doesn't spend all its time switching.",
          "**Weights from nice:** nice values run from -20 (highest priority) to +19. Each maps to a weight (nice 0 = 1024, nice -5 = 3121); a task's slice is proportional to its weight, and vruntime grows by runtime × 1024 / weight.",
          "**Red-black tree:** runnable tasks sit in a balanced tree keyed by vruntime, so picking the next task and reinserting are O(log n), even with thousands of tasks.",
          "**Sleeping tasks:** when a task wakes after a long sleep, CFS sets its vruntime to the minimum in the tree, so it can't monopolise the CPU to \"catch up\".",
        ] },
        { type: "insight", tone: "interview", text: "Being able to say \"CFS picks the lowest vruntime from a red-black tree, and nice values change how fast your vruntime grows\" is a strong signal in OS interviews. Note that Linux 6.6 moved to **EEVDF**, which builds on the same virtual-time idea and adds deadlines for better latency." },
      ],
    },
  ],
  takeaways: [
    "Proportional-share scheduling guarantees each job a fraction of the CPU instead of optimising turnaround.",
    "Lottery scheduling draws a random ticket each slice; fairness is probabilistic and improves over time.",
    "Stride scheduling is deterministic (lowest pass runs) but struggles with new arrivals.",
    "CFS runs the task with the lowest virtual runtime, kept in a red-black tree.",
    "Nice values become weights that make vruntime grow faster or slower.",
  ],
  quiz: [
    { q: "Job A has 75 tickets and job B has 25. What share of the CPU should A get?", options: ["25%", "50%", "75%", "100%"], answer: 2, why: "The share of tickets is the share of CPU." },
    { q: "What's the main weakness of lottery scheduling over short time periods?", options: ["It's slow", "It's only probabilistically fair, so short-term shares can be far off", "It needs a lot of state", "It can't handle new jobs"], answer: 1, why: "Randomness averages out only over many draws." },
    { q: "In stride scheduling, which job runs next?", options: ["The one with the most tickets", "The one with the lowest pass value", "A random one", "The newest one"], answer: 1, why: "The lowest pass has had the least CPU relative to its share." },
    { q: "Why is a new arrival awkward for stride scheduling?", options: ["Its stride can't be computed", "Choosing its initial pass is hard: 0 would let it monopolise the CPU", "It must wait for a boost", "It needs more tickets"], answer: 1, why: "Stride keeps global pass state that new jobs must be fitted into." },
    { q: "Which task does CFS pick?", options: ["Highest nice value", "Lowest virtual runtime", "Most recently woken", "Longest waiting in a FIFO"], answer: 1, why: "The lowest vruntime has received the least weighted CPU time." },
    { q: "What does min_granularity protect against?", options: ["Starvation", "Slices so short that switching overhead dominates when many tasks run", "Gaming", "Priority inversion"], answer: 1, why: "It puts a floor on each task's slice." },
    { q: "How does a lower nice value (higher priority) affect a task in CFS?", options: ["It gets a fixed extra slice", "Its weight is higher, so its vruntime grows more slowly and it runs more", "It skips the tree", "It's never preempted"], answer: 1, why: "vruntime increases by runtime scaled inversely by weight." },
    { q: "Why does CFS use a red-black tree?", options: ["To save memory", "Finding the minimum and reinserting are O(log n) even with thousands of tasks", "It's required by POSIX", "To sort by nice value"], answer: 1, why: "A balanced tree keeps operations efficient as the number of runnable tasks grows." },
  ],
};
