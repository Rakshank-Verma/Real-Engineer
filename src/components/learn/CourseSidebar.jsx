import { NavLink } from "react-router-dom";

// The chapter list of one track only.
export default function CourseSidebar({ track, open, onNavigate }) {
  return (
    <aside id="course-sidebar" className={`course-sidebar${open ? " is-open" : ""}`} aria-label={`${track.title} chapters`}>
      <div className="course-sidebar-inner">
        <NavLink to={track.path} end onClick={onNavigate} className="sidebar-track">
          {track.title}
          <span>{track.chapters.length} chapters</span>
        </NavLink>
        {track.modules.map((module) => (
          <div className={`sidebar-module tone-${module.tone}`} key={module.id}>
            <div className="sidebar-module-head">
              <span>{module.number} · {module.category}</span>
            </div>
            <ol>
              {module.chapters.map((c) => (
                <li key={c.id}>
                  <NavLink to={c.path} onClick={onNavigate} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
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
