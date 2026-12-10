import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Segmented, formatNumber } from "./WidgetFrame.jsx";

const authors = {
  alice: { name: "Alice", followers: ["bob", "cara"], hidden: 0, tone: "blue" },
  star: { name: "Star", followers: ["bob", "dan"], hidden: 2_000_000, tone: "rose", celebrity: true },
};
const readers = {
  bob: { name: "Bob", follows: ["alice", "star"] },
  cara: { name: "Cara", follows: ["alice"] },
  dan: { name: "Dan", follows: ["star"] },
};

const usesPush = (mode, author) => mode === "push" || (mode === "hybrid" && !authors[author].celebrity);

const empty = () => ({ timelines: { alice: [], star: [] }, feeds: { bob: [], cara: [], dan: [] }, writes: 0, reads: 0, note: null, counter: 0 });

export default function FanoutSim() {
  const [mode, setMode] = useState("push");
  const [s, setS] = useState(empty);

  function post(authorId) {
    setS((prev) => {
      const author = authors[authorId];
      const id = prev.counter + 1;
      const item = { id, author: authorId, via: "push" };
      const timelines = { ...prev.timelines, [authorId]: [item, ...prev.timelines[authorId]] };
      const feeds = { ...prev.feeds };
      let writes = 1;
      let note;
      if (usesPush(mode, authorId)) {
        author.followers.forEach((r) => {
          feeds[r] = [item, ...feeds[r]];
        });
        writes += author.followers.length + author.hidden;
        note = `${author.name} posted. Fan-out on write: ${formatNumber(author.followers.length + author.hidden)} feed caches updated now.`;
      } else {
        note = `${author.name} posted. Stored once in ${author.name}'s timeline; followers will pull it when they read.`;
      }
      return { ...prev, counter: id, timelines, feeds, writes: prev.writes + writes, note };
    });
  }

  function open(readerId) {
    setS((prev) => {
      const reader = readers[readerId];
      const pullFrom = reader.follows.filter((a) => !usesPush(mode, a));
      const have = new Set(prev.feeds[readerId].map((p) => p.id));
      const pulled = pullFrom.flatMap((a) => prev.timelines[a]).filter((p) => !have.has(p.id)).map((p) => ({ ...p, via: "pull" }));
      const feed = [...pulled, ...prev.feeds[readerId]].sort((a, b) => b.id - a.id);
      const note = pullFrom.length
        ? `${reader.name} opened the feed: read ${pullFrom.length} timeline${pullFrom.length > 1 ? "s" : ""} and merged them on the spot.`
        : `${reader.name} opened the feed: one read of the precomputed cache.`;
      return { ...prev, feeds: { ...prev.feeds, [readerId]: feed }, reads: prev.reads + Math.max(1, pullFrom.length + (pullFrom.length < reader.follows.length ? 1 : 0)), note };
    });
  }

  function switchMode(next) {
    setMode(next);
    setS(empty());
  }

  return (
    <WidgetFrame
      title="Fan-out playground"
      tag="Simulation"
      hint="Star has two million more followers than the three readers shown. Post as each author, open feeds, and compare the work done at write time and at read time."
      actions={
        <Segmented
          label="Fan-out strategy"
          value={mode}
          onChange={switchMode}
          options={[
            { value: "push", label: "Fan-out on write" },
            { value: "pull", label: "Fan-out on read" },
            { value: "hybrid", label: "Hybrid" },
          ]}
        />
      }
    >
      <div className="fan-grid">
        <div className="fan-authors">
          {Object.entries(authors).map(([id, a]) => (
            <div className={`fan-author tone-${a.tone}`} key={id}>
              <div>
                <strong>{a.name}</strong>
                <span>{a.celebrity ? `${formatNumber(a.hidden + a.followers.length)} followers` : `${a.followers.length} followers`}</span>
              </div>
              <span className="fan-mode">{usesPush(mode, id) ? "push" : "pull"}</span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => post(id)}>Post</button>
            </div>
          ))}
          <div className="fan-metrics">
            <div className={s.writes > 1000 ? "is-hot" : undefined}>
              <span>Writes at post time</span>
              <motion.strong key={s.writes} initial={{ scale: 1.15 }} animate={{ scale: 1 }}>{formatNumber(s.writes)}</motion.strong>
            </div>
            <div>
              <span>Reads at feed time</span>
              <motion.strong key={s.reads} initial={{ scale: 1.15 }} animate={{ scale: 1 }}>{formatNumber(s.reads)}</motion.strong>
            </div>
          </div>
        </div>

        <div className="fan-readers">
          {Object.entries(readers).map(([id, r]) => (
            <div className="fan-reader" key={id}>
              <div className="fan-reader-top">
                <div>
                  <strong>{r.name}&apos;s feed</strong>
                  <span>follows {r.follows.map((a) => authors[a].name).join(" & ")}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => open(id)}>Open feed</button>
              </div>
              <ul>
                <AnimatePresence initial={false}>
                  {s.feeds[id].map((p) => (
                    <motion.li
                      key={p.id}
                      layout
                      className={`fan-post tone-${authors[p.author].tone} via-${p.via}`}
                      initial={{ opacity: 0, scale: 0.85, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <span>{authors[p.author].name} · post #{p.id}</span>
                      <small>{p.via === "push" ? "pushed" : "pulled"}</small>
                    </motion.li>
                  ))}
                </AnimatePresence>
                {s.feeds[id].length === 0 && <li className="fan-empty">Nothing here yet</li>}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="fan-note" aria-live="polite">{s.note ?? "Post as Alice or Star to begin."}</p>
    </WidgetFrame>
  );
}
