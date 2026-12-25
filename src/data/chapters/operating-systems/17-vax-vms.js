export default {
  id: "vax-vms",
  number: 17,
  title: "Case study: the VAX/VMS virtual memory system",
  short: "A real VM system",
  summary:
    "See every idea from this module combined in one real system. VAX/VMS (whose lead architect later led Windows NT) had to work around tiny pages and a missing reference bit. Learn its address space layout, segmented FIFO replacement, page clustering, and the lazy tricks every modern OS copied: demand zeroing and copy-on-write.",
  minutes: 11,
  objectives: [
    "Describe the VAX's hybrid of paging and segmentation and how VMS kept page tables small",
    "Explain why page 0 is invalid and why the kernel is mapped into every address space",
    "Explain segmented FIFO with second-chance lists, and page clustering",
    "Explain demand zeroing and copy-on-write, and how Linux uses the same ideas",
  ],
  walkthrough: {
    title: "The VAX/VMS address space",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "p0", label: "P0: user code + heap", sub: "page 0 invalid", kind: "file", x: 160, y: 80, w: 200,
          info: "The first quarter of the 32-bit space. Page 0 is never mapped, so dereferencing a null pointer traps." },
        { id: "p1", label: "P1: user stack", sub: "grows down", kind: "memory", x: 160, y: 200, w: 200,
          info: "The second quarter. P0 and P1 each have their own page table with base and bounds, so the gap between heap and stack needs no PTEs." },
        { id: "s", label: "S: system space", sub: "kernel code, data, heap", kind: "kernel", x: 160, y: 320, w: 200,
          info: "The upper half holds the OS, mapped identically into every process and protected from user mode." },
        { id: "ptkern", label: "User page tables", sub: "live in kernel virtual memory", kind: "db", x: 520, y: 140,
          info: "VMS allocated user page tables out of system space, so they could themselves be swapped to disk under memory pressure." },
        { id: "tlb", label: "Hardware TLB", sub: "hides the extra lookups", kind: "cache", x: 780, y: 260,
          info: "Translating a user address could require first translating the address of its page table through the system page table. The TLB usually skips all of this." },
      ],
      edges: [
        ["p0", "ptkern"],
        ["p1", "ptkern"],
        ["s", "ptkern", { dashed: true }],
        ["ptkern", "tlb"],
      ],
      steps: [
        { title: "Process space", text: "The lower half of the address space is per-process: code and heap in P0, the stack in P1.", add: ["p0", "p1"], focus: ["p0", "p1"] },
        { title: "System space", text: "The kernel lives in the upper half of every address space. A system call needs no address-space switch, and kernel code can easily copy to and from user memory.", add: ["s"], focus: ["s"] },
        { title: "Pageable page tables", text: "Per-process page tables were allocated in kernel virtual memory, so the system could swap them out when memory was tight.", add: ["ptkern"], focus: ["ptkern"], flows: [["p0>ptkern", "p1>ptkern"]] },
        { title: "The TLB makes it fast", text: "All this indirection would be slow, but hardware TLB hits avoid it most of the time.", add: ["tlb"], focus: ["tlb"], flows: ["ptkern>tlb"] },
      ],
    },
  },
  sections: [
    {
      id: "background",
      title: "Background: the curse of generality",
      kicker: "One OS, many machines",
      blocks: [
        { type: "p", text: "The VAX-11 minicomputer arrived from Digital Equipment Corporation in the late 1970s, and its OS, VAX/VMS, had to run well on everything from cheap low-end VAXen to powerful high-end machines. Dave Cutler, one of its main architects, later led the development of Windows NT. VMS is also a good example of software hiding hardware flaws." },
        { type: "p", text: "The VAX had a 32-bit virtual address space and **512-byte pages**, so a virtual address was a 23-bit VPN and a 9-bit offset. The top two VPN bits chose a segment: a **hybrid of paging and segmentation**." },
      ],
    },
    {
      id: "address-space",
      title: "Keeping page tables small",
      kicker: "Two tricks",
      blocks: [
        { type: "p", text: "Pages that small make linear page tables huge, so VMS reduced the pressure in two ways." },
        { type: "list", items: [
          "**Per-segment page tables:** P0 (code and heap) and P1 (stack) each get a page table with base and bounds registers, so the unused middle of the address space costs nothing.",
          "**Page tables in kernel virtual memory:** user page tables are allocated in system space (S), so under memory pressure the kernel can swap parts of them to disk.",
        ] },
        { type: "p", text: "The real address space has a few more details worth knowing. **Page 0 is marked invalid** so that null-pointer dereferences trap, which is why `*NULL` crashes your program. And the **kernel is mapped into every process's address space** (protected from user mode), which makes system calls cheap and lets the kernel access user buffers directly. Most modern OSes did the same until Meltdown led to kernel page-table isolation." },
      ],
    },
    {
      id: "replacement",
      title: "Page replacement without a reference bit",
      kicker: "Segmented FIFO",
      blocks: [
        { type: "p", text: "The VAX PTE had a valid bit, protection bits, a dirty bit, a few bits for the OS and a PFN, but **no reference bit**. The designers also worried about **memory hogs**: programs that use so much memory that others can't run. Global LRU doesn't protect against them." },
        { type: "steps", items: [
          { title: "Resident set size", text: "Each process may keep at most a fixed number of pages in memory, its RSS. Its pages are on a per-process FIFO list." },
          { title: "Evict FIFO", text: "When a process exceeds its RSS, its oldest page is removed from its list. No hardware support needed." },
          { title: "Second-chance lists", text: "The removed page goes onto a global **clean-page free list** or a **dirty-page list**. If its owner touches it again before it's reused, the page is reclaimed from the list without a disk access." },
          { title: "Close to LRU", text: "The bigger the second-chance lists, the closer segmented FIFO gets to LRU." },
        ] },
        { type: "p", text: "**Page clustering** made swapping efficient despite the tiny pages: VMS grouped batches of pages from the dirty list and wrote them to disk in one large write. Most modern systems cluster writes for the same reason." },
        { type: "insight", tone: "tip", text: "No reference bit? You can emulate one: mark pages inaccessible, and when a process touches one, the trap tells the OS it's in use; restore its protection and note it. Too aggressive and the traps cost too much; too passive and every page looks used." },
      ],
    },
    {
      id: "lazy",
      title: "Lazy optimisations",
      kicker: "Demand zeroing and copy-on-write",
      blocks: [
        { type: "p", text: "**Demand zeroing.** When a process grows its heap, the OS must give it zeroed pages (so it can't read another process's old data). Rather than finding and zeroing a page immediately, the OS just adds an inaccessible PTE. Only if the process actually touches the page does a trap make the OS find, zero and map it. Pages that are never used cost nothing." },
        { type: "p", text: "**Copy-on-write (COW).** To copy a page between address spaces, map it read-only into both. If both only read it, nothing is copied. If one writes, the trap makes the OS allocate a new page, copy the data, and map it privately. This is what makes `fork()` cheap, since most children call `exec()` immediately and never write to most pages." },
        { type: "table", head: ["Idea", "In VMS", "In Linux today"], rows: [
          ["Kernel in every address space", "System space S", "Upper part of each address space (with page-table isolation since Meltdown)"],
          ["Null page invalid", "Page 0 unmapped", "Low pages unmapped (mmap_min_addr)"],
          ["Laziness", "Demand zeroing, COW", "Demand paging, demand zeroing, COW for fork"],
          ["Replacement", "Segmented FIFO + second-chance lists", "Active/inactive lists with reference bits (a 2Q/clock-like design)"],
        ] },
        { type: "insight", tone: "interview", text: "\"How is fork() fast if it copies the address space?\" Answer: copy-on-write. Parent and child share all pages read-only, and a page is copied only when one of them writes to it." },
      ],
    },
  ],
  takeaways: [
    "VAX/VMS combined paging with segmentation to handle tiny 512-byte pages.",
    "Page tables lived in kernel virtual memory so they could be swapped.",
    "Page 0 is invalid to catch null pointers; the kernel is mapped into every address space.",
    "Segmented FIFO with second-chance lists approximated LRU without a reference bit and limited memory hogs.",
    "Demand zeroing and copy-on-write are lazy tricks every modern OS uses.",
  ],
  quiz: [
    { q: "Why does dereferencing a NULL pointer crash a program?", options: ["The compiler inserts a check", "Page 0 is marked invalid, so the access traps", "Address 0 holds the kernel", "The CPU doesn't support address 0"], answer: 1, why: "The OS leaves the first page unmapped deliberately." },
    { q: "Why did VMS allocate user page tables in kernel virtual memory?", options: ["For speed", "So they could be swapped to disk under memory pressure", "Because the hardware required it", "To share them"], answer: 1, why: "Pageable page tables reduce memory pressure." },
    { q: "What hardware feature did the VAX lack that page replacement usually relies on?", options: ["A dirty bit", "A reference (use) bit", "A valid bit", "A TLB"], answer: 1, why: "VMS designed segmented FIFO to work without it." },
    { q: "In segmented FIFO, what happens if a process touches a page that's on the global clean list?", options: ["It faults to disk", "It reclaims the page from the list without a disk read", "It's killed", "The page is zeroed"], answer: 1, why: "The second-chance lists act as a buffer before pages are truly gone." },
    { q: "What does demand zeroing avoid?", options: ["Page faults", "Zeroing pages that are never used", "Copy-on-write", "Swapping"], answer: 1, why: "The page is zeroed only when first accessed." },
    { q: "With copy-on-write, when is a page actually copied?", options: ["At fork", "When either process writes to it", "When either process reads it", "Never"], answer: 1, why: "The write traps and the OS makes a private copy." },
    { q: "What was the purpose of a per-process resident set size?", options: ["To speed up the TLB", "To stop memory hogs from taking memory from others", "To enable huge pages", "To track dirty pages"], answer: 1, why: "Each process is capped and evicts its own pages FIFO." },
  ],
};
