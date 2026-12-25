export default {
  id: "hard-disk-drives",
  number: 26,
  title: "Hard disk drives",
  short: "Seek, rotate, transfer",
  summary:
    "Hard disks dominated storage for decades, and their mechanics shaped how file systems and databases are built. Learn the geometry of a drive, how to compute I/O time from seek, rotation and transfer, why sequential I/O is hundreds of times faster than random, and how disk schedulers order requests.",
  minutes: 14,
  objectives: [
    "Describe the disk interface (atomic sector writes) and geometry: platters, tracks, heads, the arm",
    "Compute T_I/O = T_seek + T_rotation + T_transfer and the resulting throughput",
    "Explain why random I/O is so much slower than sequential, and track skew, zones and the disk cache",
    "Compare SSTF, SCAN, C-SCAN and SPTF scheduling, plus I/O merging",
  ],
  walkthrough: {
    title: "Anatomy of one disk read",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "req", label: "Request", sub: "read sector 11", kind: "kernel", x: 120, y: 180,
          info: "The disk exposes an array of 512-byte sectors numbered 0 to n−1. Only single-sector writes are guaranteed atomic." },
        { id: "seek", label: "Seek", sub: "move the arm · ~4–9 ms", kind: "worker", x: 400, y: 70,
          info: "The arm moves the head to the right track: acceleration, coasting, deceleration, then settling. Average seek is about a third of a full seek." },
        { id: "rot", label: "Rotation", sub: "wait for the sector · ~2–4 ms", kind: "chart", x: 400, y: 290,
          info: "At 7,200 RPM one rotation is 8.3 ms; on average you wait half of that." },
        { id: "xfer", label: "Transfer", sub: "read · µs", kind: "disk", x: 730, y: 180,
          info: "The sector passes under the head. For small requests this is tiny compared with positioning." },
      ],
      edges: [
        ["req", "seek"],
        ["seek", "rot"],
        ["rot", "xfer"],
      ],
      steps: [
        { title: "Seek", text: "The arm moves across the platter to the track holding sector 11.", add: ["req", "seek"], focus: ["seek"], flows: ["req>seek"] },
        { title: "Rotational delay", text: "The head waits for the platter to spin the sector underneath.", add: ["rot"], focus: ["rot"], flows: ["seek>rot"] },
        { title: "Transfer", text: "The data is read as the sector passes. For a 4 KB random read, more than 99% of the time was positioning.", add: ["xfer"], focus: ["xfer"], flows: ["rot>xfer"] },
      ],
    },
  },
  sections: [
    {
      id: "interface",
      title: "Interface and geometry",
      kicker: "How a disk is built",
      blocks: [
        { type: "p", text: "A drive presents itself as an array of **512-byte sectors** that can be read or written. Many file systems read and write 4 KB at a time, but the manufacturer only guarantees that a **single 512-byte write is atomic**: if power fails mid-write of a larger request, only part of it may complete (a **torn write**)." },
        { type: "terms", items: [
          { term: "Platter", def: "A circular hard surface coated with a magnetic layer; data is stored on both sides." },
          { term: "Spindle", def: "Spins all platters together at a constant rate measured in RPM (7,200–15,000)." },
          { term: "Track", def: "One of many concentric circles of sectors on a surface." },
          { term: "Head and arm", def: "One head per surface reads and writes; the arm moves all heads across the surface together." },
        ] },
        { type: "list", items: [
          "**Track skew:** sector numbering is offset between tracks so that after a short seek to the next track, the next logical sector hasn't already passed the head.",
          "**Multi-zoned recording:** outer tracks are longer, so they hold more sectors and transfer faster.",
          "**Track buffer (cache):** a few to a few hundred MB of memory on the drive caches reads (often the whole track) and buffers writes.",
          "**Write-back vs write-through:** acknowledging a write when it reaches the drive's cache is faster but risky if power fails before it reaches the platter, which matters for crash consistency.",
        ] },
      ],
    },
    {
      id: "time",
      title: "Computing I/O time",
      kicker: "The math that shapes file systems",
      blocks: [
        { type: "code", lang: "text", code: `T_I/O = T_seek + T_rotation + T_transfer          R_I/O = Size / T_I/O

                       Cheetah 15K.5        Barracuda
Rotation speed         15,000 RPM           7,200 RPM
Average seek           4 ms                 9 ms
Max transfer           125 MB/s             105 MB/s

Random 4 KB read       4 + 2 + 0.03 ≈ 6 ms  9 + 4.2 + 0.04 ≈ 13.2 ms
  → throughput         0.66 MB/s            0.31 MB/s
Sequential 100 MB      ≈ 125 MB/s           ≈ 105 MB/s` },
        { type: "p", text: "That's a **200–300× gap** between sequential and random I/O on the same drive. Average rotational delay is half a rotation: 60,000 ms / 15,000 RPM = 4 ms per rotation, so 2 ms on average. Average seek is roughly one third of a full seek across the disk." },
        { type: "widget", name: "DiskSim" },
        { type: "insight", tone: "tip", text: "This gap is why file systems cluster related data, why databases use B-trees with large nodes and write-ahead logs, and why LSM trees (used by Cassandra and RocksDB) turn random writes into sequential ones. SSDs shrink the gap, but sequential access is still faster." },
      ],
    },
    {
      id: "scheduling",
      title: "Disk scheduling",
      kicker: "Ordering the queue",
      blocks: [
        { type: "p", text: "Unlike CPU scheduling, the OS can estimate how long a disk request will take (from seek distance and rotation), so it can approximate shortest-job-first." },
        { type: "table", head: ["Policy", "Idea", "Problem"], rows: [
          ["SSTF (shortest seek time first)", "Serve the request on the nearest track", "Starvation of far requests; the OS doesn't really know the geometry (so it uses nearest block first)"],
          ["SCAN (elevator)", "Sweep across the disk in one direction, then back", "Requests just passed wait a full sweep; middle tracks favoured"],
          ["F-SCAN", "Freeze the queue during a sweep; new requests wait for the next", "Prevents far requests starving under a stream of nearby ones"],
          ["C-SCAN", "Sweep in one direction only, then jump back", "Fairer to outer and inner tracks"],
          ["SPTF / SATF", "Shortest positioning time first: account for both seek and rotation", "Needs exact geometry, so it's done inside the drive"],
        ] },
        { type: "list", items: [
          "**Modern disks schedule internally:** the OS sends several requests (say, 16) and the drive orders them using SPTF.",
          "**I/O merging:** the OS combines requests for adjacent blocks into one larger request.",
          "**Anticipatory scheduling:** waiting briefly (a non-work-conserving approach) can pay off if a nearby request is about to arrive.",
          "Linux's I/O schedulers include mq-deadline, BFQ and Kyber; NVMe SSDs often use none, because seeks don't exist.",
        ] },
        { type: "insight", tone: "interview", text: "When estimating performance in a system design interview, remember the numbers: a random disk read costs about 10 ms, a sequential disk reads about 100–200 MB/s, an SSD random read about 100 µs, and memory about 100 ns. Then design to avoid random disk I/O on the hot path." },
      ],
    },
  ],
  takeaways: [
    "Disks expose numbered 512-byte sectors; only single-sector writes are atomic.",
    "I/O time = seek + rotation + transfer; positioning dominates small requests.",
    "Sequential I/O is hundreds of times faster than random I/O on a hard disk.",
    "Track skew, zones and drive caches tune performance; write-back caching risks data on power loss.",
    "Schedulers (SSTF, SCAN, C-SCAN, SPTF) reorder requests to reduce positioning time.",
  ],
  quiz: [
    { q: "What is the only write the disk guarantees to be atomic?", options: ["A 4 KB block", "A single 512-byte sector", "A full track", "Any write under 1 MB"], answer: 1, why: "Larger writes can be torn by a power failure." },
    { q: "At 10,000 RPM, what's the average rotational delay?", options: ["1 ms", "3 ms", "6 ms", "10 ms"], answer: 1, why: "One rotation takes 6 ms; on average you wait half." },
    { q: "Why is random 4 KB I/O on a hard disk so slow?", options: ["Transfer rate is low", "Almost all the time is spent seeking and waiting for rotation", "The cache is small", "The bus is slow"], answer: 1, why: "Transfer time for 4 KB is microseconds; positioning is milliseconds." },
    { q: "What does track skew achieve?", options: ["More capacity", "Sequential reads crossing a track boundary don't miss the next sector during the short seek", "Better reliability", "Faster rotation"], answer: 1, why: "Sectors are offset so the head arrives just in time." },
    { q: "What's the main weakness of SSTF?", options: ["It's slow", "Requests far from the head can starve", "It ignores seek time", "It needs exact geometry"], answer: 1, why: "A stream of nearby requests can keep the head busy." },
    { q: "Why is SPTF usually implemented inside the drive?", options: ["The OS is too slow", "It needs exact knowledge of head position and geometry", "It's patented", "It needs DMA"], answer: 1, why: "Only the drive knows where the head and sectors really are." },
    { q: "What's the risk of write-back caching on the drive?", options: ["Slower writes", "Data acknowledged as written can be lost if power fails before reaching the platter", "More seeks", "No risk"], answer: 1, why: "File systems need to know when data is truly durable." },
  ],
};
