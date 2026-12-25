export default {
  id: "limited-direct-execution",
  number: 3,
  title: "Limited direct execution",
  short: "Traps & context switches",
  summary:
    "How the OS lets programs run directly on the CPU at full speed while still staying in control. Learn user and kernel mode, system calls and trap tables, why a timer interrupt is essential, and exactly what happens during a context switch.",
  minutes: 11,
  objectives: [
    "Explain why programs run directly on the CPU and what problems that creates",
    "Describe user mode, kernel mode, traps, the trap table and return-from-trap",
    "Contrast the cooperative approach with the timer-interrupt approach to regaining control",
    "Walk through a context switch, including the two different register saves",
  ],
  walkthrough: {
    title: "A system call and a context switch",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "a", label: "Process A", sub: "user mode", kind: "process", x: 130, y: 100,
          info: "Runs directly on the CPU at full speed, but in user mode: it can't do I/O or touch privileged state." },
        { id: "trap", label: "Trap table", sub: "set at boot", kind: "file", x: 450, y: 60,
          info: "At boot, the kernel tells the hardware where its handlers live (system call, timer interrupt, page fault…). User code can only enter the kernel at those addresses." },
        { id: "kernel", label: "Kernel", sub: "kernel mode", kind: "kernel", x: 450, y: 210,
          info: "Runs with full privileges. Handles the system call or interrupt, then returns to user mode with a return-from-trap instruction." },
        { id: "timer", label: "Timer", sub: "interrupts every few ms", kind: "monitor", x: 770, y: 90,
          info: "A hardware timer interrupts the CPU periodically, giving the OS control even if a process never makes a system call." },
        { id: "b", label: "Process B", sub: "user mode", kind: "process", x: 130, y: 300,
          info: "Another process. After a context switch, the kernel returns from the trap into B instead of A." },
      ],
      edges: [
        ["a", "kernel", { label: "trap" }],
        ["trap", "kernel"],
        ["timer", "kernel", { label: "interrupt" }],
        ["kernel", "b", { label: "return-from-trap" }],
      ],
      steps: [
        { title: "Boot: install the trap table", text: "The kernel starts in kernel mode and tells the hardware where its handlers are. It also starts the timer.", add: ["kernel", "trap", "timer"], focus: ["trap"], flows: ["trap>kernel"] },
        { title: "Run A directly", text: "The kernel sets up A's memory and registers and executes return-from-trap: the CPU switches to user mode and jumps into A. A runs at native speed.", add: ["a"], focus: ["a"] },
        { title: "A makes a system call", text: "To read a file, A puts the system-call number in a register and executes a trap instruction. The hardware saves A's registers on its kernel stack, switches to kernel mode and jumps to the system-call handler.", focus: ["a", "kernel"], flows: ["a>kernel"] },
        { title: "The timer fires", text: "Later, A is computing in a long loop. The timer interrupt forces a trap into the kernel anyway. The scheduler decides A has had its turn.", focus: ["timer", "kernel"], flows: ["timer>kernel"] },
        { title: "Context switch to B", text: "The kernel saves A's kernel registers into A's PCB, restores B's, and switches to B's kernel stack. Return-from-trap now resumes B.", add: ["b"], focus: ["b"], flows: ["kernel>b"] },
      ],
    },
  },
  sections: [
    {
      id: "direct",
      title: "Direct execution, and its problems",
      kicker: "Fast, but out of control",
      blocks: [
        { type: "p", text: "The fastest way to run a program is to just run it on the CPU: load it into memory, set up the stack, and jump to `main()`. That's **direct execution**. But it raises two problems. If the program runs freely, how does the OS stop it from doing things it shouldn't (like reading any disk block)? And how does the OS take the CPU back to run someone else?" },
        { type: "p", text: "The answer is **limited direct execution**: run programs directly, but with hardware support that limits what they can do and guarantees the OS gets control back." },
      ],
    },
    {
      id: "modes",
      title: "Restricted operations: user and kernel mode",
      kicker: "Problem 1",
      blocks: [
        { type: "p", text: "The processor has (at least) two modes. In **user mode**, code can't issue I/O or execute privileged instructions; trying raises an exception and the OS typically kills the process. In **kernel mode**, the OS can do anything." },
        { type: "p", text: "To do something privileged, a program makes a **system call**. It executes a special **trap** instruction, which jumps into the kernel and raises the privilege level. When the kernel is done, it executes **return-from-trap**, which drops back to user mode and resumes the program." },
        { type: "steps", items: [
          { title: "Boot", text: "The kernel initialises the **trap table**: for each event (system call, timer, illegal instruction, page fault), the address of its handler. Setting it is itself a privileged instruction." },
          { title: "Trap", text: "The program puts a **system-call number** in a register (or on the stack) and traps. The hardware saves registers on a per-process **kernel stack** and jumps to the handler." },
          { title: "Handle", text: "The kernel checks the call number and arguments (never trusting user pointers), does the work, and puts a return value in a register." },
          { title: "Return", text: "Return-from-trap restores the registers, switches to user mode and continues after the trap instruction." },
        ] },
        { type: "insight", tone: "warn", text: "The user program never says *where* in the kernel to jump, only *which* service it wants by number. If it could pick the address, it could skip permission checks. That level of indirection is a core protection mechanism." },
      ],
    },
    {
      id: "switching",
      title: "Switching between processes",
      kicker: "Problem 2",
      blocks: [
        { type: "p", text: "While a process runs, the OS isn't running at all. So how does it regain control?" },
        { type: "compare", columns: [
          { title: "Cooperative approach", subtitle: "Wait for the process to give up the CPU", tone: "amber", points: [
            "+ Simple: processes trap in for system calls, or call yield()",
            "+ Illegal operations also trap into the OS",
            "- A process in an infinite loop never gives control back",
            "- The only fix is rebooting",
          ] },
          { title: "Non-cooperative approach", subtitle: "A timer interrupt forces control back", tone: "green", points: [
            "+ The OS always regains control within a few milliseconds",
            "+ Enables fair time-sharing and preemption",
            "- The OS must handle interrupts at any point (concurrency)",
            "- Each interrupt has some overhead",
          ] },
        ] },
        { type: "p", text: "Once the OS has control, the **scheduler** decides whether to keep running the current process or switch. Switching is a **context switch**: save the current process's registers, restore another's, and return into it." },
        { type: "code", lang: "text", code: `Timer interrupt while A runs
  1. Hardware saves A's user registers onto A's kernel stack, enters kernel mode
  2. Kernel decides to switch to B
  3. switch(): save A's kernel registers into A's PCB,
               restore B's kernel registers from B's PCB,
               switch to B's kernel stack
  4. return-from-trap: hardware restores B's user registers from B's kernel stack
  5. B continues in user mode, as if it had just been interrupted` },
        { type: "insight", tone: "interview", text: "Notice the **two saves**: the hardware implicitly saves *user* registers when the interrupt happens; the OS explicitly saves *kernel* registers when it switches. Being able to explain that distinction is what separates a deep answer about context switches from a shallow one." },
      ],
    },
    {
      id: "cost",
      title: "What it costs",
      kicker: "Measuring the mechanism",
      blocks: [
        { type: "p", text: "A system call or context switch on a modern machine takes on the order of a microsecond or less, but the **indirect** costs are larger: after a switch, the caches, TLB and branch predictors are full of the previous process's data, so the new one runs slowly until they warm up." },
        { type: "table", head: ["Operation", "Rough cost", "Why it matters"], rows: [
          ["Function call", "~1 ns", "Baseline"],
          ["System call", "~100 ns – 1 µs", "Mode switch, register save and argument checks"],
          ["Context switch", "~1 – 5 µs direct", "Plus cache and TLB pollution afterwards"],
          ["Timer interval", "~1 – 10 ms", "Short enough to feel responsive, long enough to amortise switches"],
        ] },
        { type: "insight", tone: "tip", text: "While handling one interrupt, what if another arrives? Kernels briefly **disable interrupts** for short critical sections and use **locks** to protect their data structures. That's an early sign that the OS is a concurrent program." },
      ],
    },
  ],
  takeaways: [
    "Limited direct execution: run programs directly on the CPU, but restrict them and keep a way to regain control.",
    "User mode can't do privileged operations; a system call traps into kernel mode through the trap table.",
    "A timer interrupt guarantees the OS regains control even from an infinite loop.",
    "A context switch saves one process's registers and restores another's.",
    "Hardware saves user registers on the trap; the OS saves kernel registers on a switch.",
  ],
  quiz: [
    { q: "What happens if a user-mode program executes a privileged instruction?", options: ["It runs slowly", "The hardware raises an exception and the OS handles it, usually killing the process", "The CPU switches to kernel mode for it", "Nothing"], answer: 1, why: "Privileged instructions trap; the OS decides what to do, typically terminating the program." },
    { q: "How does a user program tell the kernel which service it wants?", options: ["By jumping to the handler's address", "By putting a system-call number in a register before trapping", "By writing to the trap table", "By calling a kernel function directly"], answer: 1, why: "The program specifies a number; the kernel looks up the handler, so user code can't choose arbitrary kernel addresses." },
    { q: "Why is the cooperative approach to multitasking risky?", options: ["It uses too much memory", "A process stuck in an infinite loop never returns control to the OS", "It needs a timer", "It can't do I/O"], answer: 1, why: "Without system calls or yields, the OS never runs again." },
    { q: "What guarantees the OS can take back the CPU?", options: ["The trap table", "A periodic timer interrupt", "The stack pointer", "Virtual memory"], answer: 1, why: "The timer forces a trap into the OS every few milliseconds." },
    { q: "Who sets up the trap table, and when?", options: ["Each process at startup", "The kernel at boot, using a privileged instruction", "The compiler", "The hardware vendor"], answer: 1, why: "Only kernel mode can install it, so user code can't redirect traps." },
    { q: "During a timer-driven context switch, which registers does the OS explicitly save into the PCB?", options: ["The user registers", "The kernel registers of the process being switched out", "Only the program counter", "None, hardware does everything"], answer: 1, why: "Hardware saves user registers on the kernel stack at the interrupt; switch() saves kernel registers to the PCB." },
    { q: "Why can a context switch slow a process down after it resumes?", options: ["Its code is reloaded from disk", "Caches and the TLB were filled by other processes", "Its priority drops", "The timer slows down"], answer: 1, why: "Cold caches and TLB cause extra misses until the working set is reloaded." },
  ],
};
