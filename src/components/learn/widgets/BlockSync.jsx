import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";

const BLOCKS = 8;
const BLOCK_MB = 4;

function hashOf(content) {
  let h = 2166136261;
  for (let i = 0; i < content.length; i += 1) {
    h ^= content.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
}

const initialBlocks = () => Array.from({ length: BLOCKS }, (_, i) => ({ content: `block-${i}-v0` }));

export default function BlockSync() {
  const [blocks, setBlocks] = useState(initialBlocks);
  const [cloud, setCloud] = useState(() => new Set(initialBlocks().map((b) => hashOf(b.content))));
  const [synced, setSynced] = useState(() => initialBlocks().map((b) => hashOf(b.content)));
  const [uploading, setUploading] = useState([]);
  const [last, setLast] = useState(null);

  const hashes = blocks.map((b) => hashOf(b.content));
  const dirty = hashes.map((h, i) => h !== synced[i]);

  function edit(i) {
    setBlocks((bs) => bs.map((b, j) => (j === i ? { content: `${b.content}+edit${Date.now()}` } : b)));
  }

  function sync() {
    const changed = hashes.map((h, i) => ({ h, i })).filter(({ h, i }) => h !== synced[i]);
    const toSend = changed.filter(({ h }) => !cloud.has(h));
    setUploading(toSend.map(({ i }) => i));
    setTimeout(() => {
      setCloud((c) => new Set([...c, ...toSend.map(({ h }) => h)]));
      setSynced(hashes);
      setUploading([]);
      setLast({ kind: "sync", changed: changed.length, sent: toSend.length });
    }, 700);
  }

  function uploadCopy() {
    const toSend = hashes.filter((h) => !cloud.has(h));
    setLast({ kind: "copy", changed: BLOCKS, sent: toSend.length });
  }

  function reset() {
    const fresh = initialBlocks();
    setBlocks(fresh);
    setCloud(new Set(fresh.map((b) => hashOf(b.content))));
    setSynced(fresh.map((b) => hashOf(b.content)));
    setLast(null);
  }

  const dirtyCount = dirty.filter(Boolean).length;

  return (
    <WidgetFrame
      title="Block-level sync"
      tag="Simulation"
      hint={`A ${BLOCKS * BLOCK_MB} MB file is stored as ${BLOCKS} blocks of ${BLOCK_MB} MB, each named by the hash of its contents. Click blocks to edit them, then sync.`}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={sync} disabled={dirtyCount === 0 || uploading.length > 0}>
            Sync {dirtyCount ? `${dirtyCount} changed block${dirtyCount > 1 ? "s" : ""}` : ""}
          </button>
          <button type="button" className="btn btn-ghost" onClick={uploadCopy} disabled={dirtyCount > 0}>Upload a copy of the file</button>
          <button type="button" className="btn btn-text" onClick={reset}>Reset</button>
        </>
      }
    >
      <div className="sync-grid">
        <div>
          <span className="sync-label">Your device · design-spec.pdf</span>
          <div className="sync-blocks">
            {blocks.map((b, i) => (
              <motion.button
                type="button"
                key={i}
                className={`sync-block${dirty[i] ? " is-dirty" : ""}`}
                onClick={() => edit(i)}
                animate={uploading.includes(i) ? { y: [-0, -16, 0], scale: [1, 0.9, 1] } : { y: 0 }}
                transition={{ duration: 0.7 }}
                aria-label={`Block ${i + 1}, hash ${hashes[i]}${dirty[i] ? ", changed" : ""}. Click to edit.`}
              >
                <span className="sync-block-num">#{i + 1}</span>
                <code>{hashes[i]}</code>
              </motion.button>
            ))}
          </div>
        </div>
        <div className="sync-arrow" aria-hidden="true">
          <motion.span animate={uploading.length ? { x: [0, 12, 0], opacity: [0.4, 1, 0.4] } : { opacity: 0.4 }} transition={{ duration: 0.7, repeat: uploading.length ? Infinity : 0 }}>→</motion.span>
        </div>
        <div className="sync-cloud">
          <span className="sync-label">Block storage · {cloud.size} unique blocks</span>
          <div className="sync-cloud-chips">
            <AnimatePresence initial={false}>
              {[...cloud].slice(-12).map((h) => (
                <motion.code key={h} layout initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}>{h}</motion.code>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div className="sync-result" aria-live="polite">
        {last ? (
          <>
            <strong>
              {last.kind === "copy" ? "Copy uploaded" : "Synced"}: sent {last.sent * BLOCK_MB} MB of {BLOCKS * BLOCK_MB} MB
            </strong>
            <span>
              {last.kind === "copy"
                ? "Every block hash already exists in storage, so deduplication sends nothing. Only metadata is written."
                : `${last.changed} block${last.changed === 1 ? "" : "s"} changed; ${last.sent} had to be uploaded. A whole-file sync would have sent ${BLOCKS * BLOCK_MB} MB.`}
            </span>
          </>
        ) : (
          <span>Edit one or two blocks, then sync to see delta sync in action.</span>
        )}
      </div>
    </WidgetFrame>
  );
}
