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

// The curriculum follows the chapter order of System Design Interview (Vol. 1),
// grouped into four modules. Lesson text is original.
export const modules = [
  {
    id: "foundations",
    number: "01",
    category: "Foundations",
    title: "Think at scale",
    description: "Grow an architecture step by step, estimate like an engineer, and use a framework for any design problem.",
    tone: "blue",
    chapters: [scaleFromZero, estimation, framework],
  },
  {
    id: "building-blocks",
    number: "02",
    category: "Building blocks",
    title: "Core distributed components",
    description: "The components every large system relies on: limits, partitioning, storage and identity.",
    tone: "violet",
    chapters: [rateLimiter, consistentHashing, keyValueStore, uniqueId],
  },
  {
    id: "web-scale",
    number: "03",
    category: "Web-scale services",
    title: "Design internet products",
    description: "Apply the building blocks to familiar services: links, crawling, notifications and feeds.",
    tone: "green",
    chapters: [urlShortener, webCrawler, notificationSystem, newsFeed],
  },
  {
    id: "real-time-media",
    number: "04",
    category: "Real-time & media",
    title: "Build rich experiences",
    description: "Real-time messaging, instant search, video at scale, and file sync across devices.",
    tone: "amber",
    chapters: [chatSystem, autocomplete, videoPlatform, cloudStorage, learningContinues],
  },
];

export const chapters = modules.flatMap((module) =>
  module.chapters.map((chapter) => ({ ...chapter, moduleId: module.id, tone: module.tone })),
);

export const totalMinutes = chapters.reduce((sum, c) => sum + c.minutes, 0);

export function getChapter(id) {
  const index = chapters.findIndex((c) => c.id === id);
  if (index === -1) return null;
  return {
    chapter: chapters[index],
    module: modules.find((m) => m.id === chapters[index].moduleId),
    prev: chapters[index - 1] ?? null,
    next: chapters[index + 1] ?? null,
    index,
  };
}
