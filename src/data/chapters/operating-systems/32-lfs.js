export default {
  id: "log-structured-fs",
  number: 32,
  title: "Log-structured file systems",
  short: "Write everything sequentially",
  summary:
    "If memory caches most reads, disk traffic is mostly writes, and the fastest way to write is sequentially. LFS buffers every update and writes it to disk as one big segment, never overwriting in place. Learn the inode map, the checkpoint region, garbage collection with segment summaries, and crash recovery, and see how these ideas live on in SSDs and LSM trees.",
  minutes: 11,
  objectives: [
    "Explain the motivation for LFS: big memories, the sequential/random gap, and FFS's many small writes",
    "Describe writing in segments and how big a segment must be",
    "Explain how the inode map and checkpoint region let LFS find inodes that keep moving",
    "Explain garbage collection, liveness checks and crash recovery",
  ],
  walkthrough: {
    title: "One LFS segment write",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "buf", label: "Memory buffer", sub: "data, inodes, imap pieces", kind: "cache", x: 120, y: 180,
          info: "LFS gathers all updates, including metadata, in memory until it has a full segment (for example, a few MB)." },
        { id: "seg", label: "Segment on disk", sub: "D · I · imap · summary", kind: "disk", x: 450, y: 180, w: 200,
          info: "Written in one large sequential write to free space. Data blocks, the new inode pointing to them, and the updated piece of the inode map all go together." },
        { id: "cr", label: "Checkpoint region", sub: "fixed location", kind: "lock", x: 780, y: 80,
          info: "Points to the latest pieces of the inode map. Updated periodically (say, every 30 seconds), so it costs little." },
        { id: "gc", label: "Cleaner", sub: "compacts old segments", kind: "worker", x: 780, y: 280,
          info: "Old versions of blocks become garbage. The cleaner reads partly used segments and writes the live blocks into new ones." },
      ],
      edges: [
        ["buf", "seg", { label: "one big write" }],
        ["seg", "cr", { label: "periodic" }],
        ["gc", "seg", { label: "clean", dashed: true }],
      ],
      steps: [
        { title: "Buffer everything", text: "Writes to files, inodes and directories collect in memory.", add: ["buf"], focus: ["buf"] },
        { title: "Write a segment", text: "When the buffer fills, LFS writes it to the end of the log in one sequential write, never overwriting old copies.", add: ["seg"], focus: ["seg"], flows: ["buf>seg"] },
        { title: "Update the checkpoint", text: "Periodically, LFS updates the checkpoint region to point to the newest inode-map pieces.", add: ["cr"], focus: ["cr"], flows: ["seg>cr"] },
        { title: "Clean", text: "A background cleaner reclaims segments full of dead blocks.", add: ["gc"], focus: ["gc"], flows: ["gc>seg"] },
      ],
    },
  },
  sections: [
    {
      id: "why",
      title: "Motivation",
      kicker: "Why a new design",
      blocks: [
        { type: "list", items: [
          "**Memory was growing,** so more reads hit the cache and disk traffic became mostly writes.",
          "**The sequential/random gap was widening:** transfer bandwidth grew fast, while seek and rotation improved slowly.",
          "**Existing file systems did badly on common workloads:** creating one small file in FFS writes a new inode, the inode bitmap, the directory's data and inode, the data block and the data bitmap, all at different places.",
          "**They weren't RAID-aware:** small writes on RAID 4/5 cost four I/Os each.",
        ] },
        { type: "p", text: "Rosenblum and Ousterhout's **Log-structured File System (LFS)** answered: buffer all updates (including metadata) in memory, and when there's enough, write them to disk in **one long sequential write** to an unused part of the disk. Never overwrite existing data in place." },
      ],
    },
    {
      id: "segments",
      title: "Writing in segments",
      kicker: "How big is big enough?",
      blocks: [
        { type: "p", text: "Writing two blocks sequentially isn't enough: by the time the second write arrives, the disk has rotated away. LFS buffers a large **segment** (a few MB) before writing. To reach a fraction F of peak bandwidth R_peak with positioning time T_position:" },
        { type: "code", lang: "text", code: `D = F / (1 − F) × R_peak × T_position

T_position = 10 ms, R_peak = 100 MB/s
F = 90%  → D = 9  × 100 MB/s × 0.01 s = 9 MB
F = 95%  → D = 19 MB
F = 99%  → D = 99 MB` },
      ],
    },
    {
      id: "imap",
      title: "Finding inodes",
      kicker: "The inode map",
      blocks: [
        { type: "p", text: "In FFS, an inode's location is fixed and computable. In LFS, every time an inode is updated it's written to a new place at the end of the log, so its location keeps changing. LFS adds a level of indirection: the **inode map (imap)**, which maps an inode number to the disk address of its latest version." },
        { type: "p", text: "The imap itself must be persistent and is also written to the log: the piece of the imap that changed goes in the same segment as the data and inode. To find the imap, LFS keeps a **checkpoint region (CR)** at a fixed place on disk, pointing to the latest imap pieces. It's updated only every 30 seconds or so. In practice the whole imap is cached in memory, so reading a file costs about the same as in FFS." },
        { type: "p", text: "Directories work as usual: a directory's data holds (name, inode number) pairs. Because names map to **inode numbers** rather than addresses, moving an inode only requires updating the imap, not the directory. That avoids the **recursive update problem** that hits any system that never updates in place." },
      ],
    },
    {
      id: "gc",
      title: "Garbage collection and recovery",
      kicker: "Cleaning up the log",
      blocks: [
        { type: "p", text: "Writing new versions leaves old versions behind as garbage. LFS cleans **segment by segment**: read M old segments, find the live blocks, and write them compactly into N new segments (N < M), freeing the rest for large sequential writes." },
        { type: "list", items: [
          "**Liveness:** each segment has a **segment summary block** recording, for each data block, its inode number and offset. Look up the inode via the imap; if it still points to this address, the block is live.",
          "**Version numbers** in the imap let LFS skip whole files that were deleted or truncated.",
          "**Which segments to clean:** separate **hot** segments (frequently overwritten; wait, since more blocks will die) from **cold** ones (clean sooner).",
          "**Crash recovery:** LFS keeps **two checkpoint regions** at either end of the disk and alternates between them, writing a timestamp before and after each update so a torn CR update is detected. On reboot it uses the most recent consistent CR, then **rolls forward** through later segments in the log to recover as much as possible.",
        ] },
        { type: "insight", tone: "interview", text: "LFS's ideas are everywhere now. **SSDs** can't overwrite flash in place, so their flash translation layer is log-structured with garbage collection. **Copy-on-write file systems** (WAFL, ZFS, btrfs) never update in place and use snapshots. **LSM trees** (LevelDB, RocksDB, Cassandra) buffer writes in memory and flush sorted runs sequentially, then compact them, which is LFS's cleaning under another name." },
      ],
    },
  ],
  takeaways: [
    "LFS buffers all updates and writes them to disk as large sequential segments, never in place.",
    "Segment size must be large enough to amortise positioning: several MB.",
    "The inode map records where each inode currently lives; the checkpoint region points to the imap.",
    "Garbage collection uses segment summaries to find live blocks and compact segments.",
    "Two alternating checkpoint regions plus roll-forward provide crash recovery; SSDs, COW file systems and LSM trees reuse these ideas.",
  ],
  quiz: [
    { q: "What assumption motivated LFS?", options: ["Disks were getting faster at seeking", "Large memories cache most reads, so disk traffic is mostly writes", "Files were getting smaller", "RAID was obsolete"], answer: 1, why: "Optimising writes became the key to performance." },
    { q: "Why must LFS buffer a whole segment rather than a few blocks?", options: ["To save memory", "Small writes lose a rotation or seek between them; large writes amortise positioning", "For crash safety", "To compress data"], answer: 1, why: "Only large sequential writes approach peak bandwidth." },
    { q: "What does the inode map do?", options: ["Stores file data", "Maps inode numbers to the current disk location of each inode", "Tracks free blocks", "Lists directories"], answer: 1, why: "Inodes move each time they're written." },
    { q: "Where is the checkpoint region?", options: ["At the end of the log", "At a fixed location on disk", "In memory only", "In every segment"], answer: 1, why: "It's the fixed starting point for finding the imap." },
    { q: "How does LFS decide if a block in an old segment is still live?", options: ["A reference count", "The segment summary gives its inode and offset; if that inode still points to this address, it's live", "A bitmap", "Timestamps"], answer: 1, why: "Version numbers speed up the check for deleted files." },
    { q: "Why does LFS keep two checkpoint regions?", options: ["For speed", "So a crash while updating one leaves the other consistent", "One per disk head", "For RAID"], answer: 1, why: "Timestamps detect a torn update and the newer valid one is used." },
    { q: "Which modern technology is essentially log-structured with garbage collection?", options: ["Hard disk scheduling", "SSD flash translation layers", "Page tables", "Network routers"], answer: 1, why: "Flash can't be overwritten in place." },
  ],
};
