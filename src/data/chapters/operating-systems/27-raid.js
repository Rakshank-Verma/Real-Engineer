export default {
  id: "raid",
  number: 27,
  title: "Redundant arrays of inexpensive disks (RAID)",
  short: "Striping, mirroring, parity",
  summary:
    "RAID combines several disks into one that's bigger, faster or more reliable. Learn how to evaluate a RAID level on capacity, reliability and performance, then work through striping (RAID 0), mirroring (RAID 1) and parity (RAID 4 and 5), including the small-write problem.",
  minutes: 14,
  objectives: [
    "Explain RAID's interface, the fail-stop fault model, and the three evaluation axes",
    "Map logical blocks to disks for striping and choose a chunk size",
    "Compute capacity, reliability and performance for RAID 0, 1, 4 and 5",
    "Explain parity with XOR, additive vs subtractive parity, and the small-write problem",
  ],
  walkthrough: {
    title: "A small write on RAID 5",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "fs", label: "File system", sub: "write block 4", kind: "kernel", x: 120, y: 180,
          info: "Sees one big, reliable disk. The RAID controller (hardware or software) hides everything below." },
        { id: "ctrl", label: "RAID controller", sub: "maps logical → physical", kind: "worker", x: 400, y: 180,
          info: "Translates one logical write into several physical I/Os." },
        { id: "data", label: "Disk with block 4", sub: "read old, write new", kind: "disk", x: 720, y: 80,
          info: "Read the old data so its contribution to parity can be removed." },
        { id: "par", label: "Disk with parity", sub: "read old, write new", kind: "disk", x: 720, y: 280,
          info: "New parity = old parity XOR old data XOR new data (subtractive parity). Four I/Os in total for one logical write." },
      ],
      edges: [
        ["fs", "ctrl"],
        ["ctrl", "data", { label: "2 I/Os" }],
        ["ctrl", "par", { label: "2 I/Os" }],
      ],
      steps: [
        { title: "One logical write", text: "The file system writes block 4, unaware of the disks underneath.", add: ["fs", "ctrl"], focus: ["ctrl"], flows: ["fs>ctrl"] },
        { title: "Read old data and parity", text: "The controller reads the old block 4 and the stripe's old parity, in parallel.", add: ["data", "par"], focus: ["data", "par"], flows: [["ctrl>data", "ctrl>par"]] },
        { title: "Write new data and parity", text: "It computes P_new = (C_old XOR C_new) XOR P_old and writes both. On RAID 5, parity for different stripes lives on different disks, so many small writes proceed in parallel.", focus: ["par"], flows: [["ctrl>data", "ctrl>par"]] },
      ],
    },
  },
  sections: [
    {
      id: "intro",
      title: "Interface, faults and evaluation",
      kicker: "Many disks, one interface",
      blocks: [
        { type: "p", text: "A **RAID** (redundant array of inexpensive disks) looks to the file system like one disk: an array of blocks to read and write. Internally it's several disks plus a controller with a processor, memory (often non-volatile, to safely buffer writes) and logic that maps logical blocks to physical ones. It's **transparent**: no software changes are needed, which helped RAID spread quickly." },
        { type: "p", text: "We assume the **fail-stop** fault model: a disk is either working or has completely failed, and failure is detected immediately. (Silent corruption and latent sector errors come in the data-integrity chapter.)" },
        { type: "list", items: [
          "**Capacity:** with N disks of B blocks, how much is usable?",
          "**Reliability:** how many disk failures can it tolerate?",
          "**Performance:** for sequential and random reads and writes, compared with one disk (S = sequential bandwidth, R = random bandwidth per disk).",
        ] },
      ],
    },
    {
      id: "raid0-1",
      title: "RAID 0 and RAID 1",
      kicker: "Striping and mirroring",
      blocks: [
        { type: "p", text: "**RAID 0 (striping)** spreads blocks across disks round-robin: with 4 disks, block 0 is on disk 0, block 1 on disk 1, and so on. Blocks in the same row form a **stripe**. To find a block: `disk = A % N`, `offset = A / N`. The **chunk size** (how many blocks go on a disk before moving to the next) trades parallelism within a file (small chunks) against positioning time (large chunks)." },
        { type: "p", text: "RAID 0 gives full capacity and the best performance, but **no redundancy**: any disk failure loses data. It's an upper bound for comparison, not really RAID's \"R\"." },
        { type: "p", text: "**RAID 1 (mirroring)** keeps two copies of each block on separate disks (often combined with striping as RAID 10). It tolerates one failure for sure (up to N/2 if you're lucky about which disks fail). Reads can go to either copy; writes go to both, in parallel, so write latency is the slower of the two." },
        { type: "insight", tone: "warn", text: "**The consistent-update problem:** if power fails after writing one mirror copy but not the other, the copies disagree. RAID controllers solve it with a **write-ahead log** in battery-backed RAM, replaying unfinished writes on recovery." },
      ],
    },
    {
      id: "parity",
      title: "RAID 4 and RAID 5",
      kicker: "Parity",
      blocks: [
        { type: "p", text: "Parity uses less space than mirroring. For each stripe, a **parity block** stores the **XOR** of the data blocks: the number of 1s in each bit position across the stripe, including parity, is always even. If any one block is lost, XOR the remaining blocks to reconstruct it." },
        { type: "code", lang: "text", code: `C0 C1 C2 C3 | P
 0  0  1  1 | XOR(0,0,1,1) = 0
 0  1  0  0 | XOR(0,1,0,0) = 1
Lose C2 in row 1: XOR(0, 0, 1, P=0) = 1  ✓` },
        { type: "p", text: "**RAID 4** puts all parity on one dedicated disk. Full-stripe writes are efficient: compute parity for the whole stripe and write all disks in parallel. Small writes are the problem. **Additive parity** would read all the other data blocks in the stripe. **Subtractive parity** reads only the old data and old parity: `P_new = (C_old XOR C_new) XOR P_old`. Either way, every small write touches the single parity disk, so random writes **serialise** on it: the **small-write problem**." },
        { type: "p", text: "**RAID 5** rotates the parity block across disks, stripe by stripe. Small writes to different stripes now hit different parity disks and run in parallel. Each still costs four I/Os, so random write throughput is (N/4)·R. RAID 5 almost completely replaced RAID 4." },
        { type: "widget", name: "RaidSim" },
      ],
    },
    {
      id: "summary",
      title: "Comparing the levels",
      kicker: "Choosing a RAID",
      blocks: [
        { type: "table", head: ["", "RAID 0", "RAID 1", "RAID 4", "RAID 5"], rows: [
          ["Capacity", "N·B", "(N·B)/2", "(N−1)·B", "(N−1)·B"],
          ["Reliability", "0", "1 (for sure)", "1", "1"],
          ["Sequential read", "N·S", "(N/2)·S", "(N−1)·S", "(N−1)·S"],
          ["Sequential write", "N·S", "(N/2)·S", "(N−1)·S", "(N−1)·S"],
          ["Random read", "N·R", "N·R", "(N−1)·R", "N·R"],
          ["Random write", "N·R", "(N/2)·R", "R/2", "(N/4)·R"],
          ["Write latency", "T", "T", "2T", "2T"],
        ] },
        { type: "list", items: [
          "**Performance, no reliability needed:** RAID 0.",
          "**Random I/O performance with reliability:** RAID 1 (or RAID 10), at the cost of half the capacity.",
          "**Capacity and reliability:** RAID 5, with weaker small-write performance.",
          "**Large modern disks:** rebuilds take many hours, and a second failure or a read error during rebuild loses data, so **RAID 6** (two parity blocks, tolerates two failures) is common.",
        ] },
        { type: "insight", tone: "interview", text: "In system design, replication across machines (like a key-value store keeping three replicas) is RAID 1's idea at cluster scale, and **erasure coding** (used by S3, HDFS and Azure storage) generalises RAID 5/6 parity, saving space compared with full replicas at the cost of more expensive repairs." },
      ],
    },
  ],
  takeaways: [
    "RAID presents many disks as one, evaluated on capacity, reliability and performance.",
    "RAID 0 stripes for speed with no redundancy; RAID 1 mirrors at half the capacity.",
    "Parity stores the XOR of a stripe, so any one lost block can be rebuilt.",
    "RAID 4's dedicated parity disk bottlenecks small writes; RAID 5 rotates parity to spread them.",
    "Large disks make rebuilds long, motivating RAID 6 and erasure coding.",
  ],
  quiz: [
    { q: "With 4 disks and RAID 0 (chunk size 1 block), which disk holds logical block 14?", options: ["Disk 0", "Disk 1", "Disk 2", "Disk 3"], answer: 2, why: "14 mod 4 = 2." },
    { q: "How many disk failures does RAID 0 tolerate?", options: ["0", "1", "2", "N/2"], answer: 0, why: "There's no redundancy." },
    { q: "What does a RAID 4/5 parity block contain?", options: ["A copy of one block", "The XOR of the stripe's data blocks", "A checksum of the file", "Metadata"], answer: 1, why: "XOR lets any single missing block be reconstructed." },
    { q: "Using subtractive parity, how many I/Os does a small write on RAID 5 take?", options: ["1", "2", "4", "N"], answer: 2, why: "Read old data and old parity, write new data and new parity." },
    { q: "What is RAID 4's small-write problem?", options: ["Small writes corrupt data", "All small writes must update the single parity disk, so they serialise", "Small writes are lost", "Parity can't be computed"], answer: 1, why: "RAID 5 rotates parity to fix it." },
    { q: "With N disks, what's RAID 5's usable capacity?", options: ["N·B", "(N/2)·B", "(N−1)·B", "(N−2)·B"], answer: 2, why: "One disk's worth of space holds parity." },
    { q: "Why do RAID controllers use non-volatile memory for a write log?", options: ["Speed only", "To fix the consistent-update problem if power fails mid-update", "To store parity", "To cache reads"], answer: 1, why: "Unfinished writes are replayed so mirrors and parity stay consistent." },
  ],
};
