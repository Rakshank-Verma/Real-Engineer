export default {
  id: "swapping-mechanisms",
  number: 15,
  title: "Swapping: mechanisms",
  short: "Page faults & swap space",
  summary:
    "To give processes the illusion of more memory than the machine has, the OS keeps less-used pages on disk. Learn swap space, the present bit, exactly what happens during a page fault, and why the OS evicts pages in the background before memory runs out.",
  minutes: 9,
  objectives: [
    "Explain why the OS supports address spaces larger than physical memory",
    "Describe swap space and the present bit",
    "Walk through the full page-fault path, including the OS handler and disk I/O",
    "Explain high and low watermarks and the swap daemon",
  ],
  walkthrough: {
    title: "Handling a page fault",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "cpu", label: "CPU", sub: "access page 5", kind: "cpu", x: 120, y: 190,
          info: "The program touches a page. The TLB misses, and the PTE says the page is valid but not present." },
        { id: "pt", label: "Page table", sub: "present = 0", kind: "db", x: 400, y: 80,
          info: "The PTE stores the page's disk address instead of a PFN when it isn't in memory." },
        { id: "os", label: "Page-fault handler", sub: "OS", kind: "kernel", x: 400, y: 300,
          info: "The hardware raises a page fault. The OS finds a free frame (evicting one if needed) and starts a disk read." },
        { id: "swap", label: "Swap space", sub: "on disk", kind: "disk", x: 720, y: 300,
          info: "Disk space reserved for pages that don't fit in memory. Reading a page takes milliseconds on a hard disk." },
        { id: "mem", label: "Free frame", sub: "page loaded", kind: "memory", x: 720, y: 80,
          info: "When the read completes, the OS updates the PTE (present = 1, PFN) and retries the instruction." },
      ],
      edges: [
        ["cpu", "pt", { label: "TLB miss" }],
        ["pt", "os", { label: "page fault" }],
        ["os", "swap", { label: "read page" }],
        ["swap", "mem"],
        ["mem", "cpu", { label: "retry", dashed: true }],
      ],
      steps: [
        { title: "TLB miss, then the PTE", text: "The hardware walks the page table and finds the page valid but not present.", add: ["cpu", "pt"], focus: ["pt"], flows: ["cpu>pt"] },
        { title: "Page fault", text: "The hardware traps into the OS's page-fault handler. The faulting process is blocked.", add: ["os"], focus: ["os"], flows: ["pt>os"] },
        { title: "Read from swap", text: "The OS finds a free frame (running replacement if memory is full) and issues a disk read using the address stored in the PTE. Other processes run meanwhile.", add: ["swap", "mem"], focus: ["swap"], flows: ["os>swap", "swap>mem"] },
        { title: "Update and retry", text: "The PTE now says present with the new PFN. The instruction is retried: a TLB miss, then a hit.", focus: ["mem", "cpu"], flows: ["mem>cpu"] },
      ],
    },
  },
  sections: [
    {
      id: "why",
      title: "Beyond physical memory",
      kicker: "A bigger illusion",
      blocks: [
        { type: "p", text: "So far we assumed every page of every running process fits in physical memory. Real systems want more: a large address space per process (so programmers don't worry about memory size) and many processes running at once. To support that, the OS uses a slower, bigger device, usually a disk or SSD, to hold pages that aren't currently needed." },
        { type: "p", text: "In the past, programmers used **memory overlays**: manually swapping code and data in and out. Virtual memory makes that automatic and transparent." },
      ],
    },
    {
      id: "swap",
      title: "Swap space and the present bit",
      kicker: "Where pages go",
      blocks: [
        { type: "p", text: "The OS reserves disk space, **swap space**, for pages moved out of memory, and remembers each swapped page's **disk address**. Code pages don't need swap: they can be reloaded from the program's binary on disk." },
        { type: "p", text: "Each PTE gets a **present bit**. If it's 1, the page is in memory and translation proceeds as normal. If it's 0, the page is on disk, and accessing it causes a **page fault** (often called a page miss)." },
        { type: "insight", tone: "tip", text: "\"Page fault\" doesn't mean an error. It means the hardware needs the OS to handle something about the page: usually bringing it in from disk. A truly illegal access is a segmentation fault." },
      ],
    },
    {
      id: "fault",
      title: "The page fault",
      kicker: "Hardware and OS together",
      blocks: [
        { type: "code", lang: "c", code: `// Hardware, on a TLB miss
PTE = AccessMemory(PTEAddr);
if (PTE.Valid == False)        RaiseException(SEGMENTATION_FAULT);
else if (!CanAccess(PTE))      RaiseException(PROTECTION_FAULT);
else if (PTE.Present == True)  { TLB_Insert(VPN, PTE.PFN, PTE.ProtectBits); RetryInstruction(); }
else                           RaiseException(PAGE_FAULT);

// OS page-fault handler
PFN = FindFreePhysicalPage();
if (PFN == -1)                 PFN = EvictPage();   // run the replacement policy
DiskRead(PTE.DiskAddr, PFN);                        // sleep until the I/O completes
PTE.present = True;
PTE.PFN     = PFN;
RetryInstruction();` },
        { type: "p", text: "Even on hardware-managed-TLB systems, the **OS** handles page faults. Disks are so slow that the cost of running OS code is negligible, and the OS must understand swap space anyway. While the I/O is in flight, the faulting process is **blocked**, so the OS runs other processes: another case of overlapping I/O with computation." },
        { type: "table", head: ["Event", "Approximate cost"], rows: [
          ["TLB hit", "< 1 ns"],
          ["TLB miss, page-table walk", "~10 – 100 ns"],
          ["Page fault served from an SSD", "~10 – 100 µs"],
          ["Page fault served from a hard disk", "~5 – 10 ms (millions of instructions)"],
        ] },
      ],
    },
    {
      id: "watermarks",
      title: "When replacements really happen",
      kicker: "The swap daemon",
      blocks: [
        { type: "p", text: "Waiting until memory is completely full to evict anything is unrealistic. Most OSes keep a small amount of memory free using a **high watermark (HW)** and **low watermark (LW)**. When fewer than LW pages are free, a background thread, the **swap daemon** (or page daemon; `kswapd` on Linux), evicts pages until HW pages are free, then sleeps." },
        { type: "p", text: "Doing it in the background lets the OS **cluster** writes: write many dirty pages to swap at once, which disks handle far more efficiently than scattered single-page writes. It can also do work when the system is otherwise idle." },
        { type: "insight", tone: "interview", text: "If asked \"what happens when you access memory?\", the complete answer has three outcomes after a TLB miss: the page is present (insert into the TLB and retry), valid but not present (page fault, read from disk, retry), or invalid (segfault and usually kill the process)." },
      ],
    },
  ],
  takeaways: [
    "Swap space on disk lets address spaces exceed physical memory.",
    "The present bit says whether a page is in memory or on disk.",
    "A page fault traps to the OS, which finds a frame, reads the page and retries the instruction.",
    "The faulting process blocks during the disk I/O, so others run.",
    "A swap daemon keeps memory between low and high watermarks and clusters writes.",
  ],
  quiz: [
    { q: "What does a present bit of 0 mean?", options: ["The page is invalid", "The page is valid but on disk", "The page is read-only", "The page is dirty"], answer: 1, why: "Accessing it triggers a page fault so the OS can bring it in." },
    { q: "Who handles a page fault on an x86 machine with a hardware-managed TLB?", options: ["The hardware", "The OS", "The program", "The disk controller"], answer: 1, why: "The OS always handles page faults; it manages swap space and disk I/O." },
    { q: "What happens to the faulting process while the disk read is in progress?", options: ["It spins", "It's blocked, and the OS runs other processes", "It's killed", "It continues with stale data"], answer: 1, why: "The I/O overlaps with other work." },
    { q: "After the page is loaded, what does the OS do?", options: ["Skips the faulting instruction", "Updates the PTE and retries the instruction", "Restarts the process", "Flushes all caches"], answer: 1, why: "The retry then misses in the TLB, finds the PTE present and succeeds." },
    { q: "Why do OSes keep some memory free using watermarks?", options: ["For security", "So page faults can find a free frame quickly and evictions can be batched", "To reduce TLB misses", "Because disks require it"], answer: 1, why: "A background daemon evicts in bulk instead of one page at a time during faults." },
    { q: "Do code pages need swap space?", options: ["Always", "Not necessarily: they can be reloaded from the program's binary", "Only on SSDs", "Only for the kernel"], answer: 1, why: "Unmodified code already exists on disk in the executable." },
  ],
};
