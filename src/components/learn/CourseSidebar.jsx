import { NavLink } from "react-router-dom";
import useProgress, { chapterStatus } from "../../hooks/useProgress.js";
import { modules } from "../../data/course.js";
import StatusIcon, { statusLabel } from "./StatusIcon.jsx";

export default function CourseSidebar({ open, onNavigate }) {
  const progress = useProgress();

  return (
    <aside id="course-sidebar" className={`course-sidebar${open ? " is-open" : ""}`} aria-label="Course chapters">
      <div className="course-sidebar-inner">
        {modules.map((module) => {
          const done = module.chapters.filter((c) => progress.completed[c.id]).length;
          return (
            <div className={`sidebar-module tone-${module.tone}`} key={module.id}>
              <div className="sidebar-module-head">
                <span>{module.number} · {module.category}</span>
                <span>{done}/{module.chapters.length}</span>
              </div>
              <ol>
                {module.chapters.map((c) => {
                  const status = chapterStatus(progress, c.id);
                  return (
                    <li key={c.id}>
                      <NavLink to={`/learn/${c.id}`} onClick={onNavigate} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
                        <StatusIcon status={status} />
                        <span className="sidebar-num">{String(c.number).padStart(2, "0")}</span>
                        <span className="sidebar-title">{c.short}</span>
                        <span className="sr-only">({statusLabel[status]})</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
