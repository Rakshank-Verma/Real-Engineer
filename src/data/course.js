// System design: chapters/system-design/
import scaleFromZero from "./chapters/system-design/01-scale-from-zero.js";
import estimation from "./chapters/system-design/02-estimation.js";
import framework from "./chapters/system-design/03-framework.js";
import rateLimiter from "./chapters/system-design/04-rate-limiter.js";
import consistentHashing from "./chapters/system-design/05-consistent-hashing.js";
import keyValueStore from "./chapters/system-design/06-key-value-store.js";
import uniqueId from "./chapters/system-design/07-unique-id.js";
import urlShortener from "./chapters/system-design/08-url-shortener.js";
import webCrawler from "./chapters/system-design/09-web-crawler.js";
import notificationSystem from "./chapters/system-design/10-notification-system.js";
import newsFeed from "./chapters/system-design/11-news-feed.js";
import chatSystem from "./chapters/system-design/12-chat-system.js";
import autocomplete from "./chapters/system-design/13-autocomplete.js";
import videoPlatform from "./chapters/system-design/14-video-platform.js";
import cloudStorage from "./chapters/system-design/15-cloud-storage.js";
import proximityService from "./chapters/system-design/16-proximity-service.js";
import nearbyFriends from "./chapters/system-design/17-nearby-friends.js";
import mapsService from "./chapters/system-design/18-maps-service.js";
import messageQueue from "./chapters/system-design/19-message-queue.js";
import metricsMonitoring from "./chapters/system-design/20-metrics-monitoring.js";
import adClickAggregation from "./chapters/system-design/21-ad-click-aggregation.js";
import hotelReservation from "./chapters/system-design/22-hotel-reservation.js";
import emailService from "./chapters/system-design/23-email-service.js";
import objectStorage from "./chapters/system-design/24-object-storage.js";
import leaderboard from "./chapters/system-design/25-leaderboard.js";
import paymentSystem from "./chapters/system-design/26-payment-system.js";
import digitalWallet from "./chapters/system-design/27-digital-wallet.js";
import stockExchange from "./chapters/system-design/28-stock-exchange.js";
import learningContinues from "./chapters/system-design/29-learning-continues.js";

// Networking: chapters/networking/
import howNetworksWork from "./chapters/networking/01-how-networks-work.js";
import ipRouting from "./chapters/networking/02-ip-routing.js";
import tcpUdp from "./chapters/networking/03-tcp-udp.js";
import dns from "./chapters/networking/04-dns.js";
import http from "./chapters/networking/05-http.js";
import tls from "./chapters/networking/06-tls.js";
import apiProtocols from "./chapters/networking/07-api-protocols.js";
import realTime from "./chapters/networking/08-real-time.js";
import loadBalancing from "./chapters/networking/09-load-balancing.js";
import proxiesCdns from "./chapters/networking/10-proxies-cdns.js";
import cloudNetworking from "./chapters/networking/11-cloud-networking.js";
import resilience from "./chapters/networking/12-resilience.js";
import typingUrl from "./chapters/networking/13-typing-a-url.js";

