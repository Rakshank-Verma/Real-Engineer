export default {
  id: "segmentation",
  number: 10,
  title: "Segmentation",
  short: "Base and bounds per segment",
  summary:
    "Give each logical part of the address space (code, heap, stack) its own base and bounds, so the unused gap between them costs no physical memory. Learn how the hardware finds a segment from an address, handles a stack that grows backwards, shares code, and why segmentation suffers from external fragmentation.",
  minutes: 13,
  objectives: [
    "Explain how segmentation removes the waste of base and bounds",
    "Translate addresses using the top bits as a segment number and the rest as an offset",
    "Handle a negative-growing stack, protection bits and code sharing",
    "Explain external fragmentation and compaction",
  ],
  walkthrough: {
    title: "Finding the segment",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "va", label: "Virtual address", sub: "segment | offset", kind: "cpu", x: 120, y: 190,
          info: "In a 14-bit address, the top 2 bits pick the segment (00 code, 01 heap, 11 stack) and the remaining 12 bits are the offset." },
        { id: "code", label: "Code segment", sub: "base 32K · size 2K", kind: "file", x: 450, y: 70, w: 180,
          info: "Can be marked read-execute and shared between processes running the same program." },
        { id: "heap", label: "Heap segment", sub: "base 34K · size 3K", kind: "memory", x: 450, y: 190, w: 180,
          info: "Grows upward. Physical address = base + offset, after checking offset < size." },
        { id: "stack", label: "Stack segment", sub: "base 28K · grows down", kind: "memory", x: 450, y: 310, w: 180,
          info: "Grows towards lower addresses, so the hardware needs a direction bit and computes a negative offset." },
        { id: "mem", label: "Physical memory", sub: "segments placed anywhere", kind: "memory", x: 770, y: 190, w: 170,
          info: "Each segment can sit anywhere, independently. Only used memory is allocated." },
      ],
      edges: [
        ["va", "code", { label: "00" }],
        ["va", "heap", { label: "01" }],
        ["va", "stack", { label: "11" }],
        ["code", "mem"],
        ["heap", "mem"],
        ["stack", "mem"],
      ],
      steps: [
        { title: "Split the address", text: "The top bits select a segment; the rest is the offset inside it.", add: ["va"], focus: ["va"] },
        { title: "Each segment has its own base and bounds", text: "Code, heap and stack each get a base, a size, a growth direction and protection bits.", add: ["code", "heap", "stack"], focus: ["code", "heap", "stack"], flows: [["va>code", "va>heap", "va>stack"]] },
        { title: "Place segments independently", text: "Segments go wherever there's free space. The empty gap between heap and stack uses no physical memory.", add: ["mem"], focus: ["mem"], flows: [["code>mem", "heap>mem", "stack>mem"]] },
      ],
    },
  },
  sections: [
    {
      id: "idea",
      title: "Generalised base and bounds",
      kicker: "One pair per segment",
      blocks: [
        { type: "p", text: "Instead of one base and bounds pair for the whole address space, give the MMU one pair per logical **segment**: code, heap and stack. Each segment is placed in physical memory independently, so only the memory actually in use is allocated. Large, **sparse** address spaces (with big unused regions) become cheap." },
        { type: "table", head: ["Segment", "Base", "Size", "Grows positive?", "Protection"], rows: [
          ["Code (00)", "32 KB", "2 KB", "Yes", "Read-Execute"],
          ["Heap (01)", "34 KB", "3 KB", "Yes", "Read-Write"],
          ["Stack (11)", "28 KB", "2 KB", "No", "Read-Write"],
        ] },
        { type: "p", text: "Accessing an address beyond the end of a segment, or in a region with no segment, makes the hardware trap. That's where the term **segmentation fault** (\"segfault\") comes from, and it stuck even on machines with no segmentation at all." },
      ],
    },
    {
      id: "translate",
      title: "Translating an address",
      kicker: "The explicit approach",
      blocks: [
        { type: "p", text: "How does the hardware know which segment an address belongs to? In the **explicit** approach (used by the VAX/VMS), the top bits of the virtual address name the segment. In a 14-bit address space with 3 segments, use the top 2 bits." },
        { type: "code", lang: "c", code: `// 14-bit virtual address: [2-bit segment][12-bit offset]
segment = (va & SEG_MASK) >> SEG_SHIFT;   // SEG_MASK = 0x3000, SEG_SHIFT = 12
offset  =  va & OFFSET_MASK;              // OFFSET_MASK = 0xFFF
if (offset >= bounds[segment])
    raise(PROTECTION_FAULT);
else
    pa = base[segment] + offset;` },
        { type: "p", text: "Example: virtual address 4200 is binary 01 0000 0110 1000. The top bits 01 select the heap; the offset is 104. Physical address = 34 KB (34,816) + 104 = 34,920." },
        { type: "p", text: "In the **implicit** approach (used by x86 segment registers), the hardware infers the segment from how the address was formed: instruction fetches use the code segment, stack-pointer-based accesses use the stack segment, everything else the data segment." },
        { type: "widget", name: "AddressTranslationSim", props: { mode: "seg" } },
      ],
    },
    {
      id: "stack-sharing",
      title: "The stack, sharing and protection",
      kicker: "Extra hardware bits",
      blocks: [
        { type: "p", text: "The stack grows **backwards** (towards lower addresses). The hardware keeps a bit per segment saying which way it grows. For a downward segment, it computes a negative offset: take the offset, subtract the maximum segment size, and add the result to the base. With a 4 KB max segment, stack address 15 KB (offset 3 KB) gives 3 − 4 = −1 KB, so the physical address is 28 − 1 = 27 KB." },
        { type: "p", text: "**Protection bits** per segment (read, write, execute) let the OS share segments safely. A code segment marked read-execute can be mapped into many processes at once, saving memory, while each still thinks it has private code." },
        { type: "terms", items: [
          { term: "Coarse-grained segmentation", def: "A few large segments (code, heap, stack), as described here." },
          { term: "Fine-grained segmentation", def: "Many small segments (Multics, Burroughs B5000), which need a segment table in memory instead of registers." },
        ] },
      ],
    },
    {
      id: "fragmentation",
      title: "External fragmentation",
      kicker: "The OS's new problem",
      blocks: [
        { type: "p", text: "Segments have different sizes, so physical memory fills up with **holes** of odd sizes. Eventually a request for a 20 KB segment can fail even though 24 KB is free in total, because no single hole is big enough. That's **external fragmentation**." },
        { type: "list", items: [
          "**Compaction:** stop processes, copy their segments together and update base registers. It works, but copying is expensive and makes growing segments harder.",
          "**Smarter free-list algorithms:** best fit, worst fit, first fit, the buddy algorithm (next chapter). They reduce fragmentation but can't eliminate it.",
        ] },
        { type: "insight", tone: "tradeoff", text: "Segmentation fixes internal fragmentation and supports sparse address spaces and sharing, but variable-sized chunks cause external fragmentation, and a large, sparsely used heap segment still has to be fully resident. Both problems push towards **paging**: fixed-size chunks." },
      ],
    },
  ],
  takeaways: [
    "Segmentation gives code, heap and stack their own base and bounds, so unused gaps cost nothing.",
    "The top bits of an address select the segment; the rest is the offset.",
    "A direction bit handles the downward-growing stack; protection bits allow code sharing.",
    "Variable-sized segments cause external fragmentation; compaction is costly.",
    "These problems motivate paging, which uses fixed-size units.",
  ],
  quiz: [
    { q: "What problem of base and bounds does segmentation fix?", options: ["Slow translation", "The wasted gap between heap and stack", "Lack of protection", "Context-switch cost"], answer: 1, why: "Only the segments in use occupy physical memory." },
    { q: "In a 14-bit address space with a 2-bit segment selector, what does 01 in the top bits usually indicate here?", options: ["Code", "Heap", "Stack", "Invalid"], answer: 1, why: "In this example 00 is code, 01 heap and 11 stack." },
    { q: "Heap base is 34 KB (34,816). Virtual address 4200 has offset 104 in the heap. What's the physical address?", options: ["4200", "34,920", "38,912", "Fault"], answer: 1, why: "34,816 + 104 = 34,920." },
    { q: "Why does the stack segment need special handling?", options: ["It's read-only", "It grows towards lower addresses, so offsets are negative", "It's shared", "It's always full"], answer: 1, why: "A direction bit tells the hardware to compute a negative offset." },
    { q: "What do protection bits on segments enable?", options: ["Faster allocation", "Sharing code segments safely between processes", "Larger addresses", "Swapping"], answer: 1, why: "Read-execute code can be mapped into several processes." },
    { q: "What is external fragmentation?", options: ["Wasted space inside an allocated block", "Free memory split into holes too small for a request even though the total is enough", "Swapping too often", "A segment that overflows"], answer: 1, why: "Variable-sized allocations leave odd-sized gaps." },
    { q: "What's the cost of compaction?", options: ["It loses data", "Copying segments is expensive and processes must stop", "It needs a TLB", "It removes protection"], answer: 1, why: "Moving memory uses lots of CPU and memory bandwidth." },
  ],
};
