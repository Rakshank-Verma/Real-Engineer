import { Link } from "react-router-dom";
import useProgress, { chapterStatus } from "../../../hooks/useProgress.js";
import { chapters } from "../../../data/course.js";
import WidgetFrame from "./WidgetFrame.jsx";

export default function CourseRecap() {
  const progress = useProgress();
  const done = chapters.filter((c) => progress.completed[c.id]).length;

  return (
    <WidgetFrame title="Your course recap" tag={`${done} / ${chapters.length} complete`} hint="Every chapter, with your status and best quiz score. Jump back into anything that needs another pass.">
      <ul className="recap">
        {chapters.map((c) => {
          const status = chapterStatus(progress, c.id);
          const quiz = progress.quiz[c.id];
          return (
            <li key={c.id} className={`is-${status}`}>
              <span className="recap-num">{String(c.number).padStart(2, "0")}</span>
              <Link to={`/learn/${c.id}`}>{c.title}</Link>
              <span className="recap-score">{quiz ? `${quiz.best ?? quiz.score}/${quiz.total}` : "—"}</span>
              <span className="recap-status">{status === "complete" ? "Done" : status === "in-progress" ? "Started" : "Not started"}</span>
            </li>
          );
        })}
      </ul>
    </WidgetFrame>
  );
}
