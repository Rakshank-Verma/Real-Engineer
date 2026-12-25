export default {
  id: "address-spaces",
  number: 8,
  title: "Address spaces and the memory API",
  short: "Virtual memory & malloc",
  summary:
    "Every process believes it has a large, private memory starting at address 0. Learn why the OS creates that illusion, what an address space contains, the goals of virtual memory, and how programs use malloc() and free(), including the classic mistakes that crash programs or leak memory.",
  minutes: 10,
  objectives: [
    "Explain why early single-program and multiprogramming systems led to the address space abstraction",
    "Describe the layout of an address space: code, heap, stack",
    "State the goals of virtual memory: transparency, efficiency and protection",
    "Use malloc() and free() correctly and recognise common memory bugs",
  ],
  walkthrough: {
    title: "A process's view of memory",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "code", label: "Code", sub: "0 KB · read-only", kind: "file", x: 150, y: 70,
          info: "The program's instructions. Static, so it sits at the top (low addresses) and doesn't grow." },
        { id: "heap", label: "Heap", sub: "grows down ↓", kind: "memory", x: 150, y: 190,
          info: "Dynamically allocated memory from malloc() or new. Grows towards higher addresses." },
        { id: "stack", label: "Stack", sub: "16 KB · grows up ↑", kind: "memory", x: 150, y: 310,
          info: "Local variables, function arguments and return addresses. Starts at the high end and grows towards the heap." },
        { id: "os", label: "OS + hardware", sub: "translate every access", kind: "kernel", x: 470, y: 190,
          info: "Every address a program uses is virtual. The OS, with hardware help, translates it to a physical address." },
        { id: "phys", label: "Physical memory", sub: "shared by all processes", kind: "memory", x: 770, y: 190, w: 180,
          info: "The real RAM. Process A's virtual address 0 might be at physical 320 KB." },
      ],
      edges: [
        ["code", "os"],
        ["heap", "os"],
        ["stack", "os"],
        ["os", "phys", { label: "translate" }],
      ],
      steps: [
        { title: "Code at the bottom of the address space", text: "The program's instructions live at low virtual addresses. They don't change size while the program runs.", add: ["code"], focus: ["code"] },
        { title: "Heap and stack grow towards each other", text: "Putting them at opposite ends lets both grow without the OS having to guess how big each will be.", add: ["heap", "stack"], focus: ["heap", "stack"] },
        { title: "Every address is virtual", text: "When the program loads from address 15 KB, the hardware and OS translate it to wherever that byte really lives.", add: ["os", "phys"], focus: ["os"], flows: [["code>os", "heap>os", "stack>os"], "os>phys"] },
      ],
    },
  },
  sections: [
    {
      id: "history",
      title: "Why address spaces exist",
      kicker: "From one program to many",
      blocks: [
        { type: "p", text: "Early machines ran one program at a time: the OS sat at address 0 and the program used the rest. Then **multiprogramming** kept several programs in memory to keep the CPU busy during I/O, and **time sharing** let many interactive users work at once. That meant several programs sharing physical memory, with an obvious danger: one program reading or overwriting another's data." },
        { type: "p", text: "The OS's answer is the **address space**: the running program's view of memory. It contains the **code**, the **stack** (local variables, arguments, return addresses) and the **heap** (dynamically allocated memory). A typical layout puts code at the bottom, the heap just after it growing up, and the stack at the top growing down." },
        { type: "insight", tone: "tip", text: "Every address you've ever printed from a user program (say, the address of `main` or a pointer from malloc) is a **virtual** address. Only the OS and hardware know the physical location." },
      ],
    },
    {
      id: "goals",
      title: "Goals of virtual memory",
      kicker: "What a good VM system provides",
      blocks: [
        { type: "list", items: [
          "**Transparency:** the program shouldn't notice memory is virtualized. It just behaves as if it had its own private memory.",
          "**Efficiency:** virtualization shouldn't make programs much slower or use much extra memory. This needs hardware support like TLBs.",
          "**Protection:** a process can't access another process's memory or the OS's. That gives **isolation**: one process failing can't take others down.",
        ] },
      ],
    },
    {
      id: "api",
      title: "The memory API",
      kicker: "Stack vs heap",
      blocks: [
        { type: "p", text: "**Stack memory** is managed automatically by the compiler: declare `int x;` inside a function and it's allocated on entry and freed on return. Long-lived memory comes from the **heap**, managed explicitly by the programmer." },
        { type: "code", lang: "c", code: `double *d = malloc(sizeof(double));          // one double on the heap
int *arr = malloc(10 * sizeof(int));          // ten ints
char *copy = malloc(strlen(src) + 1);         // +1 for the '\\0' terminator
strcpy(copy, src);
free(arr);                                    // give it back` },
        { type: "list", items: [
          "**malloc(size)** returns a pointer to at least `size` bytes, or NULL on failure. Use `sizeof` rather than hard-coding sizes.",
          "**free(ptr)** releases memory from malloc. The library remembers the size, so you pass only the pointer.",
          "**calloc()** allocates and zeroes; **realloc()** grows or shrinks an allocation, possibly moving it.",
          "malloc and free are **library** calls, not system calls. The library manages a heap inside your address space and asks the OS for more with **brk/sbrk** or **mmap()**.",
        ] },
      ],
    },
    {
      id: "bugs",
      title: "Common memory errors",
      kicker: "What goes wrong",
      blocks: [
        { type: "table", head: ["Mistake", "Example", "Result"], rows: [
          ["Forgetting to allocate", "strcpy(dst, src) with dst uninitialised", "Segmentation fault"],
          ["Not allocating enough", "malloc(strlen(s)) then strcpy", "Buffer overflow: may seem to work, then corrupt memory"],
          ["Forgetting to initialise", "Reading malloc'd memory before writing it", "Uninitialised read: random values"],
          ["Forgetting to free", "Allocating in a loop without freeing", "Memory leak: long-running programs run out of memory"],
          ["Freeing too early", "Using memory after free()", "Dangling pointer: use-after-free"],
          ["Freeing twice", "free(p); free(p);", "Double free: undefined behaviour, allocator corruption"],
          ["Invalid free", "free() on a pointer not from malloc", "Undefined behaviour"],
        ] },
        { type: "p", text: "Tools like **Valgrind** and **AddressSanitizer** (`-fsanitize=address`) catch most of these. When a process exits, the OS reclaims all its memory anyway, so leaks matter most in long-running programs: servers, databases and the OS itself." },
        { type: "insight", tone: "interview", text: "**Stack vs heap** is a staple question. Stack: automatic, fast (move a pointer), limited size, freed on function return. Heap: manual or garbage-collected, slower (allocator bookkeeping), large, lives until freed. Returning a pointer to a local variable is a bug because the stack frame is gone." },
      ],
    },
  ],
  takeaways: [
    "An address space is a process's private view of memory: code, heap and stack.",
    "All user addresses are virtual; the OS and hardware translate them to physical ones.",
    "Virtual memory aims for transparency, efficiency and protection.",
    "malloc/free manage the heap in a library; the OS grows it with brk or mmap.",
    "Classic bugs: overflows, uninitialised reads, leaks, use-after-free and double frees.",
  ],
  quiz: [
    { q: "Why do the heap and stack start at opposite ends of the address space?", options: ["For security", "So both can grow towards each other without guessing their sizes", "Hardware requires it", "To speed up malloc"], answer: 1, why: "Placing them apart gives each room to grow." },
    { q: "Which goal of virtual memory means a program doesn't notice memory is virtualized?", options: ["Efficiency", "Protection", "Transparency", "Isolation"], answer: 2, why: "Transparency means the program behaves as if it had its own private memory." },
    { q: "Are malloc() and free() system calls?", options: ["Yes, both", "No, they're library calls built on system calls like brk and mmap", "Only malloc is", "Only free is"], answer: 1, why: "The C library manages the heap and asks the OS for more memory when needed." },
    { q: "malloc(strlen(s)) followed by strcpy(dst, s). What's wrong?", options: ["Nothing", "No room for the terminating null byte: a buffer overflow", "malloc can't take strlen", "strcpy frees the memory"], answer: 1, why: "A string needs strlen + 1 bytes." },
    { q: "What is a dangling pointer?", options: ["A NULL pointer", "A pointer to memory that has already been freed", "A pointer to the stack", "A pointer that was never declared"], answer: 1, why: "Using it is a use-after-free bug." },
    { q: "Why are memory leaks especially serious in servers?", options: ["Servers have less memory", "They run for a long time, so leaked memory accumulates until it runs out", "The OS never reclaims memory", "They use more threads"], answer: 1, why: "Short programs get their memory back at exit; long-running ones don't." },
    { q: "Why is returning a pointer to a local variable a bug?", options: ["Local variables are read-only", "The stack frame is freed when the function returns", "It leaks memory", "It's not allowed by the compiler"], answer: 1, why: "The memory may be reused by the next function call." },
  ],
};
