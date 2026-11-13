# Real Engineer

A focused learning platform for system design. Explore the principles,
components, and trade-offs behind reliable, scalable software through a
structured curriculum and clear visual explanations.

## Run it

```sh
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Structure

- `src/pages/` – page components, including the system design landing page
- `src/pages/ScaleFromZero.jsx` – original interactive lesson on scaling a system
- `src/components/` – reusable UI, theme, and animation components
- `src/hooks/useTheme.js` – shared persisted light/dark theme preference
- `src/data/topics.js` – registry for future lesson content
- `src/styles/global.css` – global and responsive landing-page styling
- `index.html` – document metadata and font loading