// Operating systems: chapters/operating-systems/
import osIntroduction from "./chapters/operating-systems/01-introduction.js";
import osProcesses from "./chapters/operating-systems/02-processes.js";
import osLimitedDirectExecution from "./chapters/operating-systems/03-limited-direct-execution.js";
import osCpuScheduling from "./chapters/operating-systems/04-cpu-scheduling.js";
import osMlfq from "./chapters/operating-systems/05-mlfq.js";
import osProportionalShare from "./chapters/operating-systems/06-proportional-share.js";
import osMultiprocessorScheduling from "./chapters/operating-systems/07-multiprocessor-scheduling.js";
import osAddressSpaces from "./chapters/operating-systems/08-address-spaces.js";
import osAddressTranslation from "./chapters/operating-systems/09-address-translation.js";
import osSegmentation from "./chapters/operating-systems/10-segmentation.js";
import osFreeSpace from "./chapters/operating-systems/11-free-space.js";
import osPaging from "./chapters/operating-systems/12-paging.js";
import osTlbs from "./chapters/operating-systems/13-tlbs.js";
import osSmallerPageTables from "./chapters/operating-systems/14-smaller-page-tables.js";
import osSwappingMechanisms from "./chapters/operating-systems/15-swapping-mechanisms.js";
import osSwappingPolicies from "./chapters/operating-systems/16-swapping-policies.js";
import osVaxVms from "./chapters/operating-systems/17-vax-vms.js";
import osThreads from "./chapters/operating-systems/18-threads.js";
import osLocks from "./chapters/operating-systems/19-locks.js";
import osLockBasedDataStructures from "./chapters/operating-systems/20-lock-based-data-structures.js";
import osConditionVariables from "./chapters/operating-systems/21-condition-variables.js";
import osSemaphores from "./chapters/operating-systems/22-semaphores.js";
import osConcurrencyBugs from "./chapters/operating-systems/23-concurrency-bugs.js";
import osEventBasedConcurrency from "./chapters/operating-systems/24-event-based-concurrency.js";
import osIoDevices from "./chapters/operating-systems/25-io-devices.js";
import osHardDisks from "./chapters/operating-systems/26-hard-disks.js";
import osRaid from "./chapters/operating-systems/27-raid.js";
import osFilesAndDirectories from "./chapters/operating-systems/28-files-and-directories.js";
import osFileSystemImplementation from "./chapters/operating-systems/29-file-system-implementation.js";
import osFfs from "./chapters/operating-systems/30-ffs.js";
import osCrashConsistency from "./chapters/operating-systems/31-crash-consistency.js";
import osLfs from "./chapters/operating-systems/32-lfs.js";
import osDataIntegrity from "./chapters/operating-systems/33-data-integrity.js";
import osDistributedSystems from "./chapters/operating-systems/34-distributed-systems.js";
import osNfs from "./chapters/operating-systems/35-nfs.js";
import osAfs from "./chapters/operating-systems/36-afs.js";

