export default {
  id: "smaller-page-tables",
  number: 14,
  title: "Smaller page tables",
  short: "Multi-level page tables",
  summary:
    "Linear page tables waste megabytes per process on entries for unused memory. Shrink them with bigger pages, hybrid paging and segmentation, inverted tables, and above all multi-level page tables, the design every modern CPU uses. Learn how a multi-level walk works and what it costs.",
  minutes: 13,
  objectives: [
    "Explain why bigger pages shrink tables but cause internal fragmentation",
    "Describe the hybrid of paging and segmentation and its drawbacks",
    "Walk through a two-level page-table lookup using a page directory",
    "Explain the time-space trade-off of multi-level tables, inverted page tables and swapping page tables",
  ],
  walkthrough: {
    title: "A two-level page-table walk",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "va", label: "Virtual address", sub: "PD index | PT index | offset", kind: "cpu", x: 120, y: 190,
          info: "The VPN is split in two: the top bits index the page directory, the next bits index a page of the page table." },
        { id: "pdbr", label: "PDBR", sub: "page-directory base", kind: "kernel", x: 380, y: 70,
          info: "A register pointing at the page directory (CR3 on x86)." },
        { id: "pd", label: "Page directory", sub: "one PDE per table page", kind: "db", x: 380, y: 300,
          info: "Each page-directory entry (PDE) says whether a page of the page table exists, and where. If a whole page of PTEs would be invalid, the PDE is marked invalid and that page isn't allocated at all." },
        { id: "ptp", label: "Page of PTEs", sub: "only if valid", kind: "db", x: 640, y: 300,
          info: "A normal page-sized chunk of the page table, holding PTEs." },
        { id: "mem", label: "Data page", sub: "PFN | offset", kind: "memory", x: 780, y: 90,
          info: "Finally the actual data access." },
      ],
      edges: [
        ["pdbr", "pd"],
        ["va", "pd", { label: "PD index" }],
        ["pd", "ptp", { label: "PDE" }],
        ["ptp", "mem", { label: "PTE" }],
      ],
      steps: [
        { title: "Start at the directory", text: "The page-directory base register points at the top level.", add: ["va", "pdbr", "pd"], focus: ["pdbr"], flows: ["pdbr>pd"] },
        { title: "Index the directory", text: "The top VPN bits pick a PDE. If it's invalid, the access faults: no page of the table was ever allocated for that region.", focus: ["pd"], flows: ["va>pd"] },
        { title: "Index the page of PTEs", text: "The PDE gives the frame of a page of the page table. The next VPN bits pick the PTE.", add: ["ptp"], focus: ["ptp"], flows: ["pd>ptp"] },
        { title: "Access the data", text: "The PTE gives the PFN. On a TLB miss that was two extra memory accesses (four on x86-64).", add: ["mem"], focus: ["mem"], flows: ["ptp>mem"] },
      ],
    },
  },
  sections: [
    {
      id: "simple",
      title: "Simple fixes",
      kicker: "Bigger pages, hybrids",
      blocks: [
        { type: "p", text: "A 32-bit address space with 4 KB pages and 4-byte PTEs needs a 4 MB linear page table per process, almost all of it describing unused memory. How can we shrink it?" },
        { type: "p", text: "**Bigger pages.** With 16 KB pages the table drops to 1 MB. But big pages waste memory inside each page: **internal fragmentation**. Most systems use small pages (4 KB) by default, with huge pages as an option." },
        { type: "p", text: "**Paging plus segmentation.** Keep one page table per segment (code, heap, stack), each with a base register pointing at it and a bounds register saying how many pages it has. Unused space between segments needs no PTEs. But a large, sparsely used heap still wastes table space, and page tables become variable-sized, bringing back external fragmentation." },
      ],
    },
    {
      id: "multi",
      title: "Multi-level page tables",
      kicker: "The approach everyone uses",
      blocks: [
        { type: "p", text: "Chop the linear page table into page-sized pieces. If an entire page of PTEs would be invalid, don't allocate it. A new structure, the **page directory**, records which pages of the page table exist and where. Each **page-directory entry (PDE)** has a valid bit and a PFN." },
        { type: "list", items: [
          "**Compact:** space is proportional to the memory actually used, which suits sparse address spaces.",
          "**Easy to manage:** each piece of the table fits exactly in a page, so the OS just grabs a free frame when the table grows.",
          "**Cost on a TLB miss:** two memory loads instead of one (one for the PDE, one for the PTE). A time-space trade-off.",
          "**Complexity:** the lookup is more involved, whether the hardware or the OS does it.",
        ] },
        { type: "code", lang: "text", code: `16 KB address space, 64-byte pages → 14-bit VA, 8-bit VPN, 6-bit offset
256 PTEs × 4 bytes = 1 KB linear table = 16 pages of PTEs (16 PTEs per page)

VPN = [ 4-bit PD index | 4-bit PT index ]
PDEAddr = PDBR + PDIndex * sizeof(PDE)
PTEAddr = (PDE.PFN << SHIFT) + PTIndex * sizeof(PTE)

If only code (pages 0-1), heap (4-5) and stack (254-255) are used,
just 2 of the 16 pages of PTEs are allocated, plus the directory.` },
        { type: "p", text: "For bigger address spaces, the directory itself becomes too big to fit in a page, so you add more levels. **x86-64 uses four levels** (48-bit addresses, 9 bits per level, 12-bit offset), and newer CPUs support five." },
        { type: "widget", name: "PageTableSizeCalc" },
      ],
    },
    {
      id: "other",
      title: "Other approaches",
      kicker: "Inverted and swappable tables",
      blocks: [
        { type: "terms", items: [
          { term: "Inverted page table", def: "One table for the whole system with an entry per **physical frame**, saying which process and VPN use it. Tiny, but finding a translation means searching it, so a hash table is used. Seen on PowerPC." },
          { term: "Swapping page tables", def: "Some systems (like VAX/VMS) place page tables in kernel virtual memory so parts of them can be swapped to disk under memory pressure." },
        ] },
        { type: "insight", tone: "interview", text: "Explain multi-level page tables as a tree whose unused branches are never allocated. Then name the trade-off: less memory, but a TLB miss costs one memory access per level. That's why TLB hit rates, huge pages, and page-walk caches matter on x86-64." },
      ],
    },
  ],
  takeaways: [
    "Bigger pages shrink page tables but waste memory inside pages.",
    "Hybrid paging plus segmentation removes table space for gaps but brings back external fragmentation.",
    "Multi-level page tables allocate pieces of the table only for regions actually used.",
    "Each level adds a memory access on a TLB miss: a time-space trade-off.",
    "x86-64 uses four levels; inverted page tables map frames instead of pages.",
  ],
  quiz: [
    { q: "What's the downside of using bigger pages to shrink page tables?", options: ["Slower TLB", "Internal fragmentation inside pages", "External fragmentation", "More page faults"], answer: 1, why: "Small allocations waste most of a big page." },
    { q: "In a multi-level page table, what does an invalid page-directory entry mean?", options: ["The data page is on disk", "That whole page of the page table isn't allocated because none of its PTEs are valid", "The process must be killed", "The TLB must be flushed"], answer: 1, why: "That's how multi-level tables save space." },
    { q: "How many memory accesses does a two-level page-table walk need on a TLB miss, before the data access?", options: ["0", "1", "2", "4"], answer: 2, why: "One for the PDE and one for the PTE." },
    { q: "How many levels does x86-64 typically use?", options: ["1", "2", "3", "4"], answer: 3, why: "48-bit addresses split into four 9-bit indexes plus a 12-bit offset." },
    { q: "Why is it convenient that each piece of a multi-level page table is exactly one page?", options: ["It's faster to search", "The OS can grow the table by grabbing any free frame", "It's required by the TLB", "It avoids page faults"], answer: 1, why: "Page-sized pieces avoid the allocation headaches of variable-sized tables." },
    { q: "What does an inverted page table index by?", options: ["Virtual page number", "Physical frame", "Process ID", "Segment"], answer: 1, why: "One entry per physical frame, recording which process and VPN use it." },
    { q: "Why does the hybrid of paging and segmentation still waste space?", options: ["It can't handle stacks", "A large, sparsely used heap still needs PTEs for its whole range", "It needs a page directory", "It disables the TLB"], answer: 1, why: "The table covers the entire segment, used or not." },
  ],
};
