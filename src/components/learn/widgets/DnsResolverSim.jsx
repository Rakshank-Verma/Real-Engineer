import { useState } from "react";
import WidgetFrame from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const NODES = [
  { id: "browser", label: "Browser cache" },
  { id: "os", label: "OS cache" },
  { id: "resolver", label: "Recursive resolver" },
  { id: "root", label: "Root server" },
  { id: "tld", label: ".com TLD" },
  { id: "auth", label: "Authoritative" },
];

const NAMES = {
  "www.example.com": { ip: "93.184.215.14", ttl: 300 },
  "api.example.com": { ip: "203.0.113.25", ttl: 60 },
  "shop.example.com": { ip: "203.0.113.80", ttl: 3600 },
};
const BROWSER_MAX_TTL = 60; // browsers cap how long they keep DNS answers
const NS_TTL = 172800;

const emptyCaches = () => ({ browser: {}, os: {}, resolver: {} });

// Work out the hops for a lookup at time `now`, and the cache state after it.
function plan(name, caches, now) {
  const fresh = (c, key) => c[key] && c[key].expires > now;
  const hops = [];
  const rec = NAMES[name];
  if (fresh(caches.browser, name)) {
    hops.push({ node: "browser", text: `Browser cache hit: ${rec.ip}`, ms: 0, hit: true });
    return { hops, caches };
  }
  hops.push({ node: "browser", text: "Browser cache: miss", ms: 0 });
  const next = { browser: { ...caches.browser }, os: { ...caches.os }, resolver: { ...caches.resolver } };
  const store = () => {
    next.os[name] = { value: rec.ip, expires: now + rec.ttl };
    next.browser[name] = { value: rec.ip, expires: now + Math.min(rec.ttl, BROWSER_MAX_TTL) };
  };
  if (fresh(caches.os, name)) {
    hops.push({ node: "os", text: `OS cache hit: ${rec.ip}`, ms: 1, hit: true });
    next.browser[name] = { value: rec.ip, expires: Math.min(caches.os[name].expires, now + BROWSER_MAX_TTL) };
    return { hops, caches: next };
  }
  hops.push({ node: "os", text: "OS cache: miss → ask the resolver", ms: 1 });
  if (fresh(caches.resolver, name)) {
    hops.push({ node: "resolver", text: `Resolver cache hit: ${rec.ip} (TTL ${Math.round(caches.resolver[name].expires - now)} s left)`, ms: 20, hit: true });
    store();
    return { hops, caches: next };
  }
  hops.push({ node: "resolver", text: "Resolver cache: miss for this name", ms: 20 });
  if (!fresh(caches.resolver, "example.com NS")) {
    if (!fresh(caches.resolver, "com NS")) {
      hops.push({ node: "root", text: "Root: \"ask the .com servers\" (referral)", ms: 25 });
      next.resolver["com NS"] = { value: "a.gtld-servers.net …", expires: now + NS_TTL };
    } else {
      hops.push({ node: "root", text: "Root skipped: .com referral already cached", ms: 0, skip: true });
    }
    hops.push({ node: "tld", text: "TLD: \"example.com is served by ns1.example-dns.net\" (referral)", ms: 30 });
    next.resolver["example.com NS"] = { value: "ns1.example-dns.net", expires: now + NS_TTL };
  } else {
    hops.push({ node: "root", text: "Root and TLD skipped: example.com's name servers are cached", ms: 0, skip: true });
  }
  hops.push({ node: "auth", text: `Authoritative: ${name} A ${rec.ip}, TTL ${rec.ttl}`, ms: 40 });
  next.resolver[name] = { value: rec.ip, expires: now + rec.ttl };
  store();
  return { hops, caches: next };
}

function fmtTtl(s) {
  if (s >= 86400) return `${Math.round(s / 86400)} d`;
  if (s >= 3600) return `${Math.round(s / 3600)} h`;
  if (s >= 60) return `${Math.round(s / 60)} min`;
  return `${Math.max(0, Math.round(s))} s`;
}

