export default {
  id: "os-introduction",
  number: 1,
  title: "Introduction to operating systems",
  short: "What an OS does",
  summary:
    "What actually happens when a program runs, and why it needs an operating system underneath. Meet the three big ideas that organise the whole subject (virtualization, concurrency and persistence), the goals every OS balances, and how we got from batch jobs to Linux.",
  minutes: 13,
  objectives: [
    "Explain what an operating system is for and what the von Neumann model leaves out",
    "Describe virtualization of the CPU and memory, concurrency, and persistence with one example each",
    "List the main OS design goals and the trade-offs between them",
    "Trace the history from batch libraries to protected, multiprogrammed systems like UNIX and Linux",
  ],
  walkthrough: {
    title: "Programs, the OS and the hardware",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "p1", label: "Program A", sub: "thinks it owns the CPU", kind: "process", x: 140, y: 90,
          info: "Every running program behaves as if it had a private CPU and a private, huge memory. That illusion is the OS's main job." },
        { id: "p2", label: "Program B", sub: "same illusion", kind: "process", x: 140, y: 290,
          info: "A second program runs at the same time with the same illusion. Neither can see or damage the other's memory." },
        { id: "os", label: "Operating system", sub: "kernel", kind: "kernel", x: 450, y: 190, w: 180,
          info: "The OS sits between programs and hardware. It virtualizes resources, provides system calls (an API of a few hundred functions), and acts as the resource manager." },
        { id: "cpu", label: "CPU", sub: "one or a few cores", kind: "cpu", x: 760, y: 70,
          info: "The physical processor. The OS time-shares it so many programs appear to run at once." },
        { id: "mem", label: "Physical memory", sub: "an array of bytes", kind: "memory", x: 760, y: 190, w: 170,
          info: "Real RAM. The OS gives each process its own virtual address space and maps it onto this shared memory." },
        { id: "disk", label: "Disk / SSD", sub: "persistent", kind: "disk", x: 760, y: 310,
          info: "Storage that survives power loss. The file system turns raw blocks into named files and directories." },
      ],
      edges: [
        ["p1", "os", { label: "system calls" }],
        ["p2", "os"],
        ["os", "cpu", { label: "time-sharing" }],
        ["os", "mem", { label: "virtual memory" }],
        ["os", "disk", { label: "file system" }],
      ],
      steps: [
        { title: "A program just runs instructions", text: "The processor fetches an instruction, decodes it, executes it, and moves to the next one, billions of times a second. On its own, nothing stops one program from hogging the machine or scribbling over another's data.", add: ["p1", "cpu"], focus: ["p1"] },
        { title: "The OS steps in", text: "Programs don't touch hardware directly. They ask the OS through system calls: open a file, allocate memory, start a process. The OS decides, enforces limits, and does the work.", add: ["os"], focus: ["os"], flows: ["p1>os", "os>cpu"] },
        { title: "Virtualizing CPU and memory", text: "With two programs running, the OS switches the CPU between them fast enough that both seem to run at once, and gives each its own private address space backed by shared RAM.", add: ["p2", "mem"], focus: ["cpu", "mem"], flows: [["p1>os", "p2>os"], ["os>cpu", "os>mem"]] },
        { title: "Persistence", text: "Memory is lost on power-off. The file system stores data on disk in files and directories, and has to survive crashes in the middle of an update.", add: ["disk"], focus: ["disk"], flows: ["p2>os", "os>disk"] },
        { title: "Concurrency everywhere", text: "The OS itself juggles many things at once: interrupts, multiple programs, multiple cores. Getting correct results when work interleaves is the third big theme.", focus: ["os"], flows: [["p1>os", "p2>os"]] },
      ],
    },
  },
  sections: [
    {
      id: "what",
      title: "What an operating system is",
      kicker: "The software that makes hardware usable",
      blocks: [
        { type: "p", text: "A running program does one simple thing: it executes instructions. The processor **fetches** an instruction from memory, **decodes** it, **executes** it (add two numbers, load a value, jump), and moves on. That's the von Neumann model, and it says nothing about running many programs, sharing memory safely, or keeping data after the power goes off." },
        { type: "p", text: "The **operating system** is the body of software that fills those gaps. It makes it easy to run programs (even many at once), lets them share memory, lets them talk to devices, and keeps them from interfering with each other. It does this mainly through **virtualization**: taking a physical resource and turning it into a more general, powerful, easier-to-use virtual form." },
        { type: "terms", items: [
          { term: "Virtual machine", def: "Older name for the OS's role: it presents each program with an idealised machine." },
          { term: "System calls", def: "The API the OS exports (a few hundred functions on Linux): create a process, open a file, allocate memory. Also called the OS's standard library." },
          { term: "Resource manager", def: "The OS decides who gets the CPU, memory and disk, and when, so the system stays efficient and fair." },
          { term: "Kernel", def: "The core of the OS that runs with full hardware privileges. Programs run in a restricted user mode." },
        ] },
        { type: "insight", tone: "interview", text: "Asked \"what does an OS do?\", give three words and an example each: **virtualization** (every process thinks it has its own CPU and memory), **concurrency** (correct results when many things run at once), **persistence** (data survives crashes and power loss). Then mention **protection** between processes." },
      ],
    },
    {
      id: "virtualization",
      title: "Virtualizing the CPU and memory",
      kicker: "Piece one",
      blocks: [
        { type: "p", text: "Run four copies of a program that prints a letter in a loop, on a machine with one CPU, and all four make progress at once. The OS creates the **illusion of many CPUs** by switching the real one between programs quickly. That raises policy questions straight away: if two programs want to run, which goes first? Those are **scheduling** policies." },
        { type: "p", text: "Memory works the same way. Two copies of a program that print the address of a variable can print the **same address**, yet each updates its own value independently. Each process gets a private **virtual address space**; the OS and hardware map it onto physical memory, which is just a shared array of bytes." },
        { type: "code", lang: "c", code: `// Each process prints the same virtual address but has its own copy of x.
int x = 0;
int main() {
    printf("(%d) address of x: %p\\n", getpid(), &x);
    while (1) { x = x + 1; printf("(%d) x = %d\\n", getpid(), x); sleep(1); }
}` },
        { type: "insight", tone: "tip", text: "Separate **mechanism** from **policy**. Mechanisms answer *how* (how to switch between processes, how to translate an address). Policies answer *which* (which process runs next, which page gets evicted). Keeping them apart lets you change policy without rewriting the machinery." },
      ],
    },
    {
      id: "concurrency-persistence",
      title: "Concurrency and persistence",
      kicker: "Pieces two and three",
      blocks: [
        { type: "p", text: "Start two **threads** that each increment a shared counter a million times. You'd expect 2,000,000. Often you get less, and a different number each run. Incrementing is really three instructions (load, add, store), and when two threads interleave them, updates get lost. Making such code correct is the **concurrency** piece, and the OS faces it first: it's a concurrent program itself." },
        { type: "p", text: "Memory loses its contents when power goes off, so data that matters goes to **persistent storage** (a hard disk or SSD) through the **file system**. Unlike the CPU and memory, the OS doesn't give each program a private virtual disk: files are meant to be shared. The hard parts are performance (disks are slow) and **crash consistency** (a power cut mid-update must not corrupt everything)." },
        { type: "table", head: ["Piece", "Main abstraction", "Core questions"], rows: [
          ["Virtualization", "Process, address space", "How to share one CPU and one memory safely and efficiently?"],
          ["Concurrency", "Thread, lock, condition variable", "How to get correct results when execution interleaves?"],
          ["Persistence", "File, directory", "How to store data reliably and quickly, and survive crashes?"],
        ] },
      ],
    },
    {
      id: "goals",
      title: "Design goals and trade-offs",
      kicker: "What good looks like",
      blocks: [
        { type: "list", items: [
          "**Abstraction:** make the machine convenient to use. Files, processes and address spaces hide hardware details.",
          "**Performance:** keep the OS's overhead (extra instructions, extra memory, extra disk) low. Virtualization is worth it, but not at any cost.",
          "**Protection and isolation:** one buggy or malicious program must not harm others or the OS itself.",
          "**Reliability:** the OS must keep running; when it fails, every program fails.",
          "**Energy efficiency, security and mobility:** increasingly important on phones, in data centres and on the open internet.",
        ] },
        { type: "insight", tone: "tradeoff", text: "Goals pull against each other. More protection (checking every access) costs performance; more abstraction can hide the costs a database needs to control. Most of this course is about how real systems balance these tensions." },
      ],
    },
    {
      id: "history",
      title: "A short history",
      kicker: "From libraries to Linux",
      blocks: [
        { type: "steps", items: [
          { title: "Just libraries", text: "Early systems ran one program at a time in batches. The \"OS\" was a set of common routines (for example, for I/O) and a human operator." },
          { title: "Protection and system calls", text: "Treating OS code as special led to the **system call**: a controlled jump into the kernel that raises the hardware privilege level, instead of a plain procedure call. User programs run in **user mode** and can't touch hardware directly." },
          { title: "Multiprogramming", text: "Minicomputers were cheap enough to share. While one job waited for slow I/O, the OS ran another, which made **memory protection** and **concurrency** central problems." },
          { title: "The modern era", text: "UNIX (Bell Labs) brought simple, composable tools, a hierarchical file system and portability through C. Personal computers briefly regressed (early DOS and Mac OS lacked protection), then caught up. Today Linux runs phones, servers and supercomputers." },
        ] },
      ],
    },
  ],
  takeaways: [
    "An OS virtualizes physical resources (CPU, memory, disk) into easier, safer abstractions.",
    "The three pieces: virtualization, concurrency and persistence.",
    "Mechanisms say how; policies say which. Keep them separate.",
    "Programs request OS services through system calls, which switch into privileged kernel mode.",
    "Design goals (abstraction, performance, protection, reliability) trade off against each other.",
  ],
  quiz: [
    { q: "Two copies of a program print the same address for a variable but see different values. Why?", options: ["The CPU has two caches", "Each process has its own virtual address space mapped to different physical memory", "The compiler duplicated the variable", "One copy is reading stale data"], answer: 1, why: "Virtual addresses are private per process; the OS maps them to different physical locations." },
    { q: "Which is a policy rather than a mechanism?", options: ["Saving registers on a context switch", "Deciding which process runs next", "Translating a virtual address", "Trapping into the kernel"], answer: 1, why: "Choosing which process runs is a scheduling policy; the others are how-to mechanisms." },
    { q: "Two threads each increment a shared counter 1,000,000 times. Why can the final value be less than 2,000,000?", options: ["Integer overflow", "The increment is several instructions, and interleaving loses updates", "Threads can't share memory", "The OS discards writes"], answer: 1, why: "Load-add-store sequences interleave, so one thread can overwrite the other's update." },
    { q: "Why does a program use a system call instead of calling OS code like a normal function?", options: ["It's faster", "A system call switches to privileged kernel mode in a controlled way", "Normal calls can't pass arguments", "The OS is written in another language"], answer: 1, why: "The trap raises the privilege level only at entry points the OS chose, which enforces protection." },
    { q: "Unlike the CPU and memory, the OS usually doesn't give each program a private virtual disk. Why?", options: ["Disks are too small", "Files are meant to be shared between programs", "Disks can't be virtualized", "It would be too slow"], answer: 1, why: "Persistence is about sharing durable data, so files live in one shared namespace with permissions." },
    { q: "Which design goal is about one buggy program not harming others?", options: ["Abstraction", "Performance", "Protection (isolation)", "Energy efficiency"], answer: 2, why: "Isolation keeps faults and attacks contained to one process." },
    { q: "What made memory protection essential historically?", options: ["Batch processing", "Multiprogramming: several jobs in memory at once", "Faster disks", "Graphical interfaces"], answer: 1, why: "With many programs resident, one program could otherwise read or corrupt another's memory." },
  ],
};
