# Real Engineer

An animated, chapter-by-chapter system design course. The 16 chapters follow the
structure of *System Design Interview: An Insider's Guide* (Vol. 1). Every
chapter has:

- an **animated architecture walkthrough**: step through the design as components appear and requests flow through it
- **hands-on simulations** (rate limiter, hash ring, quorum, Snowflake IDs, crawler, fan-out, trie autocomplete, block sync and more)
- key takeaways and a **quiz**: pass with 60% or more to complete the chapter

Progress, quiz scores and the theme are saved in the browser (localStorage).

All lesson text is original. The app isn't affiliated with the book or its author.
The source PDF is git-ignored and must not be committed or deployed.

## Run it

```sh
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Routes

- `/`: landing page
- `/learn`: course overview, progress and resume
- `/learn/:chapterId`: a chapter, e.g. `/learn/rate-limiter`

## Structure

- `src/data/course.js`: modules and chapter order (the curriculum registry)
- `src/data/chapters/*.js`: one file per chapter: summary, objectives, walkthrough diagram, sections, takeaways, quiz
- `src/components/learn/FlowDiagram.jsx`: the animated step-through architecture player
- `src/components/learn/ContentBlocks.jsx`: renders lesson blocks (`p`, `h3`, `list`, `insight`, `compare`, `table`, `code`, `steps`, `terms`, `stats`, `links`, `diagram`, `widget`)
- `src/components/learn/widgets/`: interactive simulations, registered in `widgets/index.js`
- `src/components/learn/Quiz.jsx`: chapter quiz (options shuffled per question)
- `src/hooks/useProgress.js`, `src/hooks/useTheme.js`: shared, persisted state
- `src/pages/`: `Landing`, `Course`, `Chapter`, `NotFound`
- `src/styles/learn.css`: course and chapter styles (light and dark tokens); `global.css` holds the landing page styles

## Adding or editing a chapter

1. Edit or create a file in `src/data/chapters/` (copy an existing one for the shape).
2. Walkthrough diagrams use node centres (`x`, `y`) on a `width` × `height` canvas.
   Each step can `add` or `remove` nodes, `focus` some, and animate `flows` such as `"a>b"`.
   Put several flows in an inner array to run them in parallel.
   Edges take optional `since` / `until` step indices, `dashed` and `label`.
3. To embed a simulation, add `{ type: "widget", name: "HashRingSim" }` to a section's blocks.
4. Register new chapters in `src/data/course.js`.