export default function DnsResolverSim() {
  const [now, setNow] = useState(0);
  const [caches, setCaches] = useState(emptyCaches);
  const [run, setRun] = useState(null); // { name, hops, shown, after }
  const busy = run && run.shown < run.hops.length;

  // The ticker always calls the latest closure, so it can read `run` directly.
  const ref = useTicker(() => {
    if (!run || run.shown >= run.hops.length) return;
    const shown = run.shown + 1;
    setRun({ ...run, shown });
    if (shown === run.hops.length) setCaches(run.after);
  }, 650, Boolean(busy));

  function lookup(name) {
    const { hops, caches: after } = plan(name, caches, now);
    setRun({ name, hops, shown: 0, after });
  }

  function advance(sec) {
    setNow((t) => t + sec);
  }

  const visible = run ? run.hops.slice(0, run.shown) : [];
  const active = visible.length ? visible[visible.length - 1].node : null;
  const total = visible.reduce((n, h) => n + h.ms, 0);
  const finished = run && !busy;
  const trips = run ? run.hops.filter((h) => !h.skip && h.ms >= 20).length : 0;

  return (
    <WidgetFrame
      title="DNS resolution and caching"
      tag="Simulation"
      hint="Look up a name and watch which servers get asked. Look it up again, or look up a sibling name, to see caching short-circuit the trip. Move the clock forward to let TTLs expire."
      actions={
        <>
          {Object.keys(NAMES).map((n) => (
            <button key={n} type="button" className="btn btn-primary btn-sm" onClick={() => lookup(n)} disabled={Boolean(busy)}>Look up {n.split(".")[0]}</button>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => advance(60)} disabled={Boolean(busy)}>+1 min</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => advance(600)} disabled={Boolean(busy)}>+10 min</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => { setCaches(emptyCaches()); setRun(null); setNow(0); }} disabled={Boolean(busy)}>Clear caches</button>
        </>
      }
    >
      <div ref={ref} className="dns-chain" aria-hidden="true">
        {NODES.map((nd) => {
          const hop = visible.find((h) => h.node === nd.id);
          const cls = hop ? (hop.hit ? " is-hit" : hop.skip ? " is-skip" : " is-asked") : "";
          return (
            <div key={nd.id} className={`dns-node${cls}${active === nd.id ? " is-active" : ""}`}>
              <span>{nd.label}</span>
            </div>
          );
        })}
      </div>

      <div className="dns-grid">
        <div>
          <p className="net-sub">{run ? `Lookup: ${run.name}` : "No lookup yet"} <span className="net-clock">clock: {fmtTtl(now)}</span></p>
          <ol className="dns-log">
            {visible.map((h, k) => (
              <li key={k} className={h.hit ? "is-hit" : h.skip ? "is-skip" : undefined}>
                <span>{h.text}</span>
                <em>{h.ms ? `+${h.ms} ms` : "0 ms"}</em>
              </li>
            ))}
            {!run && <li className="dns-empty">Press a Look up button.</li>}
          </ol>
          {finished && (
            <p className="net-verdict is-yes" aria-live="polite">
              {trips === 0 ? "Answered from a local cache: no network traffic at all." : `Resolved in about ${total} ms with ${trips} network round trip${trips === 1 ? "" : "s"}.`}
            </p>
          )}
        </div>
        <div className="dns-caches">
          {[["browser", "Browser (max 60 s)"], ["os", "Operating system"], ["resolver", "Recursive resolver"]].map(([k, label]) => {
            const entries = Object.entries(caches[k]).filter(([, v]) => v.expires > now);
            return (
              <div key={k} className="dns-cache">
                <strong>{label}</strong>
                {entries.length === 0 ? (
                  <span className="dns-empty">empty</span>
                ) : (
                  <ul>
                    {entries.map(([name, v]) => (
                      <li key={name}><code>{name}</code><span>TTL {fmtTtl(v.expires - now)}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </WidgetFrame>
  );
}
