export default {
  id: "fast-file-system",
  number: 30,
  title: "Locality and the Fast File System",
  short: "Cylinder groups",
  summary:
    "The original UNIX file system was simple and terribly slow, using as little as 2% of disk bandwidth, because it treated the disk like random-access memory. Berkeley's Fast File System fixed that by being disk-aware. Learn cylinder groups, FFS's placement rules, the large-file exception, sub-blocks, and the ideas ext2/3/4 still use.",
  minutes: 10,
  objectives: [
    "Explain why the old UNIX file system performed poorly: scattered data and small blocks",
    "Describe cylinder (block) groups and what each contains",
    "Explain FFS's placement policy for directories, files and their inodes",
    "Explain the large-file exception, sub-blocks, parameterised placement and FFS's usability features",
  ],
  walkthrough: {
    title: "Keeping related things together",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "dir", label: "New directory", sub: "few dirs, many free inodes", kind: "file", x: 120, y: 180,
          info: "FFS places a new directory in a group with few allocated directories and many free inodes, to balance directories across groups." },
        { id: "g0", label: "Group 0", sub: "/a, its files' inodes + data", kind: "storage", x: 430, y: 80, w: 200,
          info: "Each group has a superblock copy, inode and data bitmaps, inodes and data blocks. Files in /a go here, near their directory and their own inodes." },
        { id: "g1", label: "Group 1", sub: "/b and its files", kind: "storage", x: 430, y: 280, w: 200,
          info: "Another directory and its files cluster in another group." },
        { id: "big", label: "Large file", sub: "split into chunks", kind: "disk", x: 760, y: 180,
          info: "A big file would fill a whole group, so after a number of blocks FFS spreads chunks across groups. Large chunks amortise the seek between them." },
      ],
      edges: [
        ["dir", "g0", { label: "place" }],
        ["dir", "g1", { dashed: true }],
        ["g0", "big", { label: "chunk 1" }],
        ["g1", "big", { label: "chunk 2" }],
      ],
      steps: [
        { title: "Spread directories", text: "Each new directory goes to a lightly used group.", add: ["dir", "g0", "g1"], focus: ["dir"], flows: ["dir>g0"] },
        { title: "Cluster files with their directory", text: "A file's inode and data go in the same group as its directory, so `ls -l` and compiling a project stay mostly within one group.", focus: ["g0"] },
        { title: "Large files are the exception", text: "Big files are split into large chunks across groups so they don't crowd out other files.", add: ["big"], focus: ["big"], flows: [["g0>big", "g1>big"]] },
      ],
    },
  },
  sections: [
    {
      id: "problem",
      title: "The problem: poor performance",
      kicker: "Treating the disk like memory",
      blocks: [
        { type: "p", text: "Ken Thompson's original UNIX file system had a superblock, an inode area and data blocks. It was simple and supported the file abstraction well, but performance got so bad it used only about **2% of disk bandwidth**." },
        { type: "list", items: [
          "**Data spread everywhere:** inodes were far from their data blocks, so reading a file meant a long seek.",
          "**Fragmentation:** the free list became scattered over time, so a logically contiguous file ended up all over the disk. (Disk defragmentation tools exist for this.)",
          "**Small blocks (512 bytes):** each transfer moved little data, so positioning overhead dominated.",
        ] },
      ],
    },
    {
      id: "groups",
      title: "Cylinder groups",
      kicker: "Disk awareness",
      blocks: [
        { type: "p", text: "Berkeley's **Fast File System (FFS)** kept the same interface (open, read, write, close) but changed the implementation to be **disk aware**. It divides the disk into **cylinder groups**: sets of nearby tracks (cylinders) where accesses within a group involve only short seeks. Modern drives hide their geometry, so ext2/3/4 group consecutive blocks into **block groups** instead, with the same effect." },
        { type: "p", text: "Each group is like a small file system: a **copy of the superblock** (for reliability), its own **inode bitmap** and **data bitmap**, an **inode table** and **data blocks**." },
      ],
    },
    {
      id: "policy",
      title: "Placement policies",
      kicker: "Keep related things together",
      blocks: [
        { type: "list", items: [
          "**Directories:** put a new directory in a group with a low number of allocated directories and a high number of free inodes, balancing directories across groups.",
          "**Files:** allocate a file's data blocks in the **same group as its inode**, and place all files in a directory in the **same group as the directory**.",
        ] },
        { type: "p", text: "These rules capture **namespace locality**: files in the same directory are often accessed together (think compiling the files of a project). Measurements of real traces confirm it: about 7% of accesses go to the same file as the previous one, and nearly 40% go to the same file or one in the same directory." },
      ],
    },
    {
      id: "large",
      title: "The large-file exception",
      kicker: "And other refinements",
      blocks: [
        { type: "p", text: "A large file could fill its whole group, forcing other files in that directory elsewhere. So after a number of blocks (the 12 direct blocks, then each indirect block's worth), FFS moves to another group. The question is how big each chunk must be so that the seek between chunks doesn't hurt much. That's **amortisation**:" },
        { type: "code", lang: "text", code: `Goal: spend 50% of the time transferring (the rest positioning)
Positioning ≈ 10 ms, transfer rate 40 MB/s
Chunk must take 10 ms to transfer → 40 MB/s × 0.01 s = 409.6 KB
For 90% efficiency → about 3.69 MB; for 99% → about 40.6 MB` },
        { type: "list", items: [
          "**Bigger blocks (4 KB) with sub-blocks:** 4 KB blocks transfer efficiently, but waste space for small files. FFS used 512-byte **sub-blocks** for small files and copied them into a full block once they grew (the C library's buffering usually avoids those copies).",
          "**Parameterised placement:** early disks couldn't read consecutive sectors fast enough, so FFS skipped blocks between logically consecutive ones to avoid a full rotation. Modern disks read whole tracks into their buffer, making this unnecessary.",
          "**Usability:** FFS added long file names, symbolic links, and an atomic rename() operation.",
        ] },
        { type: "insight", tone: "interview", text: "The lesson that carries over to system design: **co-locate data that's accessed together**, and make transfers large enough to amortise the fixed cost of each access. It's the same reasoning behind batching network requests and partitioning databases by access pattern." },
      ],
    },
  ],
  takeaways: [
    "The old UNIX file system scattered data and used small blocks, reaching only about 2% of disk bandwidth.",
    "FFS divides the disk into cylinder (block) groups, each a mini file system with its own bitmaps and inodes.",
    "Directories are spread across groups; files go with their directory and their data with their inode.",
    "Large files are split into big chunks across groups, sized to amortise seeks.",
    "Sub-blocks reduce waste for small files; ext2/3/4 still use block groups.",
  ],
  quiz: [
    { q: "Roughly what fraction of disk bandwidth did the old UNIX file system achieve?", options: ["2%", "25%", "50%", "90%"], answer: 0, why: "Scattered data and tiny blocks meant constant seeking." },
    { q: "What does each cylinder group contain?", options: ["Only data", "A superblock copy, inode and data bitmaps, inodes and data blocks", "Only inodes", "A journal"], answer: 1, why: "Each group is like a small file system." },
    { q: "Where does FFS place a new directory?", options: ["In group 0", "In a group with few allocated directories and many free inodes", "Next to its parent", "Randomly"], answer: 1, why: "It balances directories across groups." },
    { q: "Where does FFS put a file's data blocks?", options: ["In any free group", "In the same group as its inode (and its directory)", "At the end of the disk", "In the first group"], answer: 1, why: "Short seeks between related structures." },
    { q: "Why does FFS split large files across groups?", options: ["For reliability", "So one big file doesn't fill a group and push related small files elsewhere", "To speed up writes", "Disks require it"], answer: 1, why: "Large chunks keep the cost of seeking between them small." },
    { q: "What problem do sub-blocks address?", options: ["Seek time", "Wasted space when small files use large blocks", "Crash consistency", "Long file names"], answer: 1, why: "Small files used 512-byte sub-blocks until they grew." },
    { q: "Which modern file systems use the same grouping idea?", options: ["FAT", "ext2, ext3 and ext4 (block groups)", "NFS", "None"], answer: 1, why: "They group consecutive blocks since geometry is hidden." },
  ],
};
