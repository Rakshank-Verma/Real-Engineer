import { Link } from "react-router-dom";
import { chapters, modules } from "../../../data/course.js";
import WidgetFrame from "./WidgetFrame.jsx";

// Every chapter in the course, grouped by module, for quick review.
export default function CourseRecap() {
  return (
    <WidgetFrame title="Course map" tag={`${chapters.length} chapters`} hint="Every chapter in one place. Jump back into anything that needs another pass.">
      {modules.map((m) => (
        <div key={m.id}>
          <p className="recap-module">{m.number} · {m.category}</p>
          <ul className="recap">
            {m.chapters.map((c) => (
              <li key={c.id}>
                <span className="recap-num">{String(c.number).padStart(2, "0")}</span>
                <Link to={`/learn/${c.id}`}>{c.title}</Link>
                <span className="recap-time">{c.minutes} min</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </WidgetFrame>
  );
}
