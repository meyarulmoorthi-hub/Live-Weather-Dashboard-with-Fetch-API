# Live Weather Dashboard

A clean, responsive **Live Weather Dashboard** built with plain **HTML, CSS, and vanilla JavaScript (ES modules)**—no frameworks, no build step, and no API key required. It uses the free [Open-Meteo](https://open-meteo.com/) geocoding and forecast APIs.

**Live Demo:** [https://meyarulmoorthi-hub.github.io/Live-Weather-Dashboard-with-Fetch-API/](https://meyarulmoorthi-hub.github.io/Live-Weather-Dashboard-with-Fetch-API/) *(available once GitHub Pages is enabled)*

## Features

- **City search** via button click or the `Enter` key, with quick-try example chips.
- **Disambiguation picker** when multiple cities match your search (shows state/region and country).
- **Current weather card** displaying city, state/country, live local date & time, daytime/nighttime badge, temperature, feels-like, humidity, wind speed, condition text, and custom inline SVG weather icon.
- **5-day forecast** showing the 5 days *after* today with weekday, date, icon, high, and low.
- **WMO weather code mapping** with distinct day and night icons and dynamic atmospheric background themes that keep text readable.
- **°C / °F toggle** that converts temperatures and wind speed (`km/h` ↔ `mph`) immediately without re-fetching.
- **Persistence** via `localStorage` to remember the last searched city and preferred temperature unit.
- **Robust async & error handling** with `async/await`, `try/catch`, `response.ok` checks, `AbortController` (both stale-request cancellation and 10-second timeout), loading skeleton with disabled search button, and separate messages for invalid input, city not found, offline, timeout, and API errors (with a **Retry** button where appropriate).
- **Security & accessibility**: zero `innerHTML` usage (all elements created with `createElement`/`createElementNS` and `textContent`), semantic labels, keyboard navigation, focus indicators, `aria-live` announcements, and `prefers-reduced-motion` support.

## Project Structure

```text
Weather/
├── index.html          # Semantic HTML shell, forms, and aria-live regions
├── style.css           # Mobile-first layout, shimmer skeleton, weather themes
├── js/
│   ├── validation.js   # Unicode-aware city input validation
│   ├── api.js          # Open-Meteo fetch calls, AbortController, WeatherError
│   ├── ui.js           # Safe DOM rendering, WMO mapping, SVG icons, themes
│   └── app.js          # Event handling, state, and localStorage persistence
└── README.md
```

## What You Learn From Each File

| File | Key Concepts Demonstrated |
| --- | --- |
| **`index.html`** | Semantic landmarks (`header`, `main`, `section`, `footer`), `<script type="module">`, form `novalidate`, labels, `aria-live` regions (`polite` and `assertive`), and mobile viewport setup. |
| **`style.css`** | CSS custom properties (variables) for dynamic weather and day/night themes, mobile-first Flexbox & Grid layouts, frosted glass cards, keyframe loading skeletons, `:focus-visible`, and `prefers-reduced-motion`. |
| **`js/validation.js`** | Pure functions separated from the DOM, whitespace normalization, Unicode regexes (`\p{L}`, `\p{M}`, `\p{N}` with the `/u` flag) to accept international names like *São Paulo*, *St. John's*, and *Winston-Salem* while blocking digits and unsafe symbols. |
| **`js/api.js`** | `fetch` with `async/await` and `try/catch/finally`, checking `response.ok` before parsing JSON, combining two `AbortController` behaviors (cancelling stale searches and enforcing a 10-second timeout), cleaning up timers/listeners, and designing a custom `WeatherError` class. |
| **`js/ui.js`** | XSS-safe dynamic DOM injection using `document.createElement`, `document.createElementNS` (for SVGs), `replaceChildren`, and `textContent` instead of `innerHTML`; mapping WMO codes to labels/icons/themes; timezone-safe date formatting with `Intl.DateTimeFormat`. |
| **`js/app.js`** | ES module imports, centralized in-memory app state, form submit and keyboard handling, instant unit conversion without refetching, `online`/`offline` listeners, and safe `localStorage` access wrapped in `try/catch`. |

## How to Run Locally

Because the app uses **ES modules** (`<script type="module">`), browsers require it to be served over HTTP rather than opened directly with `file://`.

### Option 1: Node.js (zero extra packages)
```bash
node -e "const http=require('http'),fs=require('fs'),path=require('path');const types={'.html':'text/html','.css':'text/css','.js':'text/javascript'};http.createServer((req,res)=>{const p=path.join(process.cwd(),req.url==='/'?'index.html':req.url.split('?')[0]);fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(d);});}).listen(4173,()=>console.log('Open http://localhost:4173'));"
```

### Option 2: Python 3
```bash
python -m http.server 4173
```
Then open `http://localhost:4173` in your browser.

### Option 3: VS Code Live Server
Open the project folder in VS Code, right-click `index.html`, and select **Open with Live Server**.
