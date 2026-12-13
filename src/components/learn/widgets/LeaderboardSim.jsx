import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";

const NAMES = ["aiko", "bram", "cleo", "diego", "esme", "farid", "gus", "hana", "ivo", "juno", "kai", "lena", "milo", "nia", "otto", "pia"];
const KEY = "leaderboard:2026-12";
const ME = "you";

function start() {
  const scores = { [ME]: 12 };
  NAMES.forEach((n, i) => {
    scores[n] = 30 - i * 2 + (i % 3);
  });
  return scores;
}

function ranked(scores) {
  return Object.entries(scores)
    .map(([user, score]) => ({ user, score }))
    .sort((a, b) => b.score - a.score || a.user.localeCompare(b.user));
}

export default function LeaderboardSim() {
  const [scores, setScores] = useState(start);
  const [log, setLog] = useState([]);
  const list = ranked(scores);
  const myIndex = list.findIndex((r) => r.user === ME);
  const top = list.slice(0, 10);
  const around = list.slice(Math.max(0, myIndex - 2), myIndex + 3);

  function win(user) {
    setScores((s) => ({ ...s, [user]: s[user] + 1 }));
    setLog((l) => [{ id: Date.now() + Math.random(), cmd: `ZINCRBY ${KEY} 1 ${user}` }, ...l].slice(0, 5));
  }

  function randomWins() {
    const picks = Array.from({ length: 5 }, () => NAMES[Math.floor(Math.random() * NAMES.length)]);
    setScores((s) => {
      const next = { ...s };
      picks.forEach((p) => {
        next[p] += 1;
      });
      return next;
    });
    setLog((l) => [...picks.map((p, i) => ({ id: Date.now() + i + Math.random(), cmd: `ZINCRBY ${KEY} 1 ${p}` })), ...l].slice(0, 5));
  }

  function query(cmd) {
    setLog((l) => [{ id: Date.now() + Math.random(), cmd, read: true }, ...l].slice(0, 5));
  }

  const row = (r, i) => (
    <motion.li key={r.user} layout transition={{ type: "spring", stiffness: 420, damping: 34 }} className={r.user === ME ? "is-me" : undefined}>
      <span className="lb-rank">{i + 1}</span>
      <span className="lb-user">{r.user}</span>
      <motion.span key={r.score} className="lb-score" initial={{ scale: 1.35 }} animate={{ scale: 1 }}>{r.score}</motion.span>
    </motion.li>
  );

  return (
    <WidgetFrame
      title="A sorted-set leaderboard"
      tag="Simulation"
      hint="Every won match is one atomic ZINCRBY on a sorted set. Ranks, the top 10 and the players around you are all O(log n) reads, with no table scan."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => win(ME)}>You win a match</button>
          <button type="button" className="btn btn-ghost" onClick={randomWins}>5 random matches</button>
          <button type="button" className="btn btn-text" onClick={() => { setScores(start()); setLog([]); }}>Reset month</button>
        </>
      }
    >
      <div className="lb-grid">
        <div className="lb-panel">
          <div className="lb-head">
            <strong>Top 10</strong>
            <button type="button" className="btn btn-text btn-sm" onClick={() => query(`ZREVRANGE ${KEY} 0 9 WITHSCORES`)}>show query</button>
          </div>
          <ol className="lb-list">{top.map((r) => row(r, list.indexOf(r)))}</ol>
        </div>
        <div className="lb-panel">
          <div className="lb-head">
            <strong>Around you</strong>
            <button type="button" className="btn btn-text btn-sm" onClick={() => query(`ZREVRANK ${KEY} ${ME}  →  ${myIndex}`)}>show query</button>
          </div>
          <ol className="lb-list">{around.map((r) => row(r, list.indexOf(r)))}</ol>
          <p className="lb-me">You are <strong>#{myIndex + 1}</strong> of {list.length} with {scores[ME]} points.</p>
        </div>
        <div className="lb-panel lb-log">
          <div className="lb-head"><strong>Redis commands</strong></div>
          <ul>
            <AnimatePresence initial={false}>
              {log.map((l) => (
                <motion.li key={l.id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={l.read ? "is-read" : undefined}>
                  <code>{l.cmd}</code>
                </motion.li>
              ))}
            </AnimatePresence>
            {log.length === 0 && <li className="lb-empty">Win a match to see the write.</li>}
          </ul>
        </div>
      </div>
    </WidgetFrame>
  );
}
