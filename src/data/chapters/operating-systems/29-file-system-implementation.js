export default {
  id: "file-system-implementation",
  number: 29,
  title: "File system implementation",
  short: "Inodes, bitmaps & paths",
  summary:
    "Build a simple file system from scratch: how the disk is laid out into a superblock, bitmaps, an inode table and data blocks; how an inode finds a file's blocks with a multi-level index; how directories are stored; and exactly which disk reads and writes happen when you open, read and create a file. Then see how caching hides most of that cost.",
  minutes: 11,
  objectives: [
    "Describe the on-disk layout: superblock, inode and data bitmaps, inode table, data region",
    "Locate an inode from its number and explain direct, indirect and double-indirect pointers (and extents)",
    "Trace the disk I/Os for opening and reading /foo/bar, and for creating and writing a file",
    "Explain the page cache, write buffering and their durability trade-off",
  ],
  walkthrough: {
    title: "Opening /foo/bar",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "root", label: "Root inode", sub: "inode 2 (well known)", kind: "file", x: 120, y: 90,
          info: "The root directory's inode number is fixed (often 2), so traversal can start without a lookup." },
        { id: "rootdata", label: "Root data", sub: "foo → inode 44", kind: "db", x: 400, y: 90,
          info: "Read the root directory's data blocks and search for the entry 'foo'." },
        { id: "foo", label: "foo inode + data", sub: "bar → inode 91", kind: "db", x: 680, y: 90,
          info: "Read foo's inode to find its data blocks, then search them for 'bar'." },
        { id: "bar", label: "bar inode", sub: "permissions, block pointers", kind: "file", x: 680, y: 290,
          info: "Read bar's inode into memory, check permissions, allocate a file descriptor. open() is done." },
        { id: "data", label: "bar data", sub: "read() → block", kind: "disk", x: 400, y: 290,
          info: "Each read() consults the inode to find the block, reads it, and updates the access time in the inode (a write!)." },
      ],
      edges: [
        ["root", "rootdata"],
        ["rootdata", "foo"],
        ["foo", "bar"],
        ["bar", "data", { label: "read()" }],
      ],
      steps: [
        { title: "Start at the root", text: "Read inode 2 to find where the root directory's data lives.", add: ["root"], focus: ["root"] },
        { title: "Look up foo", text: "Read the root's data blocks and find foo's inode number.", add: ["rootdata"], focus: ["rootdata"], flows: ["root>rootdata"] },
        { title: "Look up bar", text: "Read foo's inode, then its data, and find bar's inode number.", add: ["foo"], focus: ["foo"], flows: ["rootdata>foo"] },
        { title: "Open bar", text: "Read bar's inode into memory. Opening took several reads, proportional to the path's length.", add: ["bar"], focus: ["bar"], flows: ["foo>bar"] },
        { title: "Read the data", text: "Each read() reads a data block and updates the inode's access time.", add: ["data"], focus: ["data"], flows: ["bar>data"] },
      ],
    },
  },
  sections: [
    {
      id: "layout",
      title: "Overall organisation",
      kicker: "Very simple file system (vsfs)",
      blocks: [
        { type: "p", text: "A file system has two sides: **data structures** on disk, and **access methods** that map calls like open() and read() onto them. Take a tiny disk of 64 blocks of 4 KB each:" },
        { type: "code", lang: "text", code: `Block:  0    1    2    3-7            8-63
        S    i    d    Inode table    Data region
        │    │    │    (5 blocks ×     (56 blocks of user data)
        │    │    │     16 inodes of 256 bytes = 80 inodes)
        │    │    └── data bitmap: which data blocks are free
        │    └─────── inode bitmap: which inodes are free
        └──────────── superblock: sizes, counts, where the inode table starts,
                      a magic number identifying the file system type` },
        { type: "p", text: "When the file system is mounted, the OS reads the superblock first. Bitmaps are a simple way to track free space: one bit per inode or block, 0 for free." },
      ],
    },
    {
      id: "inode",
      title: "The inode",
      kicker: "Index node",
      blocks: [
        { type: "p", text: "Given an inode number, its location is computed directly: `block = (inumber × sizeof(inode)) / blockSize + inodeStartBlock`. Disks are addressed in 512-byte sectors, so the file system then converts to a sector address. The inode holds the file's **type**, size, owner, permissions, timestamps, link count, and pointers to its data blocks." },
        { type: "p", text: "The **multi-level index** stores 12 **direct pointers** (block addresses), then an **indirect pointer** to a block full of more pointers (1,024 of them with 4 KB blocks and 4-byte addresses), then a **double-indirect** pointer, and sometimes a **triple-indirect** one. That gives an imbalanced tree that suits real files: most are small, a few are huge." },
        { type: "code", lang: "text", code: `12 direct           12 × 4 KB          =  48 KB
+ 1 indirect        1,024 × 4 KB       ≈   4 MB
+ 1 double indirect 1,024² × 4 KB      ≈   4 GB
+ 1 triple indirect 1,024³ × 4 KB      ≈   4 TB` },
        { type: "p", text: "**Extents** are the alternative: a pointer plus a length in blocks. A few extents describe a large contiguous file very compactly. ext4 and XFS use extents; ext2/3 used the multi-level index. Studies of real file systems show most files are small (around 2 KB), but most bytes are in large files." },
      ],
    },
    {
      id: "dirs",
      title: "Directories and free space",
      kicker: "Just more files",
      blocks: [
        { type: "p", text: "A directory is a file whose inode type says \"directory\" and whose data blocks hold entries of (inode number, record length, name length, name). `.` and `..` come first. Deleting a file can leave a gap, which the record length lets the file system reuse. XFS uses B-trees for large directories so lookups don't scan every entry." },
        { type: "p", text: "When a file is created, the file system finds a free inode in the inode bitmap and marks it used; when data is written, it finds free blocks in the data bitmap. ext2/3 try to allocate a run of contiguous free blocks (**pre-allocation**) to keep files sequential on disk." },
      ],
    },
    {
      id: "access",
      title: "Access paths",
      kicker: "Counting I/Os",
      blocks: [
        { type: "table", head: ["Operation", "Disk I/Os (no caching)"], rows: [
          ["open(\"/foo/bar\")", "Read root inode, root data, foo inode, foo data, bar inode: one inode + one data read per path component"],
          ["read() of one block", "Read bar's inode, read the data block, write the inode (access time)"],
          ["create(\"/foo/bar\")", "Path traversal, then read/write the inode bitmap, write the new inode, write foo's data (new entry), read/write foo's inode: about 10 I/Os"],
          ["write() of a new block", "Read and write the data bitmap, write the data block, read and write the inode: 5 I/Os"],
        ] },
        { type: "insight", tone: "warn", text: "Every write to a file causes several metadata updates. That's both a performance problem (many small random I/Os) and, as the crash consistency chapter shows, a correctness problem: a crash between those updates leaves the file system inconsistent." },
      ],
    },
    {
      id: "cache",
      title: "Caching and buffering",
      kicker: "Hiding the cost",
      blocks: [
        { type: "p", text: "Without caching, every open would do many reads. Systems cache popular blocks in memory. Early systems used a fixed-size cache (about 10% of memory); modern ones use a **unified page cache** that shares memory dynamically between virtual memory pages and file data." },
        { type: "p", text: "Caching makes most reads free. Writes still have to reach disk eventually, but **write buffering** delays them (typically 5–30 seconds) so the file system can **batch** updates (several bitmap changes become one write), **schedule** them efficiently, and sometimes **avoid** them entirely (a file created and deleted quickly)." },
        { type: "insight", tone: "interview", text: "The durability trade-off: buffering is fast but a crash loses recent writes. Applications that can't lose data (databases) call fsync(), use direct I/O to bypass the cache, or write to a log first. This maps directly onto system design discussions of write-back caches and acknowledged writes." },
      ],
    },
  ],
  takeaways: [
    "A simple file system has a superblock, inode and data bitmaps, an inode table and a data region.",
    "Inodes are found by arithmetic from their number and point to data via direct, indirect and double-indirect pointers, or extents.",
    "Directories are files listing (name, inode number) entries.",
    "Opening a file reads one inode and one data block per path component; writes update bitmaps and inodes too.",
    "The page cache serves reads; write buffering batches writes at the cost of durability.",
  ],
  quiz: [
    { q: "What does the superblock contain?", options: ["User data", "Information about the file system: sizes, counts, where the inode table starts", "The root directory", "A list of open files"], answer: 1, why: "It's read first when mounting." },
    { q: "With 4 KB blocks and 4-byte block addresses, how many pointers does one indirect block hold?", options: ["12", "256", "1,024", "4,096"], answer: 2, why: "4,096 / 4 = 1,024." },
    { q: "Why does the multi-level index use an imbalanced tree?", options: ["It's simpler to code", "Most files are small, so a few direct pointers cover them cheaply while indirection handles big files", "Disks require it", "To save inodes"], answer: 1, why: "It matches the observed distribution of file sizes." },
    { q: "What's an extent?", options: ["A block of pointers", "A starting block address plus a length", "A directory entry", "A free-space bitmap"], answer: 1, why: "Extents describe contiguous runs compactly." },
    { q: "Without caching, how many reads does open(\"/a/b/c\") need roughly?", options: ["1", "3", "About 8 (an inode and a data block per directory, plus c's inode)", "100"], answer: 2, why: "Each component needs its inode and directory data read." },
    { q: "Why does read() cause a write?", options: ["It doesn't", "It updates the inode's last-access time", "It writes to the bitmap", "It logs the read"], answer: 1, why: "Many systems mount with relatime/noatime to reduce this." },
    { q: "What's the trade-off of write buffering?", options: ["More reads", "Better performance, but recent writes can be lost in a crash", "Less memory", "Slower reads"], answer: 1, why: "Data sits in memory until flushed." },
  ],
};
