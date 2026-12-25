import { Link } from "react-router-dom";
import { getTrack } from "../../../data/course.js";
import WidgetFrame from "./WidgetFrame.jsx";

// Every chapter of one track, grouped by module, for quick review.
export default function CourseRecap({ track: trackId = "system-design" }) {
  const track = getTrack(trackId);
  return (
    <WidgetFrame title="Course map" tag={`${track.chapters.length} chapters`} hint="Every chapter in one place. Jump back into anything that needs another pass.">
      {track.modules.map((m) => (
        <div key={m.id}>
          <p className="recap-module">{m.number} · {m.category}</p>
          <ul className="recap">
            {m.chapters.map((c) => (
              <li key={c.id}>
                <span className="recap-num">{String(c.number).padStart(2, "0")}</span>
                <Link to={c.path}>{c.title}</Link>
                <span className="recap-time">{c.minutes} min</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </WidgetFrame>
  );
}
