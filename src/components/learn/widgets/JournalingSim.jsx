import { useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// Appending one block to a file needs three writes: the data block (Db), the inode (I)
// and the data bitmap (B). Crash after any write and see what recovery finds.
const MODES = {
  none: {
    label: "No journal (fsck)",
    writes: [
      { id: "Db", where: "data", text: "Write the new data block" },
      { id: "I", where: "inode", text: "Write the inode (points to the block, new size)" },
      { id: "B", where: "bitmap", text: "Write the bitmap (block marked used)" },
    ],
  },
  data: {
    label: "Data journaling",
    writes: [
      { id: "TxB", where: "journal", text: "Journal: transaction begin" },
      { id: "I", where: "journal", text: "Journal: inode" },
      { id: "B", where: "journal", text: "Journal: bitmap" },
      { id: "Db", where: "journal", text: "Journal: data block" },
      { id: "TxE", where: "journal", text: "Journal: commit (transaction end)" },
      { id: "I", where: "inode", text: "Checkpoint: inode to its home" },
      { id: "B", where: "bitmap", text: "Checkpoint: bitmap to its home" },
      { id: "Db", where: "data", text: "Checkpoint: data block to its home" },
      { id: "free", where: "journal", text: "Free the transaction in the journal" },
    ],
  },
  ordered: {
    label: "Ordered (metadata) journaling",
    writes: [
      { id: "Db", where: "data", text: "Write the data block to its home first" },
      { id: "TxB", where: "journal", text: "Journal: transaction begin" },
      { id: "I", where: "journal", text: "Journal: inode" },
      { id: "B", where: "journal", text: "Journal: bitmap" },
      { id: "TxE", where: "journal", text: "Journal: commit (transaction end)" },
      { id: "I", where: "inode", text: "Checkpoint: inode to its home" },
      { id: "B", where: "bitmap", text: "Checkpoint: bitmap to its home" },
      { id: "free", where: "journal", text: "Free the transaction in the journal" },
    ],
  },
};

function outcome(mode, done) {
  const w = MODES[mode].writes.slice(0, done);
  const home = (id) => w.some((x) => x.id === id && x.where !== "journal");
  const committed = w.some((x) => x.id === "TxE");
  if (done === 0) return { ok: true, text: "Nothing was written. The file is unchanged, as if the append never happened." };
  if (mode === "none") {
    const [db, i, b] = [home("Db"), home("I"), home("B")];
    if (db && i && b) return { ok: true, text: "All three writes made it. The append is complete." };
    if (db && !i && !b) return { ok: true, text: "Only the data block was written, but nothing points to it. The update is lost, yet the file system is consistent." };
    if (db && i && !b) return { ok: false, text: "The inode points to the block but the bitmap says it's free. Another file could be given the same block later. fsck must scan the whole disk to find and fix this." };
    return { ok: false, text: "Inconsistent." };
  }
  if (!committed) return { ok: true, text: "Crash before the commit block: recovery sees an incomplete transaction and ignores it. The append is lost, but everything is consistent." };
  if (w[w.length - 1].id === "free") return { ok: true, text: "Checkpoint finished and the journal space was reclaimed. Fully done." };
  if (mode === "ordered" && !home("Db")) return { ok: false, text: "Impossible here: ordered mode writes the data first." };
  return { ok: true, text: "The transaction is committed. On reboot, recovery replays the journal and rewrites the blocks to their homes (redo logging). Replaying twice is harmless." };
}

export default function JournalingSim() {
  const [mode, setMode] = useState("ordered");
  const writes = MODES[mode].writes;
  const [done, setDone] = useState(writes.length);
  const result = outcome(mode, done);
  const choose = (m) => {
    setMode(m);
    setDone(MODES[m].writes.length);
  };

  return (
    <WidgetFrame
      title="Crash consistency"
      tag="Try it"
      hint="Appending a block to a file means updating three on-disk structures, and the disk only writes one block at a time. Drag the crash point and see what the file system looks like after a reboot."
    >
      <div className="net-toolbar">
        <Segmented label="Method" options={Object.entries(MODES).map(([value, m]) => ({ value, label: m.label }))} value={mode} onChange={choose} />
      </div>
      <div className="net-controls">
        <Slider label="Power fails after" min={0} max={writes.length} value={done} onChange={setDone} format={(v) => (v === writes.length ? "all writes (no crash)" : `${v} of ${writes.length} writes`)} />
      </div>
      <ol className="jr-writes">
        {writes.map((w, i) => (
          <li key={i} className={`${i < done ? "is-done" : "is-lost"} is-${w.where}`}>
            <span className="jr-id">{w.id}</span>
            <span>{w.text}</span>
            {i === done - 1 && done < writes.length && <em className="jr-crash">⚡ crash here</em>}
          </li>
        ))}
      </ol>
      <p className={`net-verdict${result.ok ? " is-yes" : " is-no"}`} role="status">{result.text}</p>
      <p className="net-note">
        {mode === "none"
          ? "Without a journal, any order of these three writes has crash points that leave the disk inconsistent, and repairing it means reading every inode and bitmap. That takes hours on a big disk."
          : mode === "data"
            ? "Data journaling writes everything twice (journal, then home), which roughly halves write bandwidth for large writes."
            : "Ordered mode journals only metadata and writes data first, so metadata never points at garbage. Linux ext3/ext4 use this by default."}
      </p>
    </WidgetFrame>
  );
}
