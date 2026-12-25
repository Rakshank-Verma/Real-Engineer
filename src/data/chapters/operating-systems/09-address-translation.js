export default {
  id: "address-translation",
  number: 9,
  title: "Address translation",
  short: "Base and bounds",
  summary:
    "How does every memory access a program makes end up at the right physical location, safely and fast? Start with the simplest hardware mechanism, base and bounds registers, and see what the hardware and OS each have to do to relocate processes dynamically.",
  minutes: 14,
  objectives: [
    "Explain hardware-based address translation and why it must happen on every access",
    "Translate virtual addresses using base and bounds registers",
    "List the hardware support (MMU, privileged registers, exceptions) and OS duties involved",
    "Explain internal fragmentation, the main weakness of base and bounds",
  ],
  walkthrough: {
    title: "Translating one memory access",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "cpu", label: "CPU", sub: "load from 15 KB", kind: "cpu", x: 120, y: 180,
          info: "The program issues a virtual address. It has no idea where its memory really lives." },
        { id: "bounds", label: "Bounds check", sub: "VA < 16 KB?", kind: "lock", x: 380, y: 90,
          info: "If the address is beyond the address space size, the hardware raises an exception and the OS takes over (usually killing the process)." },
        { id: "base", label: "Add base", sub: "PA = VA + 32 KB", kind: "kernel", x: 380, y: 270,
          info: "The base register holds where this process's address space starts in physical memory. Adding it relocates every access." },
        { id: "mem", label: "Physical memory", sub: "byte at 47 KB", kind: "memory", x: 720, y: 270, w: 180,
          info: "The access lands at the real location. Another process with a different base reads completely different memory." },
        { id: "fault", label: "Exception", sub: "out of bounds", kind: "external", x: 720, y: 90,
          info: "An out-of-bounds access traps into the OS's exception handler." },
      ],
      edges: [
        ["cpu", "bounds"],
        ["bounds", "base", { label: "ok" }],
        ["base", "mem"],
        ["bounds", "fault", { label: "too big", dashed: true }],
      ],
      steps: [
        { title: "A virtual address", text: "The program loads from virtual address 15 KB in its 16 KB address space.", add: ["cpu"], focus: ["cpu"] },
        { title: "Check the bounds", text: "The MMU compares the address with the bounds register (16 KB). 15 KB is inside, so the access is allowed.", add: ["bounds", "fault"], focus: ["bounds"], flows: ["cpu>bounds"] },
        { title: "Add the base", text: "The process was loaded at 32 KB, so the physical address is 15 + 32 = 47 KB.", add: ["base", "mem"], focus: ["base"], flows: ["bounds>base", "base>mem"] },
        { title: "An illegal access", text: "Loading from 20 KB fails the bounds check. The hardware raises an exception and the OS handles it.", focus: ["fault"], flows: ["cpu>bounds", "bounds>fault"] },
      ],
    },
  },
  sections: [
    {
      id: "idea",
      title: "Hardware-based address translation",
      kicker: "Every access, every time",
      blocks: [
        { type: "p", text: "Just as limited direct execution lets programs run on the CPU while the OS keeps control, memory virtualization lets programs access memory directly, with the hardware stepping in on **every** access. The hardware transforms each **virtual address** (the one in the instruction) into a **physical address** (where the data really is). That's **address translation**." },
        { type: "p", text: "Start with simple assumptions: each address space is contiguous in physical memory, smaller than physical memory, and all the same size. Consider this C fragment and the instructions it compiles to:" },
        { type: "code", lang: "text", code: `x = x + 3;          // x lives at virtual address 15 KB

128: movl 0x0(%ebx), %eax   ; load x into eax   (fetch at 128, load from 15 KB)
132: addl $0x03, %eax       ; add 3             (fetch at 132)
135: movl %eax, 0x0(%ebx)   ; store it back     (fetch at 135, store to 15 KB)` },
        { type: "p", text: "That's five memory accesses: three instruction fetches and a load and a store. All of them use virtual addresses, and all must be translated." },
      ],
    },
    {
      id: "base-bounds",
      title: "Base and bounds",
      kicker: "Dynamic relocation",
      blocks: [
        { type: "p", text: "The first translation hardware, from the late 1950s, used two registers per CPU: **base** and **bounds** (also called limit). The program is compiled as if it starts at address 0. When the OS starts it, it picks a free spot in physical memory and sets base to that address." },
        { type: "code", lang: "text", code: `physical address = virtual address + base
if virtual address >= bounds: raise exception` },
        { type: "p", text: "Because relocation happens at run time and the OS can change base later (moving a process), this is called **dynamic relocation**. Compare static relocation, where a loader rewrote every address in the binary before running it: no protection, and very hard to move a process afterwards." },
        { type: "widget", name: "AddressTranslationSim" },
        { type: "insight", tone: "tip", text: "The part of the CPU that does translation is the **memory management unit (MMU)**. Base and bounds is its simplest form; later chapters add segment registers, page tables and TLBs to it." },
      ],
    },
    {
      id: "support",
      title: "Who does what",
      kicker: "Hardware and OS together",
      blocks: [
        { type: "table", head: ["Hardware must provide", "Why"], rows: [
          ["Privileged (kernel) mode", "So user programs can't change base and bounds"],
          ["Base and bounds registers per CPU", "To translate and check each address"],
          ["Translation and bounds-check circuitry", "So it happens on every access at full speed"],
          ["Privileged instructions to update base/bounds", "The OS sets them when switching processes"],
          ["Privileged instructions to register exception handlers", "So the OS decides what happens on a bad access"],
          ["Exceptions on out-of-bounds or privileged access", "To hand control to the OS"],
        ] },
        { type: "table", head: ["The OS must", "When"], rows: [
          ["Find space for a new process (a free list of slots)", "Process creation"],
          ["Reclaim its memory", "Process termination"],
          ["Save and restore base/bounds in the PCB", "Every context switch"],
          ["Handle exceptions, usually by killing the offender", "Out-of-bounds access"],
        ] },
        { type: "p", text: "Because translation is per-process state, the OS can move a stopped process: copy its memory to a new place and update the saved base. The program never notices." },
      ],
    },
    {
      id: "limits",
      title: "Where base and bounds falls short",
      kicker: "Internal fragmentation",
      blocks: [
        { type: "p", text: "A process's heap and stack sit at opposite ends of its address space with a big gap in between. Base and bounds must reserve physical memory for the **whole** address space, so that unused gap wastes real memory. Space wasted inside an allocated region is **internal fragmentation**." },
        { type: "p", text: "It also requires an address space to fit contiguously in physical memory, which rules out large, sparse address spaces. The next chapter generalises base and bounds to one pair per logical segment." },
        { type: "insight", tone: "interview", text: "If asked \"what happens on a memory access?\", start here: the CPU issues a virtual address, the MMU checks it against limits and translates it, and illegal accesses raise an exception handled by the OS. Then layer on paging and the TLB." },
      ],
    },
  ],
  takeaways: [
    "Address translation turns every virtual address into a physical one in hardware.",
    "Base and bounds: PA = VA + base, and VA must be below bounds.",
    "Dynamic relocation lets the OS place and move processes anywhere in memory.",
    "Hardware provides privileged registers and exceptions; the OS manages free memory and saves base/bounds on context switches.",
    "Base and bounds wastes the gap between heap and stack: internal fragmentation.",
  ],
  quiz: [
    { q: "A process has base 32 KB and bounds 16 KB. What physical address does virtual address 4 KB map to?", options: ["4 KB", "28 KB", "36 KB", "Exception"], answer: 2, why: "4 KB + 32 KB = 36 KB, and 4 KB is within bounds." },
    { q: "Same process: virtual address 20 KB?", options: ["52 KB", "20 KB", "Exception (out of bounds)", "12 KB"], answer: 2, why: "20 KB ≥ 16 KB bounds, so the hardware raises an exception." },
    { q: "Why must updating base and bounds be privileged?", options: ["It's slow", "Otherwise a program could point them anywhere and access others' memory", "The compiler sets them", "They're read-only"], answer: 1, why: "Protection depends on only the OS controlling translation." },
    { q: "What does the OS do with base and bounds on a context switch?", options: ["Nothing", "Saves the old process's values to its PCB and loads the new process's", "Doubles them", "Clears memory"], answer: 1, why: "There's one pair per CPU, so they're part of each process's saved state." },
    { q: "What's 'dynamic' about dynamic relocation?", options: ["The program rewrites itself", "Translation happens at run time, so the OS can move a process", "Addresses are random", "The heap grows"], answer: 1, why: "Static relocation fixed addresses at load time." },
    { q: "Main weakness of base and bounds?", options: ["It's slow", "The unused gap between heap and stack still occupies physical memory", "No protection", "It needs a TLB"], answer: 1, why: "The whole address space must be allocated contiguously: internal fragmentation." },
    { q: "How many memory accesses does a load-add-store sequence of three instructions make?", options: ["2", "3", "5", "6"], answer: 2, why: "Three instruction fetches plus one data load and one data store." },
  ],
};
