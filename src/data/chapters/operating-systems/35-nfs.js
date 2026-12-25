export default {
  id: "nfs",
  number: 35,
  title: "Sun's Network File System (NFS)",
  short: "Stateless servers",
  summary:
    "NFS lets many clients share files stored on a server, and its design is a lesson in surviving crashes. Learn why NFSv2 made the server stateless, how file handles and idempotent operations make simple retries safe, and the cache-consistency problems client caching creates (and how flush-on-close and attribute caching tame them).",
  minutes: 11,
  objectives: [
    "Describe the client/server architecture of a distributed file system and its benefits",
    "Explain why NFSv2 uses a stateless protocol, and what a file handle contains",
    "Explain idempotent operations and why they make crash recovery simple",
    "Explain client caching and the update-visibility and stale-cache problems, plus server write rules",
  ],
  walkthrough: {
    title: "Reading a file over NFS",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "app", label: "Application", sub: "open, read", kind: "process", x: 120, y: 180,
          info: "Uses ordinary file system calls. The client-side file system makes NFS transparent." },
        { id: "client", label: "Client file system", sub: "caches data + attributes", kind: "cache", x: 420, y: 80,
          info: "Turns system calls into NFS protocol messages, and caches file blocks and attributes in memory." },
        { id: "server", label: "NFS server", sub: "stateless", kind: "server", x: 720, y: 180,
          info: "Keeps no record of which clients have which files open. Every request carries all the information needed to complete it." },
        { id: "disk", label: "Server disk", sub: "local file system", kind: "disk", x: 420, y: 290,
          info: "The server stores files in its own local file system, and must commit writes to stable storage before replying." },
      ],
      edges: [
        ["app", "client"],
        ["client", "server", { label: "LOOKUP / READ (fh, offset, count)" }],
        ["server", "disk"],
      ],
      steps: [
        { title: "Open becomes LOOKUPs", text: "The client sends a LOOKUP for each path component to get the file handle and attributes. It stores the handle in its own open-file table.", add: ["app", "client", "server"], focus: ["client"], flows: ["app>client", "client>server"] },
        { title: "Read sends everything", text: "Each READ includes the file handle, offset and count. The server needs no memory of earlier requests.", add: ["disk"], focus: ["server"], flows: ["client>server", "server>disk"] },
        { title: "A server crash is just a slow server", text: "If the server reboots, the client simply retries the request. Since the server kept no state, nothing needs to be rebuilt.", focus: ["server"] },
      ],
    },
  },
  sections: [
    {
      id: "basics",
      title: "Distributed file systems",
      kicker: "Clients and servers",
      blocks: [
        { type: "p", text: "A distributed file system has **clients**, which run applications, and a **server**, which stores the data on its disks. Clients access files through the **client-side file system**, which turns system calls into protocol messages. Benefits: easy **sharing** of data between clients, **centralised administration** (backup in one place), and **security** (the server sits in a locked machine room)." },
        { type: "p", text: "Sun's **NFS** succeeded partly as an **open protocol** that many vendors implemented. NFSv2's main goal was **simple and fast server crash recovery**." },
      ],
    },
    {
      id: "stateless",
      title: "A stateless protocol",
      kicker: "The key design choice",
      blocks: [
        { type: "p", text: "A **stateful** server would remember things like the file descriptor table: client A opened file X, and its current offset is 1,000. If the server crashes, that state is lost, and if a client crashes, the server holds stale state forever. NFSv2 is **stateless**: the server tracks nothing about clients, and each request contains everything needed to complete it." },
        { type: "p", text: "The key is the **file handle**: the volume identifier (which file system), the inode number (which file) and a **generation number**, incremented whenever an inode number is reused, so a client holding a handle to a deleted file gets an error instead of someone else's new file." },
        { type: "table", head: ["Request", "Does"], rows: [
          ["LOOKUP(dir fh, name)", "Returns the file handle and attributes for a name in a directory"],
          ["GETATTR(fh)", "Returns attributes, including the last-modified time"],
          ["READ(fh, offset, count)", "Returns data and attributes"],
          ["WRITE(fh, offset, count, data)", "Writes data, returns attributes"],
          ["CREATE / REMOVE / MKDIR / RMDIR / READDIR", "Namespace operations"],
        ] },
        { type: "p", text: "The client keeps the open-file state: on open, it LOOKUPs each path component and caches the handle; on read, it sends the handle with its own tracked offset." },
      ],
    },
    {
      id: "idempotent",
      title: "Handling failure with idempotency",
      kicker: "Just retry",
      blocks: [
        { type: "p", text: "A request might be lost, the server might be down, or the reply might be lost. The client can't tell which. NFS's answer is uniform: **time out and retry**. That's safe because most requests are **idempotent**: doing them twice has the same effect as doing them once. A READ is obviously idempotent. A WRITE is too, because it names the exact offset. (Compare an \"append\" or \"increment\" operation, which isn't.)" },
        { type: "insight", tone: "warn", text: "Some operations aren't naturally idempotent. A retried MKDIR might fail with \"already exists\" even though the first attempt succeeded. Real NFS servers keep a small duplicate-request cache to soften this." },
      ],
    },
    {
      id: "caching",
      title: "Client caching and consistency",
      kicker: "Performance creates problems",
      blocks: [
        { type: "p", text: "Sending every read and write to the server would be slow, so clients **cache** file data and metadata in memory, and **buffer writes**, making them asynchronous. With several clients, that creates the **cache consistency problem**:" },
        { type: "list", items: [
          "**Update visibility:** when does a write from client C2 become visible to others? NFS uses **flush-on-close** (close-to-open consistency): a client sends all its dirty data to the server when the file is closed, so a later open elsewhere sees it.",
          "**Stale cache:** client C1 has an old version cached. Before using cached data, the client sends GETATTR to check whether the file changed and invalidates its cache if so. That flood of GETATTRs overloaded servers, so clients added an **attribute cache** with a short timeout (often 3 seconds), which means a client can briefly see stale data.",
        ] },
        { type: "p", text: "**Server-side write buffering:** the server must commit a WRITE to stable storage (disk or battery-backed memory) **before** replying. Otherwise a server crash after replying but before writing could silently lose data the client believes is safe, leaving a mix of old and new blocks." },
        { type: "insight", tone: "interview", text: "NFS is a great example for system design discussions: stateless servers make recovery trivial and scaling easy (any server can handle any request), idempotent APIs make retries safe, and caching always trades freshness for speed. Later versions (NFSv4) became stateful to support locking and better caching, showing the trade-off goes both ways." },
      ],
    },
  ],
  takeaways: [
    "NFS clients turn file system calls into protocol requests to a central server.",
    "NFSv2's server is stateless: every request carries a file handle and all needed information.",
    "File handles combine a volume ID, inode number and generation number.",
    "Idempotent requests let clients handle every failure by timing out and retrying.",
    "Client caching needs flush-on-close and attribute checks; servers must commit writes before replying.",
  ],
  quiz: [
    { q: "Why did NFSv2 choose a stateless server?", options: ["To save memory", "So server crash recovery is simple: there's no state to rebuild", "For security", "To support locking"], answer: 1, why: "Clients just retry until the server comes back." },
    { q: "What does an NFS file handle contain?", options: ["The path name", "Volume ID, inode number and generation number", "The file's data", "The client's IP"], answer: 1, why: "The generation number guards against reused inode numbers." },
    { q: "Which operation is NOT naturally idempotent?", options: ["READ at an offset", "WRITE at an offset", "GETATTR", "Append to the end of a file"], answer: 3, why: "Repeating an append adds the data twice." },
    { q: "How does an NFS client handle a lost request, a down server and a lost reply?", options: ["Differently for each", "The same way: time out and retry", "It gives up", "It asks the user"], answer: 1, why: "Idempotency makes the uniform approach safe." },
    { q: "What is flush-on-close?", options: ["Deleting the cache on close", "Sending all dirty data to the server when a file is closed", "Closing the network connection", "Flushing the TLB"], answer: 1, why: "Another client opening the file afterwards sees the update." },
    { q: "Why can an NFS client briefly read stale data?", options: ["The server is slow", "The attribute cache avoids checking with the server for a few seconds", "Writes are lost", "The protocol is stateless"], answer: 1, why: "Attribute caching trades freshness for less server load." },
    { q: "Why must the server commit writes to stable storage before replying?", options: ["For speed", "Otherwise a crash could lose data the client thinks is safe", "The protocol requires TCP", "To update the cache"], answer: 1, why: "The client will discard its copy after the reply." },
  ],
};
