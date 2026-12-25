export default {
  id: "distributed-systems-intro",
  number: 34,
  title: "Introduction to distributed systems",
  short: "Messages, RPC & failure",
  summary:
    "Once a system spans machines, components fail independently and messages get lost. Learn why networks are unreliable, how acknowledgements, timeouts, retries and sequence numbers build reliable communication, why distributed shared memory failed, and how remote procedure calls (RPC) work, from stubs to at-most-once semantics.",
  minutes: 11,
  objectives: [
    "Explain why failure is the central problem in distributed systems, and why packets get lost",
    "Build reliable messaging from acks, timeouts, retries and sequence numbers",
    "Explain why distributed shared memory didn't work out",
    "Describe RPC: stubs, marshalling, run-time libraries, and the end-to-end argument",
  ],
  walkthrough: {
    title: "A reliable request over an unreliable network",
    diagram: {
      width: 900,
      height: 360,
      nodes: [
        { id: "client", label: "Client", sub: "seq 42, timer started", kind: "client", x: 120, y: 180,
          info: "Sends a message tagged with a sequence number and starts a timer." },
        { id: "net", label: "Network", sub: "may drop, delay, duplicate", kind: "external", x: 440, y: 180,
          info: "Packets are lost when buffers overflow in routers or end hosts, or corrupted by bit flips (detected with checksums)." },
        { id: "server", label: "Server", sub: "remembers last seq seen", kind: "server", x: 760, y: 180,
          info: "If it receives seq 42 twice (because an ack was lost and the client retried), it acks again but doesn't process the message twice." },
      ],
      edges: [
        ["client", "net", { label: "msg 42" }],
        ["net", "server"],
        ["server", "client", { label: "ack 42", dashed: true }],
      ],
      steps: [
        { title: "Send with a sequence number", text: "The client sends message 42 and starts a timer.", add: ["client", "net"], focus: ["client"], flows: ["client>net"] },
        { title: "The ack is lost", text: "The server processes the message and acks, but the ack is dropped. The client's timer fires.", add: ["server"], focus: ["net"], flows: ["net>server"] },
        { title: "Retry; detect the duplicate", text: "The client resends 42. The server sees a sequence number it already handled, acks again, and doesn't run it twice. Delivered exactly once.", focus: ["server"], flows: ["client>net", "net>server", "server>client"] },
      ],
    },
  },
  sections: [
    {
      id: "failure",
      title: "Failure is the central problem",
      kicker: "Building reliable systems from unreliable parts",
      blocks: [
        { type: "p", text: "Distributed systems are everywhere: every web service runs on many machines. They promise availability and scale, but machines, disks, networks and software all fail independently. The goal is to build a system that **appears to never fail** even though its components do." },
        { type: "p", text: "Performance and security matter too: networks are slow compared with local memory, so minimising messages matters, and communication must be authenticated and encrypted. But first, communication itself is unreliable." },
        { type: "list", items: [
          "**Bit corruption** from electrical issues; detected with **checksums**.",
          "**Packet loss** from overflowing buffers in routers, switches and end hosts. Even with perfect links, a buffer that's full has to drop something.",
        ] },
      ],
    },
    {
      id: "reliable",
      title: "Reliable communication",
      kicker: "Acks, timeouts, sequence numbers",
      blocks: [
        { type: "p", text: "Some applications handle loss themselves and use unreliable messaging like **UDP**. Most want a reliable layer. Build it step by step:" },
        { type: "steps", items: [
          { title: "Acknowledgement", text: "The receiver replies with a short ack when it gets a message, so the sender knows it arrived." },
          { title: "Timeout and retry", text: "The sender keeps a copy and sets a timer. No ack before it fires? Send again. Use **exponential backoff** so retries don't overwhelm a struggling receiver." },
          { title: "Sequence numbers", text: "If the ack, not the message, was lost, the retry creates a duplicate. Each message carries a sequence number; the receiver remembers the highest one it has processed, acks duplicates, but doesn't deliver them again." },
        ] },
        { type: "p", text: "That's essentially what **TCP** does, plus flow control, congestion control and more. The result is reliable, in-order, exactly-once delivery to the application, as long as the machines stay up." },
      ],
    },
    {
      id: "dsm",
      title: "Distributed shared memory",
      kicker: "An abstraction that didn't stick",
      blocks: [
        { type: "p", text: "One idea was to make multiple machines share one virtual address space, using the page-fault mechanism to fetch pages from other machines. **Distributed shared memory (DSM)** was elegant but impractical: if one machine fails, parts of every program's address space vanish, and since any load could become a network round trip, performance was unpredictable. Programmers had to work hard to avoid remote accesses, which defeated the point." },
      ],
    },
    {
      id: "rpc",
      title: "Remote procedure call",
      kicker: "Making a remote call look local",
      blocks: [
        { type: "p", text: "**RPC** makes executing code on a remote machine as simple as calling a local function. It has two parts: a **stub generator** and a **run-time library**." },
        { type: "list", items: [
          "**Client stub:** created from an interface definition. It **marshals** (serialises) the function identifier and arguments into a message, sends it, waits for the reply, **unmarshals** the return value, and returns it to the caller.",
          "**Server stub:** unmarshals the request, calls the real function, marshals the result, and replies. Servers are often multi-threaded (a thread pool) to handle many calls at once.",
          "**Run-time library:** handles naming (finding the server: hostname and port), the transport, and reliability. Many RPC systems run over UDP and implement their own acks and retries, since TCP's extra messages would add overhead.",
        ] },
        { type: "terms", items: [
          { term: "Long-running calls", def: "The client can't tell a slow server from a dead one. The server can send an explicit ack, and the client periodically asks if it's still working." },
          { term: "Large arguments", def: "Fragmented into packets and reassembled by the RPC layer." },
          { term: "Byte ordering", def: "Machines may be big- or little-endian; formats like XDR, Protocol Buffers or JSON define one representation." },
          { term: "Asynchronous RPC", def: "The client issues the call and continues working, collecting the result later." },
        ] },
        { type: "insight", tone: "warn", text: "**The end-to-end argument:** reliability features in a lower layer (like TCP's checksums) can't guarantee end-to-end correctness, because data can be corrupted elsewhere (in memory, on disk, by a buggy program). The final check belongs at the endpoints. Lower-layer features are still useful for performance." },
        { type: "insight", tone: "interview", text: "gRPC, Thrift and Java RMI are direct descendants of this design. When discussing RPC in an interview, cover idempotency (retries may execute a call twice unless the server deduplicates), timeouts and deadlines, and that a remote call can fail in ways a local call never does." },
      ],
    },
  ],
  takeaways: [
    "Distributed systems must work despite independent failures of machines and networks.",
    "Packets are lost when buffers overflow; checksums detect corruption.",
    "Acks, timeouts with retries, and sequence numbers give reliable, exactly-once delivery.",
    "Distributed shared memory failed because partial failure and unpredictable remote access were too hard to handle.",
    "RPC uses generated stubs to marshal calls and a run-time library for naming, transport and reliability.",
  ],
  quiz: [
    { q: "What's the most common cause of packet loss?", options: ["Cosmic rays", "Buffer overflow in routers, switches or end hosts", "Bad cables only", "Encryption"], answer: 1, why: "When packets arrive faster than they can be processed, some must be dropped." },
    { q: "Why are sequence numbers needed in addition to acks and retries?", options: ["To encrypt messages", "To detect duplicates created when an ack is lost and the sender retries", "To order threads", "To compress data"], answer: 1, why: "The receiver can ack a duplicate without delivering it twice." },
    { q: "Why did distributed shared memory fail to catch on?", options: ["It was too fast", "Machine failures removed parts of the address space, and remote accesses made performance unpredictable", "It needed special hardware", "It was patented"], answer: 1, why: "Partial failure and performance were too hard to handle transparently." },
    { q: "What does a client stub do?", options: ["Runs the function", "Marshals the arguments into a message, sends it, waits, and unmarshals the result", "Manages the network card", "Schedules threads"], answer: 1, why: "It makes a remote call look like a local one." },
    { q: "Why do some RPC systems use UDP and add their own reliability?", options: ["UDP is more secure", "To avoid TCP's extra overhead for request-reply traffic", "TCP can't carry RPC", "UDP has larger packets"], answer: 1, why: "The RPC reply can serve as the acknowledgement." },
    { q: "What does the end-to-end argument say?", options: ["Encrypt everything", "Correctness checks must ultimately be done at the endpoints; lower layers can only help performance", "Use TCP always", "Minimise hops"], answer: 1, why: "Corruption can happen outside the network layer." },
    { q: "Why must retried RPCs be designed carefully?", options: ["They're slow", "A call may execute twice if the reply was lost, so operations should be idempotent or deduplicated", "They use more memory", "They can't time out"], answer: 1, why: "At-least-once delivery can repeat side effects." },
  ],
};
