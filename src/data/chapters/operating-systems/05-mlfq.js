export default {
  id: "mlfq",
  number: 5,
  title: "Multi-level feedback queue",
  short: "Learning from behaviour",
  summary:
    "The scheduler never knows how long a job will run, so it has to learn from how the job behaves. MLFQ uses several priority queues and moves jobs between them based on what they did recently, giving interactive jobs fast response and long jobs fair progress. Build its five rules one problem at a time.",
  minutes: 14,
  objectives: [
    "Explain how MLFQ approximates SJF without knowing job lengths",
    "State the five MLFQ rules and the problem each one fixes",
    "Explain starvation and gaming, and how the priority boost and better accounting stop them",
    "Describe how real schedulers (Solaris, BSD, Windows) tune MLFQ",
  ],
  walkthrough: {
    title: "A job's journey through the queues",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "new", label: "New job", sub: "unknown length", kind: "process", x: 110, y: 70,
          info: "MLFQ doesn't know if the job is short or long, so it assumes short and gives it the highest priority (rule 3)." },
        { id: "q2", label: "Queue 2", sub: "high priority, short slice", kind: "queue", x: 430, y: 70, w: 200,
          info: "Highest priority. Jobs here run first (rule 1), round robin among themselves (rule 2). Short time slices give good response time." },
        { id: "q1", label: "Queue 1", sub: "medium", kind: "queue", x: 430, y: 190, w: 200,
          info: "Jobs that used a full allotment at the top level move down here." },
        { id: "q0", label: "Queue 0", sub: "low priority, long slice", kind: "queue", x: 430, y: 310, w: 200,
          info: "CPU-bound jobs end up here. Lower queues often get longer time slices, since these jobs don't need fast response." },
        { id: "cpu", label: "CPU", sub: "runs highest non-empty queue", kind: "cpu", x: 770, y: 190,
          info: "The scheduler always picks from the highest-priority non-empty queue." },
      ],
      edges: [
        ["new", "q2", { label: "enter at top" }],
        ["q2", "q1", { label: "used allotment" }],
        ["q1", "q0", { label: "used allotment" }],
        ["q2", "cpu"],
        ["q1", "cpu", { dashed: true }],
        ["q0", "cpu", { dashed: true }],
        ["q0", "q2", { label: "priority boost", dashed: true }],
      ],
      steps: [
        { title: "Start at the top", text: "A new job enters the highest queue. If it really is short, it finishes quickly there, just like SJF would have scheduled it.", add: ["new", "q2", "cpu"], focus: ["q2"], flows: ["new>q2", "q2>cpu"] },
        { title: "Long jobs sink", text: "Each time the job uses up its allotment at a level, it moves down one queue. A CPU-bound job ends up at the bottom.", add: ["q1", "q0"], focus: ["q1", "q0"], flows: ["q2>q1", "q1>q0"] },
        { title: "Interactive jobs stay high", text: "A job that gives up the CPU quickly to wait for input never uses its allotment, so it stays near the top and gets fast response.", focus: ["q2"], flows: ["q2>cpu"] },
        { title: "Boost everyone periodically", text: "Every so often (period S), move all jobs back to the top. Long jobs can't starve, and a job whose behaviour changed gets re-evaluated.", focus: ["q0", "q2"], flows: ["q0>q2"] },
      ],
    },
  },
  sections: [
    {
      id: "problem",
      title: "The problem: no oracle",
      kicker: "Learn from the past",
      blocks: [
        { type: "p", text: "SJF and STCF minimise turnaround but need to know job lengths. Round robin gives great response time but terrible turnaround. The **multi-level feedback queue (MLFQ)**, first described in the Compatible Time-Sharing System in 1962, tries to get both, without knowing anything in advance. It **observes** each job and adjusts its priority based on its recent behaviour: a classic case of using the past to predict the future." },
        { type: "p", text: "MLFQ has several queues, each a priority level. A job is in one queue at a time. The first two rules decide who runs:" },
        { type: "list", items: [
          "**Rule 1:** if priority(A) > priority(B), A runs and B doesn't.",
          "**Rule 2:** if priority(A) = priority(B), A and B run in round robin using that queue's time slice.",
        ] },
      ],
    },
    {
      id: "attempt1",
      title: "Changing priority",
      kicker: "Rules 3 and 4",
      blocks: [
        { type: "list", items: [
          "**Rule 3:** a new job starts at the highest priority.",
          "**Rule 4a (first attempt):** if a job uses its whole time slice, its priority drops one level.",
          "**Rule 4b (first attempt):** if a job gives up the CPU before its slice ends (for example, to do I/O), it stays at the same level.",
        ] },
        { type: "p", text: "Because a new job is assumed to be short, it gets high priority. If it is short, it finishes fast. If not, it drifts down to where long batch jobs live. An interactive job that waits for the keyboard constantly gives up the CPU early, so it stays high. That approximates SJF." },
        { type: "insight", tone: "warn", text: "This first attempt has three serious flaws. **Starvation:** with enough interactive jobs, long jobs in low queues never run. **Gaming:** a clever program can do a tiny I/O just before its slice ends, keep its high priority and take almost all the CPU. **Changing behaviour:** a job that was CPU-bound and becomes interactive is stuck at the bottom." },
      ],
    },
    {
      id: "fixes",
      title: "Fixing starvation and gaming",
      kicker: "Rules 5 and the new rule 4",
      blocks: [
        { type: "p", text: "**Rule 5 (priority boost):** after some period *S*, move every job to the top queue. Starving jobs are guaranteed CPU time, and a job that turned interactive gets a fresh chance. Choosing S is tricky: too long and long jobs starve; too short and interactive jobs lose their advantage. Values like this were once called **voodoo constants**: they need tuning and there's no clear right answer." },
        { type: "p", text: "**Better accounting** stops gaming. Rather than forgetting how much CPU a job used each time it does I/O, the scheduler tracks its total use at each level." },
        { type: "list", items: [
          "**Rule 4 (final):** once a job uses up its **time allotment** at a level (no matter how many times it gave up the CPU), its priority drops.",
        ] },
        { type: "widget", name: "MlfqSim" },
        { type: "table", head: ["Rule", "What it says", "Problem solved"], rows: [
          ["1", "Higher priority runs first", "Basic ordering"],
          ["2", "Equal priority runs round robin", "Fairness within a level"],
          ["3", "New jobs start at the top", "Short jobs finish quickly (approximates SJF)"],
          ["4", "Using the allotment at a level lowers priority", "Long jobs sink; gaming no longer works"],
          ["5", "Boost all jobs to the top every S", "Starvation and changing behaviour"],
        ] },
      ],
    },
    {
      id: "tuning",
      title: "Tuning MLFQ in practice",
      kicker: "Real systems",
      blocks: [
        { type: "list", items: [
          "**Varying time slices:** high queues use short slices (around 10 ms) for responsiveness; low queues use long slices (100 ms or more) because CPU-bound jobs benefit from fewer switches.",
          "**Solaris** time-sharing uses a table with 60 queues, slice lengths from 20 ms up to a few hundred milliseconds, and a boost about every second. Administrators can edit the table.",
          "**FreeBSD** (4.3) computes priority with a formula based on how much CPU a job used recently, with usage **decaying** over time rather than a hard boost.",
          "**Advice:** some systems let users or administrators give hints, like `nice` on UNIX, to raise or lower a job's priority. Some reserve the top levels for OS work.",
        ] },
        { type: "insight", tone: "interview", text: "If asked to design a scheduler for a general-purpose OS, MLFQ is a strong answer: it needs no knowledge of job lengths, keeps interactive jobs responsive, and with a periodic boost and proper accounting it's fair and hard to game. Windows and older macOS kernels use MLFQ variants; Linux's CFS takes the proportional-share approach from the next chapter." },
      ],
    },
  ],
  takeaways: [
    "MLFQ learns how jobs behave and adjusts priority, approximating SJF without knowing lengths.",
    "New jobs start at the top; jobs that use up their allotment move down.",
    "A periodic priority boost prevents starvation and handles changing behaviour.",
    "Tracking total CPU use per level (not per slice) stops programs gaming the scheduler.",
    "Real systems tune slice lengths per level, boost intervals and user hints like nice.",
  ],
  quiz: [
    { q: "Where does MLFQ place a newly arriving job?", options: ["In the lowest queue", "In the highest-priority queue", "In the middle queue", "Wherever the user chooses"], answer: 1, why: "Rule 3: assume it's short and give it the best chance to finish quickly." },
    { q: "Under the first-attempt rules 4a/4b, how could a program game the scheduler?", options: ["By forking many children", "By issuing a tiny I/O just before its time slice ends to keep its priority", "By running at night", "By using less memory"], answer: 1, why: "Giving up the CPU early kept the job at the same level while it used almost the whole slice." },
    { q: "What does the priority boost (rule 5) solve?", options: ["Gaming", "Starvation of long jobs and jobs whose behaviour changes", "Cache misses", "Context-switch overhead"], answer: 1, why: "Moving every job to the top periodically ensures everyone runs and gets re-evaluated." },
    { q: "How does the final rule 4 prevent gaming?", options: ["It bans I/O", "It counts a job's total CPU use at a level, regardless of how often it yields", "It randomises priorities", "It gives longer slices"], answer: 1, why: "Once the allotment is used, priority drops even if the job yielded many times." },
    { q: "Why do lower-priority queues often use longer time slices?", options: ["To punish long jobs", "CPU-bound jobs don't need fast response, and longer slices mean fewer switches", "It saves memory", "To stop starvation"], answer: 1, why: "Batch jobs benefit from amortising switch overhead over long slices." },
    { q: "What happens if the boost period S is set too long?", options: ["Interactive jobs suffer", "Long-running jobs can starve", "Gaming becomes possible", "Nothing"], answer: 1, why: "Low-priority jobs might wait a very long time before the next boost." },
    { q: "An interactive editor mostly waits for key presses. Where does it tend to stay in MLFQ?", options: ["The bottom queue", "Near the top, since it rarely uses its full allotment", "It moves randomly", "It's removed from scheduling"], answer: 1, why: "Short CPU bursts keep it from using up its allotment, so its priority stays high." },
  ],
};
