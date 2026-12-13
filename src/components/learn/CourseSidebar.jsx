import { NavLink } from "react-router-dom";
import { modules } from "../../data/course.js";

export default function CourseSidebar({ open, onNavigate }) {
  return (
    <aside id="course-sidebar" className={`course-sidebar${open ? " is-open" : ""}`} aria-label="Course chapters">
      <div className="course-sidebar-inner">
        {modules.map((module) => (
          <div className={`sidebar-module tone-${module.tone}`} key={module.id}>
            <div className="sidebar-module-head">
              <span>{module.number} · {module.category}</span>
            </div>
            <ol>
              {module.chapters.map((c) => (
                <li key={c.id}>
                  <NavLink to={`/learn/${c.id}`} onClick={onNavigate} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
                    <span className="sidebar-num">{String(c.number).padStart(2, "0")}</span>
                    <span className="sidebar-title">{c.short}</span>
                  </NavLink>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </aside>
  );
}
