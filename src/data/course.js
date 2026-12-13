import scaleFromZero from "./chapters/01-scale-from-zero.js";
import estimation from "./chapters/02-estimation.js";
import framework from "./chapters/03-framework.js";
import rateLimiter from "./chapters/04-rate-limiter.js";
import consistentHashing from "./chapters/05-consistent-hashing.js";
import keyValueStore from "./chapters/06-key-value-store.js";
import uniqueId from "./chapters/07-unique-id.js";
import urlShortener from "./chapters/08-url-shortener.js";
import webCrawler from "./chapters/09-web-crawler.js";
import notificationSystem from "./chapters/10-notification-system.js";
import newsFeed from "./chapters/11-news-feed.js";
import chatSystem from "./chapters/12-chat-system.js";
import autocomplete from "./chapters/13-autocomplete.js";
import videoPlatform from "./chapters/14-video-platform.js";
import cloudStorage from "./chapters/15-cloud-storage.js";
import learningContinues from "./chapters/16-learning-continues.js";

import proximityService from "./chapters/v2/01-proximity-service.js";
import nearbyFriends from "./chapters/v2/02-nearby-friends.js";
import mapsService from "./chapters/v2/03-maps-service.js";
import messageQueue from "./chapters/v2/04-message-queue.js";
import metricsMonitoring from "./chapters/v2/05-metrics-monitoring.js";
import adClickAggregation from "./chapters/v2/06-ad-click-aggregation.js";
import hotelReservation from "./chapters/v2/07-hotel-reservation.js";
import emailService from "./chapters/v2/08-email-service.js";
import objectStorage from "./chapters/v2/09-object-storage.js";
import leaderboard from "./chapters/v2/10-leaderboard.js";
import paymentSystem from "./chapters/v2/11-payment-system.js";
import digitalWallet from "./chapters/v2/12-digital-wallet.js";
import stockExchange from "./chapters/v2/13-stock-exchange.js";

// One continuous course: the chapter order of System Design Interview, volumes 1 and 2,
// grouped into modules and numbered 1…N. "The learning continues" closes the course.
// Lesson text is original.
const outline = [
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
];

// Modules and chapters are numbered by their position in the outline.
let chapterNumber = 0;
export const modules = outline.map((module, index) => ({
  ...module,
  number: String(index + 1).padStart(2, "0"),
  chapters: module.chapters.map((chapter) => ({
    ...chapter,
    number: ++chapterNumber,
    moduleId: module.id,
    tone: module.tone,
  })),
}));

export const chapters = modules.flatMap((module) => module.chapters);

export const totalMinutes = chapters.reduce((sum, c) => sum + c.minutes, 0);

export function getChapter(id) {
  const index = chapters.findIndex((c) => c.id === id);
  if (index === -1) return null;
  const chapter = chapters[index];
  return {
    chapter,
    module: modules.find((m) => m.id === chapter.moduleId),
    prev: chapters[index - 1] ?? null,
    next: chapters[index + 1] ?? null,
    index,
  };
}
