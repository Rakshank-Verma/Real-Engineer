# Real Engineer

Animated, chapter-by-chapter courses in three separate tracks, each with its own pages,
modules and chapter numbering:

- **System design** (`/learn`): 29 chapters in 9 modules, following the chapter order of
  *System Design Interview: An Insider's Guide* (volumes 1 and 2), closing with "The learning continues".
- **Networking** (`/networking`): 13 chapters in 3 modules, from packets, IP, TCP and DNS to
  HTTP/3, TLS, load balancing, CDNs, cloud networking and resilience, written for senior-level interviews.
- **Operating systems** (`/os`): 36 chapters in 8 modules, following the chapter order of
  *Operating Systems: Three Easy Pieces* (Arpaci-Dusseau): processes and scheduling, virtual memory,
  concurrency, devices, file systems, crash consistency, and distributed file systems.

Every chapter has:

- an **animated architecture walkthrough**: step through the design as components appear and requests flow through it
- **hands-on simulations** (rate limiter, hash ring, quorum, Snowflake IDs, TCP handshakes, congestion control, DNS caching, HTTP head-of-line blocking, load-balancing algorithms, CDN caching, retry storms, CPU schedulers, MLFQ, address translation, TLBs, page replacement, race conditions, semaphores, disk scheduling, RAID and journaling, and more)
- key takeaways and a **quiz** with an explanation for every answer

Chapter progress isn't tracked. Only the light/dark theme choice is saved in the browser (localStorage).

All lesson text is original. The app isn't affiliated with the books or their authors.
The source PDFs are git-ignored and must not be committed or deployed.

## Run it

```sh
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Routes

- `/`: landing page
- `/learn`: system design overview with search and module filters
- `/learn/:chapterId`: a system design chapter, e.g. `/learn/rate-limiter`
- `/networking`: networking overview
- `/networking/:chapterId`: a networking chapter, e.g. `/networking/tcp-udp` (old `/learn/<networking chapter>` links redirect here)
- `/os`: operating systems overview
- `/os/:chapterId`: an operating systems chapter, e.g. `/os/mlfq`

## Structure

- `src/data/course.js`: the three tracks, their modules and chapter order (the curriculum registry); chapters are numbered by their position within their track
- `src/data/chapters/<topic>/NN-<slug>.js`: one folder per topic (`system-design/`, `networking/`, `operating-systems/`), one file per chapter, numbered by its position in the topic: summary, objectives, walkthrough diagram, sections, takeaways, quiz
- `src/components/learn/FlowDiagram.jsx`: the animated step-through architecture player
- `src/components/learn/ContentBlocks.jsx`: renders lesson blocks (`p`, `h3`, `list`, `insight`, `compare`, `table`, `code`, `steps`, `terms`, `stats`, `links`, `diagram`, `widget`)
- `src/components/learn/widgets/`: interactive simulations, registered in `widgets/index.js`
- `src/components/learn/Quiz.jsx`: chapter quiz (options shuffled per question)
- `src/hooks/useTheme.js`: the persisted light/dark theme
- `src/pages/`: `Landing`, `Course`, `Chapter`, `NotFound`
- `src/styles/learn.css`: course and chapter styles (light and dark tokens); `global.css` holds the landing page styles

## Adding or editing a chapter

1. Edit or create a file in the topic's folder under `src/data/chapters/` (copy an existing one for the shape). A new topic gets its own folder and its own track in `course.js`.
2. Walkthrough diagrams use node centres (`x`, `y`) on a `width` × `height` canvas.
   Each step can `add` or `remove` nodes, `focus` some, and animate `flows` such as `"a>b"`.
   Put several flows in an inner array to run them in parallel.
   Edges take optional `since` / `until` step indices, `dashed` and `label`.
3. To embed a simulation, add `{ type: "widget", name: "HashRingSim" }` to a section's blocks.
4. Register new chapters in a module of the right track in `src/data/course.js`; numbering and URLs follow automatically.
