import { motion } from "framer-motion";
import FlowDiagram from "./FlowDiagram.jsx";
import { widgets } from "./widgets/index.js";
import Rich from "./Rich.jsx";

export { Rich };

const insightLabels = {
  tip: "Key idea",
  warn: "Watch out",
  tradeoff: "Trade-off",
  interview: "In the interview",
};

function Insight({ tone = "tip", label, text }) {
  return (
    <aside className={`insight insight-${tone}`}>
      <span className="insight-label">{label ?? insightLabels[tone]}</span>
      <p><Rich text={text} /></p>
    </aside>
  );
}

function Compare({ columns }) {
  return (
    <div className="compare" style={{ "--cols": columns.length }}>
      {columns.map((col) => (
        <div className={`compare-col tone-${col.tone ?? "blue"}`} key={col.title}>
          <span className="compare-title">{col.title}</span>
          {col.subtitle && <span className="compare-subtitle">{col.subtitle}</span>}
          <ul>
            {col.points.map((point) => (
              <li key={point} className={point.startsWith("-") ? "is-con" : point.startsWith("+") ? "is-pro" : undefined}>
                <Rich text={point.replace(/^[+-]\s*/, "")} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Table({ head, rows, caption }) {
  return (
    <div className="table-wrap">
      <table>
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (c === 0 ? <th key={c} scope="row"><Rich text={cell} /></th> : <td key={c}><Rich text={cell} /></td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Steps({ items }) {
  return (
    <ol className="stepper">
      {items.map((item, i) => (
        <motion.li
          key={item.title}
          initial={{ opacity: 0, x: -10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.35, delay: i * 0.06 }}
        >
          <span className="stepper-num">{i + 1}</span>
          <div>
            <strong>{item.title}</strong>
            <p><Rich text={item.text} /></p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

function Terms({ items }) {
  return (
    <dl className="terms">
      {items.map((item) => (
        <div key={item.term}>
          <dt>{item.term}</dt>
          <dd><Rich text={item.def} /></dd>
        </div>
      ))}
    </dl>
  );
}

function Stats({ items }) {
  return (
    <div className="stats">
      {items.map((item) => (
        <div key={item.label}>
          <strong>{item.value}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Block({ block }) {
  switch (block.type) {
    case "p":
      return <p className="prose-p"><Rich text={block.text} /></p>;
    case "h3":
      return <h3 className="prose-h3">{block.text}</h3>;
    case "insight":
      return <Insight {...block} />;
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag className="prose-list">
          {block.items.map((item) => <li key={item}><Rich text={item} /></li>)}
        </Tag>
      );
    }
    case "compare":
      return <Compare columns={block.columns} />;
    case "table":
      return <Table {...block} />;
    case "code":
      return (
        <pre className="code-block" data-lang={block.lang}>
          <code>{block.code}</code>
        </pre>
      );
    case "steps":
      return <Steps items={block.items} />;
    case "terms":
      return <Terms items={block.items} />;
    case "stats":
      return <Stats items={block.items} />;
    case "links":
      return (
        <ul className="links">
          {block.items.map((item) => (
            <li key={item.href}>
              <a href={item.href} target="_blank" rel="noreferrer noopener">
                <span>
                  <strong>{item.label}</strong>
                  {item.note && <small>{item.note}</small>}
                </span>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 13 13 7M8 7h5v5" /></svg>
              </a>
            </li>
          ))}
        </ul>
      );
    case "diagram":
      return <FlowDiagram diagram={block.diagram} title={block.title} />;
    case "widget": {
      const Widget = widgets[block.name];
      return Widget ? <Widget {...block.props} /> : null;
    }
    default:
      return null;
  }
}

export default function ContentBlocks({ blocks }) {
  return blocks.map((block, i) => <Block block={block} key={i} />);
}
