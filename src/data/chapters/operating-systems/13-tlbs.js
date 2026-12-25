export default {
  id: "tlbs",
  number: 13,
  title: "Translation lookaside buffers",
  short: "Caching translations",
  summary:
    "Paging needs an extra memory access for every reference, which is far too slow. The TLB is a small hardware cache of recent translations that makes paging fast. Learn how hits and misses work, why locality makes TLBs effective, who handles misses, and what happens to the TLB on a context switch.",
  minutes: 14,
  objectives: [
    "Explain the TLB's role and walk through the hit and miss paths",
    "Use spatial and temporal locality to predict TLB hit rates",
    "Compare hardware-managed and software-managed TLB misses",
    "Handle context switches with flushing or ASIDs, and describe TLB replacement and coverage",
  ],
  walkthrough: {
    title: "TLB hit vs TLB miss",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "cpu", label: "CPU", sub: "virtual address", kind: "cpu", x: 120, y: 190,
          info: "Every instruction fetch, load and store needs a translation." },
        { id: "tlb", label: "TLB", sub: "64 entries · ~1 cycle", kind: "cache", x: 420, y: 90,
          info: "A small, fully associative cache inside the MMU mapping VPN → PFN plus protection bits. Checked in parallel with every access." },
        { id: "pt", label: "Page table", sub: "in memory · ~100 cycles", kind: "db", x: 420, y: 300,
          info: "On a miss, the hardware (x86) or the OS (MIPS, SPARC) walks the page table to find the PTE." },
        { id: "mem", label: "Physical memory", sub: "the real access", kind: "memory", x: 760, y: 190, w: 170,
          info: "With the PFN in hand, the access goes to physical memory (or the data caches)." },
      ],
      edges: [
        ["cpu", "tlb", { label: "VPN" }],
        ["tlb", "mem", { label: "hit: PFN" }],
        ["tlb", "pt", { label: "miss", dashed: true }],
        ["pt", "tlb", { label: "insert", dashed: true }],
      ],
      steps: [
        { title: "Check the TLB first", text: "The hardware extracts the VPN and looks it up in the TLB.", add: ["cpu", "tlb"], focus: ["tlb"], flows: ["cpu>tlb"] },
        { title: "Hit: translate immediately", text: "The TLB holds the PFN. The physical address is formed with no page-table access, so paging costs almost nothing.", add: ["mem"], focus: ["mem"], flows: ["tlb>mem"] },
        { title: "Miss: walk the page table", text: "The translation isn't cached. The hardware or OS reads the PTE from memory: one or more slow memory accesses.", add: ["pt"], focus: ["pt"], flows: ["tlb>pt"] },
        { title: "Insert and retry", text: "The translation is installed in the TLB and the instruction is retried. Now it hits, as will the next accesses to the same page.", focus: ["tlb"], flows: ["pt>tlb", "tlb>mem"] },
      ],
    },
  },
  sections: [
    {
      id: "basic",
      title: "The basic algorithm",
      kicker: "A cache for translations",
      blocks: [
        { type: "p", text: "A **translation lookaside buffer (TLB)** is part of the MMU: a small hardware cache of popular virtual-to-physical translations. A better name would be an *address-translation cache*. On every memory reference, the hardware checks the TLB first." },
        { type: "code", lang: "c", code: `VPN = (VirtualAddress & VPN_MASK) >> SHIFT;
(Success, TlbEntry) = TLB_Lookup(VPN);
if (Success == True) {                         // TLB hit
    if (CanAccess(TlbEntry.ProtectBits)) {
        Offset   = VirtualAddress & OFFSET_MASK;
        PhysAddr = (TlbEntry.PFN << SHIFT) | Offset;
        Register = AccessMemory(PhysAddr);
    } else RaiseException(PROTECTION_FAULT);
} else {                                       // TLB miss
    PTEAddr = PTBR + (VPN * sizeof(PTE));
    PTE = AccessMemory(PTEAddr);
    if (PTE.Valid == False) RaiseException(SEGMENTATION_FAULT);
    else { TLB_Insert(VPN, PTE.PFN, PTE.ProtectBits); RetryInstruction(); }
}` },
      ],
    },
    {
      id: "locality",
      title: "Why it works: locality",
      kicker: "Hit rates",
      blocks: [
        { type: "p", text: "Loop over an array of 10 four-byte integers starting at virtual address 100, with 16-byte pages. The array spans 3 pages. The first access to each page misses; the rest of the elements on that page hit. That's 3 misses and 7 hits: a **70% hit rate**, thanks to **spatial locality**. Run the loop again soon after, and every access hits: **temporal locality**." },
        { type: "widget", name: "PagingTlbSim" },
        { type: "p", text: "With realistic 4 KB pages, a dense array loop misses only once per 1,024 integers. Like any cache, the TLB works because programs tend to reuse data and touch nearby data. Caches must be small to be fast, so TLBs typically hold 32 to a few thousand entries, often in two levels." },
        { type: "insight", tone: "warn", text: "**TLB coverage**: if a program's working set touches more pages than the TLB can map, it misses constantly. Databases and JVMs with huge heaps use **huge pages** (2 MB or 1 GB) so each TLB entry covers far more memory." },
      ],
    },
    {
      id: "misses",
      title: "Who handles a miss?",
      kicker: "Hardware vs software",
      blocks: [
        { type: "compare", columns: [
          { title: "Hardware-managed", subtitle: "x86 (CISC)", tone: "blue", points: [
            "+ The hardware knows the page-table format and walks it itself",
            "+ Fast: no trap into the OS",
            "- The OS must use the page-table layout the hardware dictates",
          ] },
          { title: "Software-managed", subtitle: "MIPS, SPARC (RISC)", tone: "violet", points: [
            "+ The OS can use any page-table structure it likes",
            "+ Simpler hardware",
            "- A miss traps into the OS, which looks up the PTE and uses privileged instructions to update the TLB",
            "- The handler itself must avoid TLB misses (kept in unmapped memory or wired entries)",
          ] },
        ] },
        { type: "p", text: "Note the return-from-trap after a TLB-miss exception differs from a system call: it **retries** the instruction that caused the miss, rather than continuing after it." },
      ],
    },
    {
      id: "contents",
      title: "TLB contents and context switches",
      kicker: "Whose translation is this?",
      blocks: [
        { type: "p", text: "A TLB entry holds a **VPN, PFN** and **other bits**: a valid bit (is this entry usable?), protection bits, a dirty bit, and often an address-space identifier. TLBs are usually **fully associative**: any translation can go in any slot, and the hardware searches all entries in parallel." },
        { type: "p", text: "Translations are per-process. VPN 10 for process A is not VPN 10 for process B. On a context switch, the OS can **flush** the TLB (set every entry invalid), but then each new time slice starts with misses. Most hardware instead tags entries with an **address-space identifier (ASID)** (x86 calls it a PCID), so entries from several processes can coexist and the OS just changes the current ASID on a switch." },
        { type: "terms", items: [
          { term: "Replacement", def: "When the TLB is full, evict an entry: LRU (exploits locality) or random (simple, no pathological cases)." },
          { term: "Shared pages", def: "Two processes can map different VPNs to the same PFN (shared code), giving two entries with the same PFN." },
          { term: "TLB shootdown", def: "When the OS changes a mapping used on other cores, it interrupts them so they invalidate their stale entries. Expensive on large machines." },
        ] },
        { type: "insight", tone: "interview", text: "Strong interview answer for \"why is a context switch expensive?\": registers are cheap; the real cost is a cold TLB (unless ASIDs are used) and cold caches afterwards. Also mention that a TLB miss on x86-64 can cost four memory accesses because of its four-level page table." },
      ],
    },
  ],
  takeaways: [
    "The TLB caches VPN → PFN translations so most accesses skip the page table.",
    "Spatial and temporal locality give high hit rates; huge pages extend TLB coverage.",
    "x86 walks the page table in hardware on a miss; MIPS-style TLBs trap to the OS.",
    "ASIDs let entries from several processes share the TLB without flushing on every switch.",
    "Full TLBs replace entries by LRU or random; mapping changes need TLB shootdowns on other cores.",
  ],
  quiz: [
    { q: "What does a TLB cache?", options: ["Recently used data", "Virtual-to-physical page translations", "Page tables of all processes", "Disk blocks"], answer: 1, why: "It's an address-translation cache inside the MMU." },
    { q: "A loop reads 10 consecutive 4-byte ints starting at address 100, with 16-byte pages and an empty TLB. How many TLB misses?", options: ["1", "3", "7", "10"], answer: 1, why: "The array spans pages 6, 7 and 8, each missing once." },
    { q: "After a software-managed TLB miss is handled, what does return-from-trap do?", options: ["Continues with the next instruction", "Retries the instruction that missed", "Kills the process", "Flushes the TLB"], answer: 1, why: "The access must be replayed, now with the translation installed." },
    { q: "What problem do ASIDs solve?", options: ["TLB coverage", "Needing to flush the TLB on every context switch", "Page faults", "False sharing"], answer: 1, why: "Entries are tagged per address space, so several processes' translations coexist." },
    { q: "Why do databases often use huge pages?", options: ["They're more secure", "Each TLB entry covers more memory, reducing TLB misses for large working sets", "They avoid swapping entirely", "They're required for SSDs"], answer: 1, why: "TLB coverage = entries × page size." },
    { q: "Which ISA style typically manages TLB misses in hardware?", options: ["MIPS", "SPARC", "x86", "All RISC"], answer: 2, why: "x86 has a hardware page-table walker with a fixed format." },
    { q: "What's a TLB shootdown?", options: ["Flushing the TLB at boot", "Interrupting other cores so they invalidate a translation that changed", "Evicting the LRU entry", "A TLB hardware failure"], answer: 1, why: "Stale translations on other cores must be removed when a mapping changes." },
  ],
};
