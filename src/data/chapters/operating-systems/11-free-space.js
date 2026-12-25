export default {
  id: "free-space-management",
  number: 11,
  title: "Free-space management",
  short: "Allocators & fragmentation",
  summary:
    "How does malloc() (or the OS managing segments) keep track of free memory and choose where each allocation goes? Learn splitting and coalescing, headers and the embedded free list, the classic fit policies, and the segregated-list, slab and buddy allocators that real systems use.",
  minutes: 14,
  objectives: [
    "Explain splitting, coalescing and why allocators keep a header per block",
    "Describe how the free list is embedded in the free memory itself",
    "Compare best fit, worst fit, first fit and next fit",
    "Explain segregated lists, slab allocation and the binary buddy allocator",
  ],
  walkthrough: {
    title: "Inside malloc and free",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "app", label: "Program", sub: "malloc(100)", kind: "process", x: 120, y: 180,
          info: "Asks for 100 bytes and later calls free(ptr) with only the pointer." },
        { id: "list", label: "Free list", sub: "stored in free chunks", kind: "queue", x: 420, y: 80,
          info: "Each free chunk starts with a node holding its size and a pointer to the next free chunk. No extra memory is needed for the list." },
        { id: "split", label: "Split", sub: "take 108, leave rest", kind: "worker", x: 420, y: 280,
          info: "The allocator carves the request (plus an 8-byte header) out of a larger free chunk and leaves the remainder on the list." },
        { id: "heap", label: "Heap", sub: "header + 100 bytes", kind: "memory", x: 740, y: 180, w: 170,
          info: "Just before the returned pointer sits a header with the block's size (and often a magic number for integrity checks)." },
      ],
      edges: [
        ["app", "list", { label: "search" }],
        ["list", "split"],
        ["split", "heap"],
        ["heap", "list", { label: "free + coalesce", dashed: true }],
      ],
      steps: [
        { title: "Search the free list", text: "malloc walks the list for a chunk big enough for 100 bytes plus a header, according to its fit policy.", add: ["app", "list"], focus: ["list"], flows: ["app>list"] },
        { title: "Split the chunk", text: "It takes what it needs and leaves the remainder as a smaller free chunk.", add: ["split"], focus: ["split"], flows: ["list>split"] },
        { title: "Write a header", text: "The size is stored in a header just before the returned pointer, so free(ptr) can find it later with simple pointer arithmetic.", add: ["heap"], focus: ["heap"], flows: ["split>heap"] },
        { title: "Free and coalesce", text: "On free, the block goes back on the list and merges with free neighbours, so the heap doesn't shatter into tiny pieces.", focus: ["list"], flows: ["heap>list"] },
      ],
    },
  },
  sections: [
    {
      id: "basics",
      title: "Splitting and coalescing",
      kicker: "Low-level mechanisms",
      blocks: [
        { type: "p", text: "Managing fixed-size units is easy: keep a list of them. Managing **variable-sized** requests (malloc in a library, or segments in the OS) is hard, because free memory fragments into pieces. The allocator can't move allocated memory either (the program holds pointers to it), so once space is handed out it stays put until freed. Compaction is off the table." },
        { type: "list", items: [
          "**Splitting:** to satisfy a request smaller than a free chunk, cut the chunk in two: return one part and keep the rest on the free list.",
          "**Coalescing:** when memory is freed, merge it with adjacent free chunks into one bigger chunk. Without it, the heap ends up as many small free pieces that can't satisfy large requests.",
        ] },
      ],
    },
    {
      id: "headers",
      title: "Headers and the embedded free list",
      kicker: "Bookkeeping without extra memory",
      blocks: [
        { type: "p", text: "free(ptr) takes no size, so the allocator stores the size in a **header** just before the block it returns. The header usually also holds a **magic number** to catch corruption. When you ask for N bytes, the allocator really searches for N plus the header size." },
        { type: "code", lang: "c", code: `typedef struct { int size; int magic; } header_t;

void free(void *ptr) {
    header_t *hptr = (header_t *) ptr - 1;   // step back over the header
    assert(hptr->magic == 1234567);
    // the block's total size is hptr->size + sizeof(header_t)
}

// A free chunk stores the list node inside itself:
typedef struct node_t { int size; struct node_t *next; } node_t;` },
        { type: "p", text: "The free list lives **inside the free memory**: each free chunk begins with a node holding its size and a pointer to the next free chunk. When the heap runs out, the allocator asks the OS for more with `sbrk()` or `mmap()`." },
      ],
    },
    {
      id: "policies",
      title: "Fit policies",
      kicker: "Which free chunk to use",
      blocks: [
        { type: "table", head: ["Policy", "Picks", "Pros", "Cons"], rows: [
          ["Best fit", "The smallest chunk that's big enough", "Wastes little in each split", "Full search; leaves tiny useless slivers"],
          ["Worst fit", "The largest chunk", "Leaves big remainders", "Full search; studies show it fragments badly"],
          ["First fit", "The first chunk that's big enough", "Fast", "Small chunks pile up at the start of the list"],
          ["Next fit", "First fit, starting where the last search ended", "Spreads searches evenly", "Similar fragmentation to first fit"],
        ] },
        { type: "p", text: "Keeping the free list **sorted by address** makes coalescing easy with first fit, because neighbours are adjacent in the list. Try the policies on the same request sequence:" },
        { type: "widget", name: "AllocatorSim" },
      ],
    },
    {
      id: "advanced",
      title: "Allocators real systems use",
      kicker: "Beyond a single list",
      blocks: [
        { type: "steps", items: [
          { title: "Segregated lists", text: "If a program frequently requests a few popular sizes, keep a separate list just for objects of each size. Allocation and free become O(1), with no fragmentation for those sizes." },
          { title: "Slab allocator", text: "The Solaris (and Linux) kernel keeps **object caches** for common kernel objects like inodes and locks. Each cache gets slabs of memory from a general allocator, and free objects are kept **pre-initialised**, which skips costly initialisation on every allocation." },
          { title: "Binary buddy allocator", text: "Treat free memory as one 2ⁿ block. A request recursively splits blocks in half until it finds the smallest power of two that fits. On free, check the block's **buddy** (its other half); if it's also free, merge them, and keep merging up the tree. Finding a buddy is cheap because their addresses differ in a single bit. The cost is **internal fragmentation**: a 33 KB request uses a 64 KB block." },
          { title: "Scalable allocators", text: "Multithreaded programs need allocators that don't contend on one lock: per-thread or per-CPU caches, as in jemalloc, tcmalloc and glibc's arenas." },
        ] },
        { type: "insight", tone: "interview", text: "When an interviewer asks how malloc works, cover: a header storing size, a free list embedded in free memory, a fit policy with splitting, coalescing on free, growing the heap with sbrk/mmap, and size classes plus per-thread caches for speed. Mention the trade-off between speed (segregated lists) and fragmentation." },
      ],
    },
  ],
  takeaways: [
    "Allocators split chunks to satisfy requests and coalesce neighbours on free.",
    "A header before each block stores its size so free() needs only a pointer.",
    "The free list is stored inside the free chunks themselves.",
    "Best, worst, first and next fit trade search time against fragmentation.",
    "Segregated lists, slab allocators and buddy allocators speed up common cases at the cost of some waste.",
  ],
  quiz: [
    { q: "Why does free() not need a size argument?", options: ["All blocks are the same size", "The allocator stores the size in a header just before the block", "The OS tracks it", "Memory is garbage-collected"], answer: 1, why: "free() steps back from the pointer to read the header." },
    { q: "What is coalescing?", options: ["Splitting a chunk", "Merging adjacent free chunks into one", "Moving allocated blocks", "Zeroing memory"], answer: 1, why: "It keeps free memory in large usable pieces." },
    { q: "Where does the free list live?", options: ["In a separate kernel table", "Inside the free chunks themselves", "On disk", "In CPU registers"], answer: 1, why: "Each free chunk starts with a node holding its size and a next pointer." },
    { q: "Why can't a user-level allocator compact memory?", options: ["It's too slow", "The program holds pointers to allocated blocks, which would become invalid", "The OS forbids it", "Memory is read-only"], answer: 1, why: "Moving a block breaks every pointer to it." },
    { q: "Which policy picks the smallest free chunk that's big enough?", options: ["First fit", "Worst fit", "Best fit", "Next fit"], answer: 2, why: "Best fit minimises leftover in each split." },
    { q: "With a binary buddy allocator, how much space does a 33 KB request use?", options: ["33 KB", "48 KB", "64 KB", "128 KB"], answer: 2, why: "Requests are rounded up to the next power of two." },
    { q: "Why do slab allocators keep freed objects pre-initialised?", options: ["To detect leaks", "To skip expensive initialisation the next time an object is allocated", "To reduce external fragmentation", "To enable sharing"], answer: 1, why: "Kernel objects like locks and inodes are costly to set up." },
  ],
};
