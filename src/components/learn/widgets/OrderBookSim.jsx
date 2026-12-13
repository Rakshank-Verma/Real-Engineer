import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

const tick = (p) => Math.round(p * 100) / 100;

function initialBook() {
  let id = 0;
  const o = (side, price, qty) => ({ id: ++id, side, price, qty });
  return {
    nextId: 100,
    asks: [o("sell", 100.1, 50), o("sell", 100.1, 30), o("sell", 100.2, 80), o("sell", 100.3, 40), o("sell", 100.5, 120)],
    bids: [o("buy", 100.0, 60), o("buy", 99.9, 30), o("buy", 99.9, 45), o("buy", 99.8, 100), o("buy", 99.6, 70)],
  };
}

// Price-time priority: best price first, then the oldest order at that price (lower id).
const sortAsks = (a) => [...a].sort((x, y) => x.price - y.price || x.id - y.id);
const sortBids = (b) => [...b].sort((x, y) => y.price - x.price || x.id - y.id);

function match(book, order) {
  const buy = order.side === "buy";
  let resting = buy ? sortAsks(book.asks) : sortBids(book.bids);
  let remaining = order.qty;
  const fills = [];
  const crosses = (r) => order.type === "market" || (buy ? r.price <= order.price : r.price >= order.price);
  while (remaining > 0 && resting.length && crosses(resting[0])) {
    const top = resting[0];
    const qty = Math.min(remaining, top.qty);
    fills.push({ price: top.price, qty, against: top.id });
    remaining -= qty;
    resting = top.qty === qty ? resting.slice(1) : [{ ...top, qty: top.qty - qty }, ...resting.slice(1)];
  }
  const next = { ...book, nextId: book.nextId + 1 };
  if (buy) next.asks = resting;
  else next.bids = resting;
  // A limit order's unfilled remainder rests on the book; a market order's remainder is cancelled.
  if (remaining > 0 && order.type === "limit") {
    const rest = { id: book.nextId, side: order.side, price: order.price, qty: remaining, mine: true };
    if (buy) next.bids = [...next.bids, rest];
    else next.asks = [...next.asks, rest];
  }
  return { book: next, fills, remaining };
}

function levels(orders) {
  const map = new Map();
  orders.forEach((o) => {
    const l = map.get(o.price) ?? { price: o.price, qty: 0, orders: [] };
    l.qty += o.qty;
    l.orders.push(o);
    map.set(o.price, l);
  });
  return [...map.values()];
}

export default function OrderBookSim() {
  const [book, setBook] = useState(initialBook);
  const [side, setSide] = useState("buy");
  const [type, setType] = useState("limit");
  const [price, setPrice] = useState(100.1);
  const [qty, setQty] = useState(60);
  const [trades, setTrades] = useState([]);
  const [summary, setSummary] = useState(null);

  const asks = levels(sortAsks(book.asks));
  const bids = levels(sortBids(book.bids));
  const maxQty = Math.max(1, ...asks.map((l) => l.qty), ...bids.map((l) => l.qty));
  const spread = asks.length && bids.length ? tick(asks[0].price - bids[0].price) : null;

  function submit() {
    const order = { side, type, price: tick(price), qty: Math.max(1, Math.round(qty)) };
    const { book: next, fills, remaining } = match(book, order);
    setBook(next);
    if (fills.length) {
      setTrades((t) => [...fills.map((f, i) => ({ ...f, id: `${next.nextId}-${i}`, side })), ...t].slice(0, 8));
    }
    const filled = order.qty - remaining;
    const avg = filled ? fills.reduce((s, f) => s + f.price * f.qty, 0) / filled : 0;
    setSummary(
      filled === 0
        ? type === "market"
          ? "Market order cancelled: nothing on the other side."
          : `No match: the order rests on the book at ${order.price.toFixed(2)} and waits.`
        : `${order.side === "buy" ? "Bought" : "Sold"} ${filled} @ avg ${avg.toFixed(3)} in ${fills.length} fill${fills.length > 1 ? "s" : ""}` +
            (remaining ? (type === "limit" ? `; ${remaining} rest on the book at ${order.price.toFixed(2)}.` : `; ${remaining} unfilled and cancelled.`) : "."),
    );
  }

  const row = (l, kind) => (
    <motion.li key={`${kind}${l.price}`} layout className={`ob-level is-${kind}`}>
      <span className="ob-bar" style={{ width: `${(l.qty / maxQty) * 100}%` }} aria-hidden="true" />
      <span className="ob-price">{l.price.toFixed(2)}</span>
      <span className="ob-qty">{l.qty}</span>
      <span className="ob-queue">{l.orders.map((o) => <i key={o.id} className={o.mine ? "is-mine" : undefined} title={`order #${o.id}: ${o.qty}`} style={{ flexGrow: o.qty }} />)}</span>
    </motion.li>
  );

  return (
    <WidgetFrame
      title="Matching engine and order book"
      tag="Simulation"
      hint="Resting orders queue by price, then by arrival time. Send a buy or sell and watch the matching engine walk the book. The bars on the right show each price level's FIFO queue."
      actions={
        <>
          <Segmented label="Side" value={side} onChange={setSide} options={[{ value: "buy", label: "Buy" }, { value: "sell", label: "Sell" }]} />
          <Segmented label="Order type" value={type} onChange={setType} options={[{ value: "limit", label: "Limit" }, { value: "market", label: "Market" }]} />
          <label className="ob-input">Price<input type="number" step="0.1" value={price} disabled={type === "market"} onChange={(e) => setPrice(Number(e.target.value))} /></label>
          <label className="ob-input">Qty<input type="number" step="10" min="1" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></label>
          <button type="button" className={`btn btn-primary ob-send is-${side}`} onClick={submit}>Send {side}</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => { setBook(initialBook()); setTrades([]); setSummary(null); }}>Reset</button>
        </>
      }
    >
      <div className="ob-grid">
        <div className="ob-book">
          <div className="ob-head"><span>Price</span><span>Size</span><span>Queue (oldest first)</span></div>
          <ol className="ob-side">{[...asks].reverse().map((l) => row(l, "ask"))}</ol>
          <div className="ob-spread">{spread !== null ? `spread ${spread.toFixed(2)}` : "one side is empty"}</div>
          <ol className="ob-side">{bids.map((l) => row(l, "bid"))}</ol>
        </div>
        <div className="ob-tape">
          <span className="ob-title">Trades</span>
          <ul>
            <AnimatePresence initial={false}>
              {trades.map((t) => (
                <motion.li key={t.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className={`is-${t.side}`}>
                  <span>{t.qty}</span> @ <strong>{t.price.toFixed(2)}</strong> <small>vs #{t.against}</small>
                </motion.li>
              ))}
            </AnimatePresence>
            {trades.length === 0 && <li className="ob-empty">No trades yet.</li>}
          </ul>
        </div>
      </div>
      <p className="ob-note" aria-live="polite">{summary ?? "Try a buy at 100.10 for 60: it fills 50 from the older order, then 10 from the next one in the queue."}</p>
    </WidgetFrame>
  );
}
