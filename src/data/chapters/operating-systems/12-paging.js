export default {
  id: "paging",
  number: 12,
  title: "Paging",
  short: "Pages, frames & page tables",
  summary:
    "Paging chops the address space into fixed-size pages and physical memory into frames of the same size, ending external fragmentation. Learn how a virtual address splits into a page number and offset, what lives in a page table entry, and why naive paging is both slow and memory-hungry.",
  minutes: 16,
  objectives: [
    "Explain pages, frames and why fixed-size units avoid external fragmentation",
    "Split a virtual address into VPN and offset and translate it through a page table",
    "Describe the bits in a page table entry: valid, protection, present, dirty, accessed",
    "Explain why linear page tables are large and why paging doubles memory accesses",
  ],
  walkthrough: {
    title: "Translating with a page table",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "va", label: "Virtual address", sub: "VPN | offset", kind: "cpu", x: 120, y: 180,
          info: "For a 64-byte address space with 16-byte pages, the top 2 bits are the virtual page number (VPN) and the low 4 bits the offset." },
        { id: "ptbr", label: "Page-table base", sub: "register", kind: "kernel", x: 400, y: 70,
          info: "A register holds the physical address of the current process's page table. It changes on every context switch." },
        { id: "pt", label: "Page table", sub: "one PTE per page", kind: "db", x: 400, y: 260,
          info: "Indexed by VPN. Each page table entry holds the physical frame number (PFN) plus valid, protection, present, dirty and accessed bits." },
        { id: "mem", label: "Physical frame", sub: "PFN | offset", kind: "memory", x: 740, y: 180, w: 170,
          info: "The physical address is the PFN with the same offset appended. The offset never changes." },
      ],
      edges: [
        ["va", "pt", { label: "VPN" }],
        ["ptbr", "pt"],
        ["pt", "mem", { label: "PFN" }],
        ["va", "mem", { label: "offset", dashed: true }],
      ],
      steps: [
        { title: "Split the address", text: "Virtual address 21 in a 64-byte space is 01 0101: VPN 1, offset 5.", add: ["va"], focus: ["va"] },
        { title: "Find the page table", text: "The page-table base register points at this process's table in physical memory.", add: ["ptbr", "pt"], focus: ["ptbr"], flows: ["ptbr>pt"] },
        { title: "Look up the PTE", text: "Entry 1 says page 1 lives in frame 7 and is valid. Fetching it is an extra memory access.", focus: ["pt"], flows: ["va>pt"] },
        { title: "Form the physical address", text: "Frame 7 with offset 5 gives 111 0101 = 117. Now the real access can happen.", add: ["mem"], focus: ["mem"], flows: [["pt>mem", "va>mem"]] },
      ],
    },
  },
  sections: [
    {
      id: "idea",
      title: "Fixed-size pieces",
      kicker: "Pages and frames",
      blocks: [
        { type: "p", text: "Instead of variable-sized segments, **paging** divides the address space into fixed-size units called **pages**, and physical memory into **page frames** of the same size. Any page can go in any free frame, so allocation is just taking frames off a free list: no external fragmentation, no fit policy, no compaction." },
        { type: "p", text: "Paging also handles **sparse** address spaces gracefully: the OS doesn't need to know which way the heap or stack grows. To track where each page lives, the OS keeps a per-process **page table**." },
        { type: "insight", tone: "tip", text: "Page sizes are powers of two, usually **4 KB** on x86 and Arm, with **huge pages** of 2 MB or 1 GB available for big memory users like databases." },
      ],
    },
    {
      id: "translate",
      title: "Translating an address",
      kicker: "VPN and offset",
      blocks: [
        { type: "p", text: "A virtual address splits into a **virtual page number (VPN)** and an **offset** within the page. With 4 KB pages, the offset is the low 12 bits; in a 32-bit address the VPN is the top 20 bits. Translation replaces the VPN with a **physical frame number (PFN)** and keeps the offset." },
        { type: "code", lang: "c", code: `// Hardware translation with a linear page table
VPN     = (VirtualAddress & VPN_MASK) >> SHIFT;
PTEAddr = PTBR + (VPN * sizeof(PTE));          // page-table base register
PTE     = AccessMemory(PTEAddr);               // extra memory access!
if (PTE.Valid == False)
    RaiseException(SEGMENTATION_FAULT);
else if (CanAccess(PTE.ProtectBits) == False)
    RaiseException(PROTECTION_FAULT);
else {
    offset   = VirtualAddress & OFFSET_MASK;
    PhysAddr = (PTE.PFN << SHIFT) | offset;
    Register = AccessMemory(PhysAddr);
}` },
        { type: "widget", name: "PagingTlbSim" },
      ],
    },
    {
      id: "pte",
      title: "What's in a page table entry",
      kicker: "More than a frame number",
      blocks: [
        { type: "terms", items: [
          { term: "Valid bit", def: "Whether this page is part of the address space at all. The space between heap and stack is invalid and needs no frame." },
          { term: "Protection bits", def: "Read, write, execute. Writing to read-only code traps." },
          { term: "Present bit", def: "Whether the page is in memory or swapped out to disk (chapter 15)." },
          { term: "Dirty bit", def: "Set when the page is modified, so the OS knows it must be written back before eviction." },
          { term: "Accessed (reference) bit", def: "Set when the page is used, which helps page replacement decide what's popular." },
          { term: "User/supervisor bit", def: "Whether user-mode code can access the page (x86)." },
        ] },
        { type: "p", text: "The simplest structure is a **linear page table**: an array indexed by VPN. On x86 a PTE is 4 bytes; on 64-bit systems, 8 bytes." },
      ],
    },
    {
      id: "problems",
      title: "Two big problems",
      kicker: "Too big, too slow",
      blocks: [
        { type: "p", text: "**Size.** A 32-bit address space with 4 KB pages has 2²⁰ pages. At 4 bytes per entry, every process needs a **4 MB** page table, mostly describing invalid pages. With 100 processes, that's 400 MB just for page tables." },
        { type: "p", text: "**Speed.** Every memory reference now needs an extra memory access to fetch the PTE first. A program that would make one access makes two, roughly halving speed." },
        { type: "widget", name: "PageTableSizeCalc" },
        { type: "insight", tone: "interview", text: "\"Paging vs segmentation\": paging uses fixed-size units, so no external fragmentation and simple allocation, but needs big page tables and extra lookups. Segmentation has small tables but external fragmentation. Modern systems use paging, with the **TLB** (next chapter) fixing speed and **multi-level page tables** (chapter 14) fixing size." },
      ],
    },
  ],
  takeaways: [
    "Paging splits memory into fixed-size pages and frames, eliminating external fragmentation.",
    "A virtual address is a VPN plus an offset; translation swaps the VPN for a PFN.",
    "PTEs hold the PFN and valid, protection, present, dirty and accessed bits.",
    "Linear page tables are huge (4 MB per process for 32-bit addresses with 4 KB pages).",
    "Every access needs an extra memory access to read the PTE, unless something caches translations.",
  ],
  quiz: [
    { q: "Why does paging avoid external fragmentation?", options: ["Pages are compressed", "All units are the same size, so any free frame fits any page", "It uses compaction", "Pages are on disk"], answer: 1, why: "Fixed-size allocation never leaves unusable odd-sized holes." },
    { q: "With 4 KB pages, how many bits of a virtual address are the offset?", options: ["4", "10", "12", "20"], answer: 2, why: "2¹² = 4096." },
    { q: "In a 64-byte address space with 16-byte pages, what are the VPN and offset of virtual address 21?", options: ["VPN 0, offset 21", "VPN 1, offset 5", "VPN 2, offset 1", "VPN 5, offset 1"], answer: 1, why: "21 = 16 × 1 + 5." },
    { q: "What does the dirty bit record?", options: ["The page is invalid", "The page has been modified since it was loaded", "The page is shared", "The page was recently accessed"], answer: 1, why: "A dirty page must be written back to disk before it's evicted." },
    { q: "How big is a linear page table for a 32-bit address space with 4 KB pages and 4-byte PTEs?", options: ["4 KB", "1 MB", "4 MB", "4 GB"], answer: 2, why: "2²⁰ entries × 4 bytes = 4 MB." },
    { q: "Why does naive paging slow programs down?", options: ["Pages are on disk", "Every access needs an extra memory access to read the page table entry", "The CPU must zero pages", "Context switches take longer"], answer: 1, why: "Translation needs the PTE before the real access." },
    { q: "What does the valid bit mark?", options: ["Whether the page is in memory", "Whether the page is part of the address space at all", "Whether it's writable", "Whether it's dirty"], answer: 1, why: "Unused regions are marked invalid and need no frames." },
  ],
};
