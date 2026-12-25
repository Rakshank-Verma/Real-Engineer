export default {
  id: "processes",
  number: 2,
  title: "The process and the process API",
  short: "Processes, fork & exec",
  summary:
    "The process is the OS's most basic abstraction: a running program with its own memory, registers and open files. Learn what a process is made of, the states it moves through, how the OS tracks it, and the UNIX trio fork(), exec() and wait() that every shell is built on.",
  minutes: 12,
  objectives: [
    "Describe a process's machine state: address space, registers (PC, stack pointer) and open files",
    "Walk through the running, ready and blocked states and the transitions between them",
    "Explain fork(), exec() and wait(), and why UNIX splits creation from loading",
    "Explain zombies, orphans, signals and how a shell implements redirection and pipes",
  ],
  walkthrough: {
    title: "How a shell runs a command",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "shell", label: "Shell", sub: "parent process", kind: "process", x: 130, y: 190,
          info: "The shell reads a command, then creates a child process to run it, so the shell itself keeps running." },
        { id: "kernel", label: "Kernel", sub: "process table", kind: "kernel", x: 450, y: 70,
          info: "The kernel keeps a process control block (PCB) for every process: state, PID, registers, memory map, open files, parent." },
        { id: "child", label: "Child", sub: "copy of the shell", kind: "process", x: 450, y: 300,
          info: "fork() makes an almost exact copy: same code, same memory contents, same open files. Only the return value differs (0 in the child, the child's PID in the parent)." },
        { id: "prog", label: "wc program", sub: "after exec()", kind: "file", x: 770, y: 300,
          info: "exec() replaces the child's code, data, heap and stack with a new program loaded from disk. The PID and open files stay the same." },
      ],
      edges: [
        ["shell", "kernel", { label: "fork()" }],
        ["kernel", "child"],
        ["child", "prog", { label: "exec()" }],
        ["shell", "child", { label: "wait()", dashed: true }],
      ],
      steps: [
        { title: "The shell calls fork()", text: "The kernel allocates a new PCB and PID, copies the parent's address space (lazily, with copy-on-write) and file descriptors, and marks the child ready.", add: ["shell", "kernel"], focus: ["shell", "kernel"], flows: ["shell>kernel"] },
        { title: "Two processes return from one call", text: "fork() returns twice: the child sees 0, the parent sees the child's PID. Which runs first is up to the scheduler, so code must not depend on it.", add: ["child"], focus: ["child"], flows: ["kernel>child"] },
        { title: "The child calls exec()", text: "Before exec, the child can rearrange its file descriptors (for redirection). exec() then loads the new program; on success it never returns.", add: ["prog"], focus: ["prog"], flows: ["child>prog"] },
        { title: "The parent waits", text: "The shell calls wait() and blocks until the child exits, then collects its exit status. Until then, an exited child lingers as a zombie.", focus: ["shell"], flows: ["shell>child"] },
      ],
    },
  },
  sections: [
    {
      id: "abstraction",
      title: "What a process is",
      kicker: "A running program",
      blocks: [
        { type: "p", text: "A program on disk is just bytes: code and static data. A **process** is that program **running**. To understand it, list what it can read or change while it runs, its **machine state**:" },
        { type: "list", items: [
          "**Memory (its address space):** the code, the static data, the heap (dynamically allocated) and the stack (local variables, return addresses).",
          "**Registers:** general-purpose registers plus special ones: the **program counter** (which instruction is next), the **stack pointer** and the frame pointer.",
          "**I/O state:** the list of files and sockets it has open.",
        ] },
        { type: "p", text: "To **create** a process, the OS loads code and static data into memory (modern systems do this **lazily**, page by page, as the code is touched), sets up a stack with `argc`/`argv`, sets up a heap, opens the three standard file descriptors (input, output, error), and jumps to `main()`." },
        { type: "insight", tone: "interview", text: "**Process vs program:** a program is a passive file; a process is an active instance with its own state. One program can run as many processes at once (think several terminal windows)." },
      ],
    },
    {
      id: "states",
      title: "Process states and the PCB",
      kicker: "Running, ready, blocked",
      blocks: [
        { type: "table", head: ["State", "Meaning", "Moves to"], rows: [
          ["Running", "Executing instructions on a CPU", "Ready (descheduled), Blocked (started I/O), or exits"],
          ["Ready", "Could run, but the OS chose another process", "Running (scheduled)"],
          ["Blocked", "Waiting for an event, such as a disk read finishing", "Ready (when the event happens)"],
        ] },
        { type: "p", text: "When a running process starts a disk read, the OS marks it **blocked** and runs something else, so the CPU isn't idle during slow I/O. When the I/O completes, an interrupt makes the process **ready** again. Deciding which ready process runs next is the **scheduler's** job." },
        { type: "p", text: "The OS tracks every process in a **process list**, one **process control block (PCB)** per process. It holds the PID, state, saved registers (the **register context**, restored on a context switch), memory map, open files, parent, and more. Linux calls it `task_struct`." },
        { type: "terms", items: [
          { term: "Zombie", def: "A process that has exited but whose parent hasn't called wait() yet. Its PCB stays so the parent can read the exit code." },
          { term: "Orphan", def: "A process whose parent exited first. It's re-parented to init (PID 1), which reaps it." },
        ] },
      ],
    },
    {
      id: "api",
      title: "fork(), exec() and wait()",
      kicker: "The UNIX process API",
      blocks: [
        { type: "code", lang: "c", code: `int rc = fork();
if (rc < 0) {                 // fork failed
    exit(1);
} else if (rc == 0) {         // child: becomes "wc"
    char *args[] = {"wc", "notes.txt", NULL};
    execvp(args[0], args);    // only returns on error
} else {                      // parent
    int status;
    waitpid(rc, &status, 0);  // block until the child exits
    printf("child %d done\\n", rc);
}` },
        { type: "list", items: [
          "**fork()** creates a near-identical copy of the calling process. It returns **0 in the child** and the **child's PID in the parent**. Output order between them is non-deterministic.",
          "**exec()** (execvp, execl, …) replaces the current program with a new one, keeping the PID and open file descriptors. It doesn't create a process.",
          "**wait() / waitpid()** blocks the parent until a child exits and collects its status, which also removes the zombie.",
        ] },
        { type: "insight", tone: "tip", text: "Modern kernels make fork() cheap with **copy-on-write**: parent and child share physical pages marked read-only, and a page is copied only when one of them writes to it. A fork followed immediately by exec copies almost nothing." },
      ],
    },
    {
      id: "why",
      title: "Why split fork and exec?",
      kicker: "The shell's trick",
      blocks: [
        { type: "p", text: "Separating creation from loading gives the shell a moment to set up the child's environment **after fork and before exec**. That's how redirection and pipes work without the new program knowing anything about them." },
        { type: "code", lang: "c", code: `// wc notes.txt > count.txt
if (fork() == 0) {
    close(STDOUT_FILENO);                               // free descriptor 1
    open("count.txt", O_CREAT | O_WRONLY | O_TRUNC, 0644); // lowest free fd: 1
    execlp("wc", "wc", "notes.txt", NULL);              // wc writes to fd 1 = the file
}` },
        { type: "p", text: "A pipe (`ls | wc -l`) works the same way: the shell creates a pipe, forks twice, and in each child uses `dup2()` to connect one end of the pipe to standard output or standard input before exec." },
        { type: "table", head: ["Other calls", "Purpose"], rows: [
          ["kill(pid, sig)", "Send a signal: SIGINT (Ctrl-C), SIGTSTP (Ctrl-Z), SIGKILL (can't be caught), SIGTERM"],
          ["signal() / sigaction()", "Install a handler so a process can react to a signal"],
          ["getpid() / getppid()", "Own PID and parent's PID"],
          ["ps, top", "Tools that list processes and their resource use"],
        ] },
        { type: "insight", tone: "interview", text: "Classic puzzle: how many processes does `fork(); fork(); fork();` create? Each fork doubles the count, so **8 processes** (7 new). And `if (fork() && fork())`… short-circuit evaluation means the child of the first fork never runs the second." },
      ],
    },
  ],
  takeaways: [
    "A process is a running program: address space, registers (PC, SP) and open files.",
    "Processes move between running, ready and blocked; the PCB stores everything needed to resume one.",
    "fork() copies the caller and returns twice; exec() replaces the program; wait() reaps the child.",
    "Splitting fork and exec lets the shell set up redirection and pipes in between.",
    "Copy-on-write makes fork cheap; unreaped children become zombies.",
  ],
  quiz: [
    { q: "What does fork() return in the child process?", options: ["The parent's PID", "0", "The child's PID", "-1"], answer: 1, why: "The child sees 0; the parent sees the child's PID; -1 means failure." },
    { q: "What does a successful exec() do?", options: ["Creates a new process", "Replaces the current program image, keeping the PID", "Waits for a child", "Duplicates file descriptors"], answer: 1, why: "exec loads a new program into the existing process and never returns on success." },
    { q: "A process issues a disk read. What state does it enter?", options: ["Ready", "Running", "Blocked", "Zombie"], answer: 2, why: "It waits for the I/O, so the OS runs something else until an interrupt makes it ready." },
    { q: "What is a zombie process?", options: ["A process stuck in an infinite loop", "An exited process whose parent hasn't called wait() yet", "A process with no parent", "A process using too much memory"], answer: 1, why: "Its PCB remains so the parent can collect the exit status." },
    { q: "Why does UNIX separate fork() and exec()?", options: ["Historical accident only", "So the shell can modify the child's environment (like file descriptors) before running the new program", "Because exec is slow", "To save memory"], answer: 1, why: "Redirection and pipes are set up between the two calls." },
    { q: "How many processes exist after a process runs fork(); fork(); fork(); (including itself)?", options: ["3", "4", "6", "8"], answer: 3, why: "Each fork doubles the number of processes: 2 × 2 × 2 = 8." },
    { q: "What makes fork() cheap on modern systems?", options: ["Lazy loading of the binary", "Copy-on-write sharing of pages", "Smaller stacks", "Skipping the PCB"], answer: 1, why: "Pages are shared read-only and copied only when written." },
    { q: "What's stored in the PCB's register context?", options: ["The process's open files", "Saved register values used to resume the process after a context switch", "The page table", "The program's source code"], answer: 1, why: "On a switch the OS saves registers here and restores them when the process runs again." },
  ],
};
