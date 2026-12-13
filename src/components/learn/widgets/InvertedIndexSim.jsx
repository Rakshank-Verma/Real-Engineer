import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";

const MAILBOX = [
  { id: 1, from: "Priya", subject: "Flight itinerary for Lisbon", body: "Your flight to Lisbon departs Friday. Boarding pass attached.", folder: "Inbox" },
  { id: 2, from: "Bank", subject: "Your monthly statement", body: "The statement for your account is ready to view.", folder: "Inbox" },
  { id: 3, from: "Tom", subject: "Dinner on Friday?", body: "Are you free for dinner Friday? The new Lisbon place downtown.", folder: "Inbox" },
  { id: 4, from: "Hotel", subject: "Booking confirmed in Lisbon", body: "Your hotel booking is confirmed. Check-in from 3 pm.", folder: "Travel" },
  { id: 5, from: "Priya", subject: "Re: invoice", body: "Attached is the invoice for March. Payment due Friday.", folder: "Inbox" },
  { id: 6, from: "Team", subject: "Sprint planning notes", body: "Notes from planning are attached. Demo is on Friday.", folder: "Work" },
  { id: 7, from: "Airline", subject: "Check in for your flight", body: "Online check-in for your flight is now open.", folder: "Travel" },
  { id: 8, from: "Tom", subject: "Photos from the trip", body: "Uploaded the photos from our trip. Lisbon was great!", folder: "Inbox" },
];

const STOP = new Set(["the", "a", "an", "is", "for", "to", "your", "you", "of", "on", "in", "from", "are", "our", "and", "re", "now", "was", "be", "it"]);

function tokens(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g)?.filter((t) => t.length > 1 && !STOP.has(t)) ?? [];
}

function buildIndex() {
  const index = new Map();
  for (const mail of MAILBOX) {
    for (const t of new Set(tokens(`${mail.from} ${mail.subject} ${mail.body}`))) {
      if (!index.has(t)) index.set(t, []);
      index.get(t).push(mail.id);
    }
  }
  return index;
}

export default function InvertedIndexSim() {
  const index = useMemo(buildIndex, []);
  const [query, setQuery] = useState("lisbon friday");
  const terms = [...new Set(tokens(query))];
  const postings = terms.map((t) => ({ term: t, ids: index.get(t) ?? [] }));
  // AND semantics: intersect the posting lists, starting from the shortest.
  const sorted = [...postings].sort((a, b) => a.ids.length - b.ids.length);
  const hits = sorted.length ? sorted.reduce((acc, p) => acc.filter((id) => p.ids.includes(id)), sorted[0].ids) : [];

  return (
    <WidgetFrame
      title="Searching a mailbox with an inverted index"
      tag="Simulation"
      hint="Every word maps to the list of emails that contain it. A search looks up each word and intersects the lists instead of scanning every email."
    >
      <label className="ii-search">
        <span>Search mail</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="try: flight, invoice friday, tom photos" />
      </label>
      <div className="ii-chips" aria-label="Example searches">
        {["flight", "invoice friday", "tom lisbon", "attached", "booking"].map((q) => (
          <button type="button" key={q} className="chip" onClick={() => setQuery(q)}>{q}</button>
        ))}
      </div>
      <div className="ii-grid">
        <div className="ii-index">
          <span className="ii-title">Posting lists ({index.size} words indexed)</span>
          {postings.length === 0 && <p className="ii-empty">Type a word to look it up.</p>}
          {postings.map((p) => (
            <div className="ii-posting" key={p.term}>
              <code>{p.term}</code>
              <span>→</span>
              <span className="ii-ids">
                {p.ids.length ? p.ids.map((id) => <span key={id} className={hits.includes(id) ? "is-hit" : undefined}>#{id}</span>) : <em>no emails</em>}
              </span>
            </div>
          ))}
          {postings.length > 1 && (
            <div className="ii-posting is-result">
              <code>AND</code>
              <span>→</span>
              <span className="ii-ids">{hits.length ? hits.map((id) => <span key={id} className="is-hit">#{id}</span>) : <em>no match</em>}</span>
            </div>
          )}
        </div>
        <ul className="ii-mails">
          {MAILBOX.map((m) => {
            const hit = hits.includes(m.id);
            return (
              <motion.li key={m.id} className={hit ? "is-hit" : undefined} animate={{ opacity: terms.length && !hit ? 0.4 : 1 }}>
                <span className="ii-id">#{m.id}</span>
                <div>
                  <strong>{m.subject}</strong>
                  <small>{m.from} · {m.folder}</small>
                </div>
              </motion.li>
            );
          })}
        </ul>
      </div>
      <p className="ii-note">
        Each user's mailbox gets its own small index, so search never touches anyone else's mail. The hard part at scale is
        keeping the index in step with a firehose of new, moved and deleted emails.
      </p>
    </WidgetFrame>
  );
}
