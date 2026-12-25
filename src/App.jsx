import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import PageTransition from "./components/PageTransition.jsx";
import Landing from "./pages/Landing.jsx";

// Course pages carry the lesson content and simulations; load them on demand.
const Course = lazy(() => import("./pages/Course.jsx"));
const Chapter = lazy(() => import("./pages/Chapter.jsx"));

function Lazy({ children }) {
  return <Suspense fallback={<div className="page-loading" aria-busy="true" />}>{children}</Suspense>;
}
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><Landing /></PageTransition>} />
        <Route path="/learn" element={<PageTransition><Lazy><Course trackId="system-design" /></Lazy></PageTransition>} />
        <Route path="/learn/:chapterId" element={<PageTransition><Lazy><Chapter trackId="system-design" /></Lazy></PageTransition>} />
        <Route path="/networking" element={<PageTransition><Lazy><Course trackId="networking" /></Lazy></PageTransition>} />
        <Route path="/networking/:chapterId" element={<PageTransition><Lazy><Chapter trackId="networking" /></Lazy></PageTransition>} />
        <Route path="/os" element={<PageTransition><Lazy><Course trackId="operating-systems" /></Lazy></PageTransition>} />
        <Route path="/os/:chapterId" element={<PageTransition><Lazy><Chapter trackId="operating-systems" /></Lazy></PageTransition>} />
        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}
