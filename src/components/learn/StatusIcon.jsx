// Small chapter status marker: empty circle, half-filled, or check.
export default function StatusIcon({ status }) {
  return (
    <span className={`status-icon is-${status}`} aria-hidden="true">
      {status === "complete" && (
        <svg viewBox="0 0 16 16" fill="none"><path d="m4.5 8.3 2.3 2.2 4.7-5" /></svg>
      )}
    </span>
  );
}

export const statusLabel = {
  complete: "Completed",
  "in-progress": "In progress",
  "not-started": "Not started",
};
