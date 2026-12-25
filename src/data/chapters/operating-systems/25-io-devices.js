export default {
  id: "io-devices",
  number: 25,
  title: "I/O devices",
  short: "Polling, interrupts, DMA",
  summary:
    "Before persistence comes I/O: how does the OS talk to a disk or network card at all? Learn the system bus hierarchy, the canonical device interface, polling vs interrupts, DMA, how devices are addressed, and how device drivers hide all of this behind a common interface.",
  minutes: 11,
  objectives: [
    "Describe the bus hierarchy and why fast devices sit close to the CPU",
    "Explain the canonical device protocol: status, command and data registers",
    "Compare polling and interrupts, including livelock and interrupt coalescing",
    "Explain DMA, port-mapped vs memory-mapped I/O, and the role of device drivers",
  ],
  walkthrough: {
    title: "Reading a disk block with interrupts and DMA",
    diagram: {
      width: 900,
      height: 380,
      nodes: [
        { id: "proc", label: "Process", sub: "read()", kind: "process", x: 120, y: 90,
          info: "Issues a read and blocks; the OS runs other processes meanwhile." },
        { id: "driver", label: "Device driver", sub: "in the kernel", kind: "kernel", x: 420, y: 90,
          info: "Knows this device's registers. It programs the DMA engine with the memory address and size, then writes a command." },
        { id: "dma", label: "DMA engine", sub: "copies data", kind: "worker", x: 420, y: 290,
          info: "Transfers data between the device and memory without the CPU copying every word." },
        { id: "disk", label: "Disk", sub: "status · command · data", kind: "disk", x: 760, y: 190,
          info: "Its interface is a few registers; inside, firmware handles the details." },
        { id: "mem", label: "Memory", sub: "buffer", kind: "memory", x: 120, y: 290,
          info: "The block lands here. When the transfer is done, the DMA controller raises an interrupt." },
      ],
      edges: [
        ["proc", "driver", { label: "system call" }],
        ["driver", "disk", { label: "command" }],
        ["disk", "dma"],
        ["dma", "mem", { label: "copy" }],
        ["dma", "driver", { label: "interrupt", dashed: true }],
      ],
      steps: [
        { title: "Issue the request", text: "The process calls read(). The OS passes it to the driver, and the process blocks.", add: ["proc", "driver"], focus: ["driver"], flows: ["proc>driver"] },
        { title: "Program the device", text: "The driver tells the DMA engine where the buffer is, then writes the command to the disk's command register. The CPU goes off to run other work.", add: ["disk", "dma"], focus: ["disk"], flows: ["driver>disk"] },
        { title: "Transfer without the CPU", text: "The DMA engine moves the data into memory.", add: ["mem"], focus: ["dma"], flows: ["disk>dma", "dma>mem"] },
        { title: "Interrupt", text: "When it's done, an interrupt runs the driver's handler, which wakes the blocked process.", focus: ["driver", "proc"], flows: ["dma>driver"] },
      ],
    },
  },
  sections: [
    {
      id: "architecture",
      title: "System architecture",
      kicker: "A hierarchy of buses",
      blocks: [
        { type: "p", text: "The CPU connects to memory over a fast **memory bus**. Graphics and other high-performance devices attach through a **general I/O bus** (today **PCIe**). Slower devices (disks, mice, keyboards) hang off a **peripheral bus** such as SATA, USB or SCSI. Fast buses are short and expensive, so only the most demanding devices get them; slower devices accept longer, cheaper buses that can hold many devices." },
        { type: "p", text: "Modern systems use specialised chipsets and point-to-point links: the CPU connects directly to memory and to graphics, and an I/O chip (Intel's DMI link) fans out to SATA disks, USB and more. Fast NVMe SSDs attach directly over PCIe." },
      ],
    },
    {
      id: "protocol",
      title: "The canonical device",
      kicker: "Interface and protocol",
      blocks: [
        { type: "p", text: "A device has two parts: a **hardware interface** the OS talks to, and an **internal structure** (anything from simple chips to a CPU with firmware and memory). A simple canonical interface has three registers: **status** (is the device busy?), **command** (what to do) and **data** (what to read or write)." },
        { type: "code", lang: "c", code: `while (STATUS == BUSY)  ;        // wait until the device is not busy (polling)
write data to DATA register;      // programmed I/O: the CPU moves the data
write command to COMMAND register; // starts the device
while (STATUS == BUSY)  ;        // wait until it's done` },
        { type: "p", text: "This works, but it's inefficient: the CPU wastes time **polling**, and it copies every word itself (**programmed I/O, PIO**)." },
      ],
    },
    {
      id: "interrupts",
      title: "Interrupts and DMA",
      kicker: "Freeing the CPU",
      blocks: [
        { type: "p", text: "With **interrupts**, the OS issues the request, puts the calling process to sleep, and switches to another task. When the device finishes, it raises a hardware interrupt, and the OS runs an **interrupt handler** (interrupt service routine) that completes the request and wakes the process. Computation and I/O overlap." },
        { type: "compare", columns: [
          { title: "Interrupts", tone: "green", points: [
            "+ No wasted CPU for slow devices",
            "- Each interrupt has overhead (a context switch)",
            "- A flood of interrupts can cause livelock: the system only handles interrupts and never runs user code",
          ] },
          { title: "Polling", tone: "amber", points: [
            "+ Best for very fast devices: the first poll often finds the work done",
            "+ Controls its own pace under load",
            "- Wastes CPU when the device is slow",
          ] },
        ] },
        { type: "p", text: "Real systems mix them: a **hybrid** that polls briefly and then sleeps, and network stacks like Linux's NAPI that switch to polling under heavy load. **Interrupt coalescing** has the device wait briefly before raising an interrupt so several completions are reported together, trading latency for less overhead." },
        { type: "p", text: "**Direct memory access (DMA)** removes the copying. The OS tells a DMA engine where the data is in memory, how much to transfer and which device to send it to, and the engine does the transfer, raising an interrupt when done." },
      ],
    },
    {
      id: "drivers",
      title: "Addressing devices and drivers",
      kicker: "Talking to hardware",
      blocks: [
        { type: "terms", items: [
          { term: "Port-mapped I/O", def: "Privileged instructions like x86's in and out read and write device registers in a separate I/O port space." },
          { term: "Memory-mapped I/O", def: "Device registers appear at physical memory addresses; ordinary loads and stores reach the device instead of RAM." },
          { term: "Device driver", def: "OS code that knows a specific device's interface, hiding it behind a generic interface (a block device, a network device)." },
        ] },
        { type: "p", text: "Layering lets a file system issue generic block reads and writes without knowing whether the disk is SATA, NVMe or USB. The cost is that special features of a device can be hard to reach through the generic interface. **Device drivers make up around 70% of Linux kernel code**, and because they're often written by device vendors rather than kernel experts, they're a major source of kernel crashes." },
        { type: "insight", tone: "interview", text: "\"What happens when you call read() on a file?\" Strong answers go all the way down: system call → file system → page cache (hit returns immediately) → block layer and I/O scheduler → device driver → DMA and interrupt → wake the process. Being able to explain the bottom half sets you apart." },
      ],
    },
  ],
  takeaways: [
    "Devices sit on a bus hierarchy, with the fastest closest to the CPU.",
    "The canonical device interface is status, command and data registers.",
    "Interrupts free the CPU for slow devices; polling wins for very fast ones; coalescing reduces overhead.",
    "DMA moves data without the CPU copying every word.",
    "Drivers (about 70% of Linux) hide device specifics behind generic interfaces.",
  ],
  quiz: [
    { q: "Why aren't all devices on the fastest bus?", options: ["They'd be too fast", "Fast buses must be short and expensive, so they hold few devices", "Slow devices can't use them", "The OS can't handle it"], answer: 1, why: "Physics and cost force a hierarchy." },
    { q: "What does the status register tell the OS?", options: ["Which data to send", "Whether the device is busy or ready", "The device's address", "The interrupt number"], answer: 1, why: "The OS checks it before issuing commands (or the device interrupts instead)." },
    { q: "When is polling better than interrupts?", options: ["For slow disks", "For very fast devices that usually finish almost immediately", "Never", "For keyboards"], answer: 1, why: "The interrupt overhead would exceed the wait." },
    { q: "What is livelock in the context of interrupts?", options: ["Two threads waiting on each other", "The system spends all its time handling interrupts and makes no progress on user work", "A disk failure", "Too many DMA transfers"], answer: 1, why: "Floods of network packets can cause it; switching to polling helps." },
    { q: "What does DMA do?", options: ["Speeds up the CPU", "Transfers data between devices and memory without the CPU copying it", "Manages interrupts", "Caches disk blocks"], answer: 1, why: "The CPU is free during the transfer." },
    { q: "In memory-mapped I/O, how does the OS access device registers?", options: ["With special in/out instructions", "With ordinary loads and stores to specific addresses", "Through system calls", "Through DMA only"], answer: 1, why: "The hardware routes those addresses to the device." },
    { q: "Roughly what share of Linux kernel code is device drivers?", options: ["5%", "20%", "70%", "95%"], answer: 2, why: "That's why driver bugs cause so many kernel crashes." },
  ],
};
