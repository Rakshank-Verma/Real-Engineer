export default {
  id: "data-integrity",
  number: 33,
  title: "Data integrity and protection",
  short: "Checksums & scrubbing",
  summary:
    "Disks don't just fail completely: they can lose individual sectors or silently return the wrong data. Learn the fail-partial model, latent sector errors and block corruption, how checksums detect corruption, how to catch misdirected and lost writes, and why scrubbing matters.",
  minutes: 11,
  objectives: [
    "Explain the fail-partial model: latent sector errors and silent block corruption",
    "Handle latent sector errors with redundancy",
    "Compare checksum functions (XOR, addition, Fletcher, CRC) and use them to detect corruption",
    "Detect misdirected and lost writes, and explain scrubbing and the overheads of checksums",
  ],
  walkthrough: {
    title: "Reading a block with a checksum",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "fs", label: "File system", sub: "read block D", kind: "kernel", x: 120, y: 180,
          info: "Wants to return correct data or report an error, never silently return garbage." },
        { id: "disk", label: "Disk", sub: "data + stored checksum", kind: "disk", x: 420, y: 80,
          info: "The checksum C(D) was computed and stored when D was written, alongside the data or in a separate checksum block." },
        { id: "check", label: "Compare", sub: "C(D) recomputed vs stored", kind: "lock", x: 420, y: 280,
          info: "Recompute the checksum over the data just read and compare with the stored one. A mismatch means corruption." },
        { id: "ok", label: "Return data", sub: "match", kind: "process", x: 740, y: 80,
          info: "The data is (very likely) intact." },
        { id: "repair", label: "Recover", sub: "mismatch: use a copy", kind: "storage", x: 740, y: 280,
          info: "If a redundant copy exists (mirror, RAID parity), read it and repair the bad block; otherwise return an error." },
      ],
      edges: [
        ["fs", "disk", { label: "read" }],
        ["disk", "check"],
        ["check", "ok", { label: "match" }],
        ["check", "repair", { label: "mismatch", dashed: true }],
      ],
      steps: [
        { title: "Read data and checksum", text: "Fetch the block and its stored checksum.", add: ["fs", "disk"], focus: ["disk"], flows: ["fs>disk"] },
        { title: "Recompute and compare", text: "Compute the checksum of the data actually read.", add: ["check"], focus: ["check"], flows: ["disk>check"] },
        { title: "Match: return it", text: "Most of the time they agree.", add: ["ok"], focus: ["ok"], flows: ["check>ok"] },
        { title: "Mismatch: recover", text: "Corruption detected. Use a redundant copy if one exists, or report an error rather than return bad data.", add: ["repair"], focus: ["repair"], flows: ["check>repair"] },
      ],
    },
  },
  sections: [
    {
      id: "modes",
      title: "Disk failure modes",
      kicker: "Beyond fail-stop",
      blocks: [
        { type: "p", text: "RAID assumed **fail-stop**: a disk either works or fails completely, detectably. Real disks also exhibit **fail-partial** behaviour: most of the disk works, but some blocks can't be read or hold the wrong data." },
        { type: "terms", items: [
          { term: "Latent sector error (LSE)", def: "A sector is damaged (a head touching the surface, cosmic rays flipping bits). The disk's in-drive error-correcting codes can't fix it, so reading it returns an error." },
          { term: "Block corruption", def: "The disk returns wrong data without any error: a buggy firmware write to the wrong place, or bits flipped on the bus. Silent, so it's especially dangerous." },
        ] },
        { type: "table", head: ["Over a 3-year study", "Cheap (SATA) drives", "Costly (SCSI/FC) drives"], rows: [
          ["Drives with at least one LSE", "9.40%", "1.40%"],
          ["Drives with at least one corruption", "0.50%", "0.05%"],
        ] },
        { type: "p", text: "LSEs and corruption cluster: a disk with one is likely to have more, often in nearby locations. Rare per disk, they're common across thousands of disks, so any serious storage system must handle them." },
      ],
    },
    {
      id: "lse",
      title: "Handling latent sector errors",
      kicker: "Easy to detect",
      blocks: [
        { type: "p", text: "LSEs are easy to **detect** because the disk reports them. With redundancy, recovery is straightforward: read the other mirror copy in RAID 1, or reconstruct from parity in RAID 4/5. The danger comes during a RAID rebuild after a full-disk failure: hitting an LSE on another disk then means that stripe can't be rebuilt. That's why some systems add extra redundancy, such as NetApp's RAID-DP with two parity disks." },
      ],
    },
    {
      id: "checksums",
      title: "Detecting corruption: checksums",
      kicker: "Silent errors need explicit checks",
      blocks: [
        { type: "p", text: "A **checksum** is a small summary (say, 4 or 8 bytes) computed from a block of data. Store it when writing; recompute and compare when reading. A mismatch means the data changed." },
        { type: "table", head: ["Function", "How", "Strength"], rows: [
          ["XOR", "XOR all chunks of the block together", "Cheap; misses two flips in the same bit position"],
          ["Addition", "Two's-complement sum, ignoring overflow", "Cheap; misses shifted data"],
          ["Fletcher", "Two running sums: s1 += byte; s2 += s1 (mod 255)", "Detects all single-bit and double-bit errors and many bursts"],
          ["CRC", "Treat the data as a large binary number and divide by a chosen polynomial; keep the remainder", "Strong and fast in hardware; widely used (ext4 metadata, network frames)"],
        ] },
        { type: "p", text: "No checksum is perfect: different data can share a checksum (a **collision**). The goal is to make collisions vanishingly unlikely for realistic corruption. Some disks use 520-byte sectors so an 8-byte checksum can sit with each 512-byte block; otherwise, file systems store checksums in separate blocks or in the pointers to the data (as ZFS does)." },
      ],
    },
    {
      id: "misdirected",
      title: "Misdirected and lost writes",
      kicker: "Correct data, wrong place",
      blocks: [
        { type: "list", items: [
          "**Misdirected write:** the disk writes correct data to the wrong location. A checksum of the data alone looks fine. Fix: store a **physical identifier** (disk number and block address) with each block, and check it on read.",
          "**Lost write:** the disk says the write completed but it never reached the medium, leaving the old (internally consistent) data. Fix: **read-after-write** verification (slow), or store checksums elsewhere, such as in the inode or parent pointer, so stale data no longer matches (ZFS's approach).",
        ] },
        { type: "p", text: "**Scrubbing:** blocks that are rarely read might rot unnoticed until you need them. Storage systems periodically read every block and verify checksums (often weekly or nightly) so problems are found while redundancy can still fix them." },
        { type: "p", text: "**Overheads:** space for checksums is small (8 bytes per 4 KB block is about 0.19%), but time can be significant: computing checksums on every read and write costs CPU, so systems combine computing them with copying, and schedule scrubbing at quiet times." },
        { type: "insight", tone: "interview", text: "End-to-end integrity is a design theme: networks have checksums, disks have ECC, but only a check at the endpoint that wrote the data catches every corruption on the way. Object stores like S3 checksum every object, HDFS checksums blocks and scrubs replicas, and ZFS checksums every block in the tree." },
      ],
    },
  ],
  takeaways: [
    "Disks fail partially: latent sector errors return errors, block corruption silently returns wrong data.",
    "LSEs are detected by the disk and repaired from redundancy; a rebuild that hits one can lose data.",
    "Checksums (Fletcher, CRC) detect silent corruption; stronger functions catch more patterns.",
    "Physical identifiers catch misdirected writes; checksums stored elsewhere catch lost writes.",
    "Scrubbing finds latent problems before they're needed; checksum space overhead is tiny, CPU cost isn't.",
  ],
  quiz: [
    { q: "What's the difference between an LSE and block corruption?", options: ["None", "An LSE causes a read error; corruption returns wrong data silently", "LSEs are silent", "Corruption only happens in memory"], answer: 1, why: "Silent corruption needs explicit detection with checksums." },
    { q: "How is a latent sector error usually recovered?", options: ["fsck", "Read the data from a redundant copy (mirror or parity)", "Reformat the disk", "Ignore it"], answer: 1, why: "The error is detected by the disk; redundancy supplies the right data." },
    { q: "What's a weakness of an XOR checksum?", options: ["It's slow", "Two bit flips in the same position across chunks cancel out", "It's too large", "It can't be stored"], answer: 1, why: "Stronger functions like Fletcher or CRC catch more errors." },
    { q: "Which technique detects a misdirected write?", options: ["A plain data checksum", "Storing the block's physical address with it and checking on read", "Write buffering", "RAID 0"], answer: 1, why: "The data is correct, but in the wrong place." },
    { q: "What is a lost write?", options: ["A write the disk reports complete but never actually performed", "A write to the wrong address", "A torn write", "A deleted file"], answer: 0, why: "Old data remains and looks valid unless checked against a checksum stored elsewhere." },
    { q: "Why do storage systems scrub disks?", options: ["To defragment", "To find corruption in rarely read blocks while redundancy can still repair it", "To erase data", "To speed up reads"], answer: 1, why: "Problems are caught before a second failure makes them unrecoverable." },
    { q: "Roughly how much space does an 8-byte checksum per 4 KB block use?", options: ["0.2%", "2%", "8%", "20%"], answer: 0, why: "8 / 4,096 ≈ 0.19%." },
  ],
};