// Two separate tracks, each numbered on its own and served under its own path.
// System design follows the chapter order of System Design Interview, volumes 1 and 2;
// "The learning continues" closes it. Networking runs from packets to production.
// Lesson text is original.
const outline = [
  {
    id: "system-design",
    title: "System design",
    path: "/learn",
    kicker: "System design course",
    heading: ["Learn system design,", "one chapter at a time."],
    blurb: "from a single server to video platforms and file sync, then on to maps, data pipelines, object storage, payments and a stock exchange.",
    search: "Search: cache, queue, payments…",
    credit: {
      book: "System Design Interview: An Insider's Guide",
      detail: "volumes 1 and 2 (Alex Xu; volume 2 with Sahn Lam)",
    },
    modules: [
    {
      id: "foundations",
      category: "Foundations",
      title: "Think at scale",
      description: "Grow an architecture step by step, estimate like an engineer, and use a framework for any design problem.",
      tone: "blue",
      chapters: [scaleFromZero, estimation, framework],
    },
    {
      id: "building-blocks",
      category: "Building blocks",
      title: "Core distributed components",
      description: "The components every large system relies on: limits, partitioning, storage and identity.",
      tone: "violet",
      chapters: [rateLimiter, consistentHashing, keyValueStore, uniqueId],
    },
    {
      id: "web-scale",
      category: "Web-scale services",
      title: "Design internet products",
      description: "Apply the building blocks to familiar services: links, crawling, notifications and feeds.",
      tone: "green",
      chapters: [urlShortener, webCrawler, notificationSystem, newsFeed],
    },
    {
      id: "real-time-media",
      category: "Real-time & media",
      title: "Build rich experiences",
      description: "Real-time messaging, instant search, video at scale, and file sync across devices.",
      tone: "amber",
      chapters: [chatSystem, autocomplete, videoPlatform, cloudStorage],
    },
    {
      id: "location",
      category: "Location services",
      title: "Map the physical world",
      description: "Index places on a sphere, stream friends' locations in real time, and route across a planet-sized road graph.",
      tone: "rose",
      chapters: [proximityService, nearbyFriends, mapsService],
    },
    {
      id: "data-pipelines",
      category: "Data pipelines",
      title: "Move and measure data",
      description: "Build a durable log, collect and alert on billions of metrics, and aggregate click streams exactly once.",
      tone: "blue",
      chapters: [messageQueue, metricsMonitoring, adClickAggregation],
    },
    {
      id: "storage-products",
      category: "Storage & products",
      title: "Build dependable products",
      description: "Reservations that never double-book, mail at internet scale, an object store, and real-time rankings.",
      tone: "violet",
      chapters: [hotelReservation, emailService, objectStorage, leaderboard],
    },
    {
      id: "money-markets",
      category: "Money & markets",
      title: "Move money correctly",
      description: "Payments, wallets and an exchange: idempotency, reconciliation, event sourcing and microsecond matching.",
      tone: "green",
      chapters: [paymentSystem, digitalWallet, stockExchange],
    },
    {
      id: "next-steps",
      category: "Next steps",
      title: "Keep learning",
      description: "Connect the patterns from every chapter, find real-world case studies, and practise new problems.",
      tone: "amber",
      chapters: [learningContinues],
    },
    ],
  },
  {
    id: "networking",
    title: "Networking",
    path: "/networking",
    kicker: "Networking course",
    heading: ["Learn networking,", "from packets to production."],
    blurb: "from packets, IP and TCP to DNS, HTTP/3, TLS, load balancers, CDNs and cloud networking, written for senior-level interviews.",
    search: "Search: TCP, DNS, TLS, CDN…",
    credit: null,
    modules: [
    {
      id: "network-basics",
      category: "Networking basics",
      title: "How data crosses the internet",
      description: "Packets and layers, IP addressing and routing, TCP and UDP, and DNS: the foundations every networking answer rests on.",
      tone: "rose",
      chapters: [howNetworksWork, ipRouting, tcpUdp, dns],
    },
    {
      id: "web-protocols",
      category: "Web protocols",
      title: "Speak the web's languages",
      description: "HTTP from 1.1 to HTTP/3, TLS and HTTPS, REST, gRPC and GraphQL, and real-time push with SSE, WebSockets and WebRTC.",
      tone: "blue",
      chapters: [http, tls, apiProtocols, realTime],
    },
    {
      id: "network-scale",
      category: "Networking at scale",
      title: "Run networks in production",
      description: "Load balancing, proxies and CDNs, cloud and data-centre networking, resilience and debugging, and the classic “type a URL” capstone.",
      tone: "violet",
      chapters: [loadBalancing, proxiesCdns, cloudNetworking, resilience, typingUrl],
    },
    ],
  },
  {
    id: "operating-systems",
    title: "Operating systems",
    path: "/os",
    kicker: "Operating systems course",
    heading: ["Learn operating systems,", "one piece at a time."],
    blurb: "from processes and scheduling to virtual memory, threads and locks, disks, file systems and crash consistency, organised around three easy pieces: virtualization, concurrency and persistence.",
    search: "Search: paging, locks, scheduling…",
    credit: {
      book: "Operating Systems: Three Easy Pieces",
      detail: "by Remzi H. Arpaci-Dusseau and Andrea C. Arpaci-Dusseau",
    },
    modules: [
    {
      id: "os-big-picture",
      category: "The big picture",
      title: "What an operating system does",
      description: "Virtualization, concurrency and persistence: the three ideas that organise everything an OS does, and the goals it balances.",
      tone: "blue",
      chapters: [osIntroduction],
    },
    {
      id: "cpu-virtualization",
      category: "CPU virtualization",
      title: "Share one CPU among many programs",
      description: "Processes and fork/exec, limited direct execution and context switches, and scheduling from FIFO and round robin to MLFQ, CFS and multicore.",
      tone: "violet",
      chapters: [osProcesses, osLimitedDirectExecution, osCpuScheduling, osMlfq, osProportionalShare, osMultiprocessorScheduling],
    },
    {
      id: "memory-virtualization",
      category: "Memory virtualization",
      title: "Give every process its own memory",
      description: "Address spaces and malloc, base-and-bounds translation, segmentation, and how allocators manage free space.",
      tone: "green",
      chapters: [osAddressSpaces, osAddressTranslation, osSegmentation, osFreeSpace],
    },
    {
      id: "paging-swapping",
      category: "Paging and swapping",
      title: "Make virtual memory fast and big",
      description: "Pages and page tables, TLBs, multi-level tables, page faults and swap, replacement policies, and the VAX/VMS case study.",
      tone: "amber",
      chapters: [osPaging, osTlbs, osSmallerPageTables, osSwappingMechanisms, osSwappingPolicies, osVaxVms],
    },
    {
      id: "concurrency",
      category: "Concurrency",
      title: "Get correct results from many threads",
      description: "Threads and race conditions, locks from test-and-set to futexes, concurrent data structures, condition variables, semaphores, deadlock and event loops.",
      tone: "rose",
      chapters: [osThreads, osLocks, osLockBasedDataStructures, osConditionVariables, osSemaphores, osConcurrencyBugs, osEventBasedConcurrency],
    },
    {
      id: "devices-disks",
      category: "Devices and disks",
      title: "Talk to hardware that remembers",
      description: "Polling, interrupts and DMA, the mechanics and scheduling of hard disks, and RAID striping, mirroring and parity.",
      tone: "blue",
      chapters: [osIoDevices, osHardDisks, osRaid],
    },
    {
      id: "file-systems",
      category: "File systems",
      title: "Store files reliably and fast",
      description: "The file API, inodes and directories, FFS locality, crash consistency with journaling, log-structured file systems and checksums.",
      tone: "violet",
      chapters: [osFilesAndDirectories, osFileSystemImplementation, osFfs, osCrashConsistency, osLfs, osDataIntegrity],
    },
    {
      id: "distribution",
      category: "Distribution",
      title: "Share files across machines",
      description: "Reliable messaging and RPC, then two classic distributed file systems: stateless NFS and callback-based AFS.",
      tone: "green",
      chapters: [osDistributedSystems, osNfs, osAfs],
    },
    ],
  },
];

