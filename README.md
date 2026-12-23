# Riya Kumari · Portfolio

Personal portfolio of **Riya Kumari**, AI / ML Engineer (Intelligent Systems · IoT & Edge AI).

A static site in plain HTML, CSS and JavaScript, with no build step and no frameworks, hosted on GitHub Pages.

## Features

- Dark and light theme (follows the system setting, remembers the visitor's choice)
- Indigo → purple → pink gradient theme with Poppins, Inter and JetBrains Mono
- Interactive particle-network hero, animated gradient name and rotating typed roles
  (animations pause when off-screen and respect reduced-motion)
- Typed "MQTT telemetry" profile console
- Experience timeline, filterable projects, education and certifications
- Contact form that opens the visitor's email app (no third-party form service)
- Responsive down to small phones; keyboard and screen-reader friendly

## Structure

```
index.html                  page content
css/style.css               all styles (theme tokens at the top)
js/main.js                  interactions and canvas animation
assets/favicon.svg          tab icon
assets/Riya_Kumari_Resume.pdf
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Updating content

Everything is in `index.html`, one section per block (`#about`, `#skills`, `#experience`,
`#projects`, `#education`, `#contact`). To update the resume, replace
`assets/Riya_Kumari_Resume.pdf` with a file of the same name.

### Adding a personal project

The `#projects` section shows a "coming soon" panel. To add projects, delete the
`projects-soon` block in `index.html` and copy the commented `<article>` template
inside `#projectGrid` (it has slots for a live demo and a code link). Company work
lives under each job in `#experience`.
