export default {
  id: "files-and-directories",
  number: 28,
  title: "Files and directories",
  short: "The file system API",
  summary:
    "The file system turns a disk into named files organised in directories. Learn the UNIX file API from the program's side: inode numbers, file descriptors and the open file table, reading and writing at offsets, fsync, atomic rename, hard and symbolic links, permissions, and mounting.",
  minutes: 11,
  objectives: [
    "Explain files and directories as low-level names (inode numbers) mapped to human-readable names",
    "Use open, read, write, lseek, fsync and close, and explain file descriptors and the open file table",
    "Explain how rename gives atomic file updates, and the difference between hard and symbolic links",
    "Describe permission bits, mkfs and mount",
  ],
  walkthrough: {
    title: "From a file descriptor to the data",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "proc", label: "Process", sub: "fd 3", kind: "process", x: 120, y: 180,
          info: "A file descriptor is a small integer, private per process, indexing its table of open files. 0, 1 and 2 are stdin, stdout and stderr." },
        { id: "oft", label: "Open file table", sub: "offset · mode · refcount", kind: "db", x: 400, y: 80,
          info: "System-wide. Each entry tracks the current offset, whether it's readable or writable, and how many descriptors refer to it. fork() and dup() share entries, and so share the offset." },
        { id: "inode", label: "Inode", sub: "metadata + block pointers", kind: "file", x: 400, y: 280,
          info: "The file's low-level name is its inode number. The inode holds size, owner, permissions, timestamps, link count and where the data blocks are." },
        { id: "data", label: "Data blocks", sub: "on disk", kind: "disk", x: 720, y: 180,
          info: "The bytes of the file. Writes may sit in memory for a while unless you call fsync()." },
      ],
      edges: [
        ["proc", "oft", { label: "fd" }],
        ["oft", "inode"],
        ["inode", "data"],
      ],
      steps: [
        { title: "open() returns a descriptor", text: "The kernel walks the path to find the inode, creates an open file table entry with offset 0, and returns the lowest free fd.", add: ["proc", "oft"], focus: ["oft"], flows: ["proc>oft"] },
        { title: "The entry points to the inode", text: "Permissions are checked once, at open time.", add: ["inode"], focus: ["inode"], flows: ["oft>inode"] },
        { title: "read() and write() use the offset", text: "Each read or write starts at the current offset and advances it. lseek() moves it without any disk I/O.", add: ["data"], focus: ["data"], flows: ["inode>data"] },
      ],
    },
  },
  sections: [
    {
      id: "abstractions",
      title: "Files and directories",
      kicker: "Two abstractions",
      blocks: [
        { type: "p", text: "A **file** is a linear array of bytes. Its low-level name is an **inode number** (often just called the i-number); the file system doesn't care what's inside it. A **directory** is also a file, with its own inode number, whose contents are a list of (human-readable name, inode number) pairs. Nesting directories builds a **directory tree** starting at the root, `/`." },
        { type: "p", text: "A file's **absolute pathname** (like `/home/alex/notes.c`) names it uniquely. File names often have extensions like `.c` or `.jpg`, but those are just conventions, not enforced." },
      ],
    },
    {
      id: "api",
      title: "Creating, reading and writing",
      kicker: "The core calls",
      blocks: [
        { type: "code", lang: "c", code: `int fd = open("notes.txt", O_CREAT | O_WRONLY | O_TRUNC, S_IRUSR | S_IWUSR);
write(fd, buf, size);          // writes at the current offset, advances it
lseek(fd, 0, SEEK_SET);        // move the offset; no disk seek happens
read(fd, buf, size);           // returns bytes read, 0 at end of file
fsync(fd);                     // force dirty data and metadata to disk
close(fd);` },
        { type: "list", items: [
          "**File descriptors** are per-process integers, a kind of capability: holding one lets you read or write that file.",
          "Each open() creates its own **open file table** entry with its own offset, so two opens of the same file read independently.",
          "**fork()** and **dup()** share an entry, so parent and child (or both descriptors) share one offset and a reference count. Shells use dup2 for redirection.",
          "`pread()`/`pwrite()` read or write at a given offset without changing the shared one.",
          "Use `strace` to watch the system calls a program like `cat` makes.",
        ] },
        { type: "insight", tone: "warn", text: "**write() doesn't mean durable.** The OS buffers writes in memory for performance, often for 5–30 seconds. Databases call **fsync()** to force data to disk, and for a newly created file they must also fsync the **directory** so the file's name is durable too." },
      ],
    },
    {
      id: "rename-links",
      title: "Atomic rename and links",
      kicker: "Names vs files",
      blocks: [
        { type: "p", text: "**rename()** is **atomic** with respect to crashes: after a crash, the file has either its old name or its new one, never neither. That gives a standard pattern for updating a file safely:" },
        { type: "code", lang: "c", code: `int fd = open("foo.txt.tmp", O_WRONLY | O_CREAT | O_TRUNC, S_IRUSR | S_IWUSR);
write(fd, buffer, size);       // write the new version
fsync(fd);                     // make it durable
close(fd);
rename("foo.txt.tmp", "foo.txt");  // atomically swap it into place` },
        { type: "p", text: "**stat()** returns a file's metadata from its inode: size, inode number, permissions, owner, link count, access/modify/change times." },
        { type: "compare", columns: [
          { title: "Hard link", subtitle: "ln old new", tone: "blue", points: [
            "Another name (directory entry) for the same inode number",
            "The inode's link count goes up",
            "unlink() removes a name; the file is freed only when the link count is 0 and no process has it open",
            "Can't link directories (cycles) or across file systems",
          ] },
          { title: "Symbolic link", subtitle: "ln -s old new", tone: "violet", points: [
            "A separate file whose content is the target's pathname",
            "Can point to directories and across file systems",
            "Can dangle if the target is deleted",
          ] },
        ] },
        { type: "p", text: "Deleting a file is really `unlink()`: removing a name. That's why the call has that name." },
      ],
    },
    {
      id: "permissions",
      title: "Directories, permissions and mounting",
      kicker: "Putting it together",
      blocks: [
        { type: "list", items: [
          "**Directories:** `mkdir()`, `opendir()`/`readdir()`/`closedir()`, and `rmdir()` (only if empty). Programs never write directory contents directly, to protect file system integrity. Every directory has `.` (itself) and `..` (its parent).",
          "**Permission bits:** `-rw-r--r--` means the owner can read and write, the group and others can read. For directories, the execute bit lets a user enter it (cd) and access entries. `chmod` changes them; some systems add **access control lists**.",
          "**TOCTTOU:** \"time of check to time of use\" bugs occur when a program checks something about a file (for example, that it isn't a symlink) and then uses it, while an attacker swaps it in between. Use calls that operate on file descriptors, or flags like `O_NOFOLLOW`.",
          "**mkfs** writes an empty file system (with a root directory) onto a device; **mount** attaches it at a point in the existing tree, so many file systems appear as one tree.",
        ] },
        { type: "insight", tone: "interview", text: "Questions like \"what happens when you delete a file that a process still has open?\" test this chapter. The name disappears, the link count drops to 0, but the inode and data stay until the last descriptor is closed. That's why deleting a huge log file sometimes doesn't free disk space until the process restarts." },
      ],
    },
  ],
  takeaways: [
    "A file's low-level name is an inode number; directories map names to inode numbers.",
    "File descriptors index per-process tables pointing into a system-wide open file table with offsets.",
    "write() buffers in memory; fsync() makes data durable (and fsync the directory for new files).",
    "rename() is atomic, enabling safe write-temp-then-rename updates.",
    "Hard links add names for one inode; symbolic links store a path; unlink() removes names.",
  ],
  quiz: [
    { q: "What is a file's low-level name?", options: ["Its path", "Its inode number", "Its file descriptor", "Its first block address"], answer: 1, why: "Directories map human names to inode numbers." },
    { q: "After fork(), the parent and child read from the same descriptor. What do they share?", options: ["Nothing", "The open file table entry, including the current offset", "Only the inode", "Separate copies of the file"], answer: 1, why: "fork shares open file table entries, so reads by one advance the other's offset." },
    { q: "Why might data be lost after write() returns, if the machine crashes?", options: ["write() is unreliable", "The OS buffers writes in memory until later", "The disk lies", "Descriptors were closed"], answer: 1, why: "Call fsync() to force the data to disk." },
    { q: "Why is writing a temp file then calling rename() a safe way to update a file?", options: ["It's faster", "rename() is atomic, so the file is either old or new after a crash", "It avoids permissions checks", "It uses less space"], answer: 1, why: "There's never a moment where the file is half-written under its real name." },
    { q: "What does unlink() do to a file with link count 2?", options: ["Deletes the data", "Removes one name and lowers the link count to 1", "Nothing", "Creates a symlink"], answer: 1, why: "The inode is freed only when the count reaches 0 and no one has it open." },
    { q: "Which can point to a directory or another file system?", options: ["Hard link", "Symbolic link", "Both", "Neither"], answer: 1, why: "A symlink just stores a path." },
    { q: "What does mount do?", options: ["Formats a disk", "Attaches a file system at a directory in the existing tree", "Checks for errors", "Creates a RAID"], answer: 1, why: "It unifies many file systems into one namespace." },
  ],
};
