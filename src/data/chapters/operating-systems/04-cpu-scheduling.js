export default {
  id: "cpu-scheduling",
  number: 4,
  title: "CPU scheduling: the basics",
  short: "FIFO, SJF, STCF, RR",
  summary:
    "With the mechanism for switching processes in place, which process should run next? Build up scheduling policies from first principles (FIFO, SJF, STCF and round robin), measure them with turnaround and response time, and see why no single policy wins on both.",
  minutes: 14,
  objectives: [
    "Define turnaround time and response time and say which kind of workload each favours",
    "Explain FIFO, SJF, STCF and round robin, and the convoy effect",
    "Show how preemption and time slicing trade turnaround for response time",
    "Explain how overlapping I/O with computation improves utilisation",
  ],
  walkthrough: {
    title: "The scheduler's decision",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "q", label: "Ready queue", sub: "A (100 ms), B, C (10 ms)", kind: "queue", x: 150, y: 180, w: 190,
          info: "Processes ready to run. The scheduler picks one each time it gets control: when a job finishes, blocks, or a timer interrupt arrives." },
        { id: "sched", label: "Scheduler", sub: "policy", kind: "kernel", x: 450, y: 180,
          info: "The policy decides the order. Different policies optimise different metrics." },
        { id: "cpu", label: "CPU", sub: "one job at a time", kind: "cpu", x: 750, y: 100,
          info: "Runs the chosen job until it finishes, blocks, or is preempted." },
        { id: "io", label: "Disk I/O", sub: "job is blocked", kind: "disk", x: 750, y: 270,
          info: "While one job waits for I/O, the CPU should run another." },
      ],
      edges: [
        ["q", "sched"],
        ["sched", "cpu", { label: "dispatch" }],
        ["cpu", "io", { label: "starts I/O" }],
        ["io", "q", { label: "I/O done", dashed: true }],
      ],
      steps: [
        { title: "Jobs arrive", text: "A long job A and two short jobs B and C are ready. The scheduler must pick an order.", add: ["q", "sched"], focus: ["q"] },
        { title: "FIFO: A first", text: "First in, first out runs A for 100 ms while B and C wait. Average turnaround is (100 + 110 + 120) / 3 = 110 ms: the convoy effect.", add: ["cpu"], focus: ["cpu"], flows: ["q>sched", "sched>cpu"] },
        { title: "SJF: shortest first", text: "Running B and C before A drops average turnaround to (10 + 20 + 120) / 3 = 50 ms. But SJF only helps if all jobs are already there.", focus: ["sched"], flows: ["sched>cpu"] },
        { title: "Round robin: take turns", text: "Give each job a short time slice in turn. Every job starts almost immediately (great response time), but all of them finish late.", focus: ["cpu", "q"], flows: ["sched>cpu", "q>sched"] },
        { title: "Overlap I/O", text: "When a job blocks on I/O, run another. Treating each CPU burst as its own job lets interactive work run while CPU-heavy work fills the gaps.", add: ["io"], focus: ["io"], flows: ["cpu>io", "io>q"] },
      ],
    },
  },
  sections: [
    {
      id: "metrics",
      title: "Workloads and metrics",
      kicker: "What are we optimising?",
      blocks: [
        { type: "p", text: "To reason about policies, start with simplifying assumptions about the **workload** and relax them one by one: every job runs for the same time; all arrive at once; each runs to completion; jobs only use the CPU; and the run time of each is known. The last one is the least realistic, and we'll drop it in the next chapter." },
        { type: "terms", items: [
          { term: "Turnaround time", def: "Completion time minus arrival time. A performance metric that matters for batch jobs." },
          { term: "Response time", def: "Time from arrival to the first time the job runs. What matters for interactive users waiting at a terminal." },
          { term: "Fairness", def: "Whether every job gets a reasonable share. Often in tension with performance." },
        ] },
      ],
    },
    {
      id: "fifo-sjf",
      title: "FIFO, SJF and STCF",
      kicker: "Optimising turnaround",
      blocks: [
        { type: "p", text: "**FIFO** (first in, first out) is simple and works well when jobs are the same length. Make one job much longer and put it first, and short jobs queue behind it: the **convoy effect**, like waiting at a supermarket behind someone with a full trolley." },
        { type: "p", text: "**Shortest Job First (SJF)** runs the shortest job first and is **optimal for average turnaround** if all jobs arrive together. But if the long job arrives first and starts running, SJF (being non-preemptive) can't help short jobs that arrive a moment later." },
        { type: "p", text: "**Shortest Time-to-Completion First (STCF)**, also called preemptive SJF, fixes that: whenever a new job arrives, the scheduler runs whichever job has the least time remaining, preempting the current one if necessary. Timer interrupts and context switches make this possible." },
        { type: "widget", name: "SchedulerSim" },
      ],
    },
    {
      id: "rr",
      title: "Round robin and response time",
      kicker: "Optimising responsiveness",
      blocks: [
        { type: "p", text: "STCF is great for turnaround and terrible for response time: a job might wait a long time before it first runs. **Round robin (RR)** runs each job for a **time slice** (or quantum), then switches to the next job in the queue, cycling until all finish." },
        { type: "p", text: "A shorter slice gives better response time, but every switch has a cost (saving and restoring registers, plus cold caches and TLB). The slice must be long enough to **amortise** that cost: if a switch costs 1 ms, a 10 ms slice wastes about 10% of the CPU, a 100 ms slice about 1%." },
        { type: "insight", tone: "tradeoff", text: "Any policy that's fair (like RR, sharing the CPU evenly over short intervals) does badly on turnaround, and any policy that's optimal for turnaround (like SJF) is unfair and bad for response time. You can't have both; you choose based on the workload." },
      ],
    },
    {
      id: "io",
      title: "Incorporating I/O",
      kicker: "Keep the CPU busy",
      blocks: [
        { type: "p", text: "Real jobs alternate between CPU bursts and I/O. When a job starts I/O, it blocks, and the scheduler should run something else; when the I/O completes, the job becomes ready again. Treat each CPU burst as an independent job: a job that runs 10 ms then does I/O looks like a series of short jobs, so STCF naturally favours it, while a CPU-bound job runs in the gaps. This **overlap** keeps both the CPU and the disk busy." },
        { type: "insight", tone: "interview", text: "Common question: **preemptive vs non-preemptive scheduling.** Non-preemptive (FIFO, SJF) lets a job run until it finishes or blocks. Preemptive (STCF, RR, and every modern general-purpose scheduler) can take the CPU away using timer interrupts. Then admit the catch: these policies assume we know job lengths, which we don't. That leads to MLFQ." },
      ],
    },
  ],
  takeaways: [
    "Turnaround time favours finishing jobs fast; response time favours starting them fast.",
    "FIFO suffers from the convoy effect when a long job arrives first.",
    "SJF is optimal for turnaround when jobs arrive together; STCF (preemptive) handles late arrivals.",
    "Round robin gives good response time; the time slice trades responsiveness against switching overhead.",
    "Overlapping I/O with computation keeps both the CPU and devices busy.",
  ],
  quiz: [
    { q: "Turnaround time is defined as:", options: ["First run time minus arrival time", "Completion time minus arrival time", "Total CPU time used", "Time spent waiting for I/O"], answer: 1, why: "It measures how long the job took from arrival to completion." },
    { q: "Jobs A (100 ms), B (10 ms), C (10 ms) arrive together in that order. What's FIFO's average turnaround?", options: ["40 ms", "50 ms", "110 ms", "120 ms"], answer: 2, why: "Completions at 100, 110 and 120 ms average to 110 ms." },
    { q: "Same jobs under SJF?", options: ["50 ms", "60 ms", "110 ms", "40 ms"], answer: 0, why: "B finishes at 10, C at 20, A at 120: average 50 ms." },
    { q: "Why can't SJF help short jobs that arrive just after a long job starts?", options: ["It doesn't know their length", "It's non-preemptive", "It runs jobs in arrival order", "It needs a timer"], answer: 1, why: "SJF lets the running job finish; STCF preempts it." },
    { q: "What's the main downside of a very short round-robin time slice?", options: ["Worse response time", "Context-switch overhead dominates", "Starvation", "The convoy effect"], answer: 1, why: "Each switch has a fixed cost that must be amortised over the slice." },
    { q: "Which policy gives the best response time?", options: ["FIFO", "SJF", "Round robin", "STCF"], answer: 2, why: "Every job runs within one slice of arriving." },
    { q: "How should a scheduler treat a job that alternates 10 ms of CPU with I/O?", options: ["As one long job", "Treat each CPU burst as a short independent job", "Run it last", "Never preempt it"], answer: 1, why: "Short bursts get favoured, so interactive work stays responsive and I/O overlaps with computation." },
    { q: "Which assumption made SJF and STCF unrealistic?", options: ["Jobs use I/O", "The scheduler knows each job's run time", "Jobs arrive at different times", "There is one CPU"], answer: 1, why: "The OS rarely knows how long a job will run, which motivates MLFQ." },
  ],
};
