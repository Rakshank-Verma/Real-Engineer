import { useSyncExternalStore } from "react";

const KEY = "real-engineer-progress";
const EMPTY = { completed: {}, visited: {}, quiz: {}, lastVisited: null };
const listeners = new Set();

function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw);
    return { ...EMPTY, ...parsed };
  } catch {
    return EMPTY;
  }
}

let state = typeof window === "undefined" ? EMPTY : load();

function commit(next) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Progress is still kept in memory for this visit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const progressActions = {
  visit(id) {
    if (state.lastVisited === id && state.visited[id]) return;
    commit({ ...state, lastVisited: id, visited: { ...state.visited, [id]: Date.now() } });
  },
  setComplete(id, done) {
    const completed = { ...state.completed };
    if (done) completed[id] = Date.now();
    else delete completed[id];
    commit({ ...state, completed });
  },
  recordQuiz(id, score, total) {
    const previous = state.quiz[id];
    const best = previous ? Math.max(previous.best ?? previous.score, score) : score;
    commit({ ...state, quiz: { ...state.quiz, [id]: { score, total, best } } });
  },
  reset() {
    commit(EMPTY);
  },
};

export default function useProgress() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

export function chapterStatus(progress, id) {
  if (progress.completed[id]) return "complete";
  if (progress.visited[id]) return "in-progress";
  return "not-started";
}