// Modules and chapters are numbered by their position within their own track.
export const tracks = outline.map((track) => {
  let chapterNumber = 0;
  const modules = track.modules.map((module, index) => ({
    ...module,
    number: String(index + 1).padStart(2, "0"),
    trackId: track.id,
    chapters: module.chapters.map((chapter) => ({
      ...chapter,
      number: ++chapterNumber,
      moduleId: module.id,
      trackId: track.id,
      tone: module.tone,
      path: `${track.path}/${chapter.id}`,
    })),
  }));
  const chapters = modules.flatMap((module) => module.chapters);
  return {
    ...track,
    modules,
    chapters,
    totalMinutes: chapters.reduce((sum, c) => sum + c.minutes, 0),
  };
});

export function getTrack(id) {
  return tracks.find((t) => t.id === id) ?? null;
}

// Looks a chapter up in every track; prev and next stay inside the chapter's own track.
export function getChapter(id) {
  for (const track of tracks) {
    const index = track.chapters.findIndex((c) => c.id === id);
    if (index === -1) continue;
    const chapter = track.chapters[index];
    return {
      chapter,
      track,
      module: track.modules.find((m) => m.id === chapter.moduleId),
      prev: track.chapters[index - 1] ?? null,
      next: track.chapters[index + 1] ?? null,
      index,
    };
  }
  return null;
}
