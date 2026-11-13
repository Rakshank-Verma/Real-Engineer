import { useState } from "react";

export default function useTheme() {
  const [isDarkMode, setIsDarkMode] = useState(
    () => window.localStorage.getItem("real-engineer-theme") === "dark",
  );

  function toggleTheme() {
    setIsDarkMode((current) => {
      const next = !current;
      window.localStorage.setItem("real-engineer-theme", next ? "dark" : "light");
      return next;
    });
  }

  return { isDarkMode, toggleTheme };
}
