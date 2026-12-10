import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { progressActions } from "../../hooks/useProgress.js";
import Rich from "./Rich.jsx";

// Stable per-question shuffle (seeded by the question text) so the correct answer
// isn't always in the same position, but the order doesn't change between visits.
export function shuffleQuestion(question) {
  let seed = 0;
  for (const ch of question.q) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const order = question.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...question, options: order.map((i) => question.options[i]), answer: order.indexOf(question.answer) };
}

export default function Quiz({ chapterId, questions: source, best, onPassed }) {
  const questions = useMemo(() => source.map(shuffleQuestion), [source]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const question = questions[index];
  const answered = picked !== null;
  const correct = answered && picked === question.answer;

  function choose(option) {
    if (answered) return;
    setPicked(option);
    if (option === question.answer) setScore((s) => s + 1);
  }

  function next() {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setPicked(null);
      return;
    }
    const final = score;
    progressActions.recordQuiz(chapterId, final, questions.length);
    setFinished(true);
    if (final / questions.length >= 0.6) onPassed?.();
  }

  function restart() {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
  }

  if (finished) {
    const ratio = score / questions.length;
    return (
      <motion.div className="quiz quiz-result" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
        <div className="quiz-ring" style={{ "--p": ratio }}>
          <span>{score}/{questions.length}</span>
        </div>
        <div>
          <h3>{ratio === 1 ? "Perfect score." : ratio >= 0.6 ? "Nicely done." : "Worth another pass."}</h3>
          <p>
            {ratio >= 0.6
              ? "You've got the core ideas. The chapter is marked complete; you can keep going or retake the check."
              : "Revisit the sections above, especially the walkthrough, then try again. You need 60% to complete the chapter."}
          </p>
          <button type="button" className="btn btn-ghost" onClick={restart}>Retake the check</button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="quiz">
      <div className="quiz-head">
        <span>Question {index + 1} of {questions.length}</span>
        {best != null && <span>Best: {best}/{questions.length}</span>}
      </div>
      <div className="quiz-bar" aria-hidden="true">
        <span style={{ width: `${((index + (answered ? 1 : 0)) / questions.length) * 100}%` }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.22 }}
        >
          <h3 className="quiz-question"><Rich text={question.q} /></h3>
          <div className="quiz-options" role="group" aria-label="Answer options">
            {question.options.map((option, i) => {
              let state = "";
              if (answered && i === question.answer) state = " is-correct";
              else if (answered && i === picked) state = " is-wrong";
              return (
                <button
                  type="button"
                  key={option}
                  className={`quiz-option${state}`}
                  onClick={() => choose(i)}
                  disabled={answered}
                  aria-pressed={picked === i}
                >
                  <span className="quiz-letter">{String.fromCharCode(65 + i)}</span>
                  <span><Rich text={option} /></span>
                </button>
              );
            })}
          </div>
          {answered && (
            <motion.div
              className={`quiz-feedback${correct ? " is-correct" : ""}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              role="status"
            >
              <strong>{correct ? "Correct." : "Not quite."}</strong> <Rich text={question.why} />
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="quiz-actions">
        <button type="button" className="btn btn-primary" onClick={next} disabled={!answered}>
          {index + 1 < questions.length ? "Next question" : "See results"}
        </button>
      </div>
    </div>
  );
}
