# Riya Kumari · Portfolio

Personal portfolio of **Riya Kumari**, AI / ML Engineer (Intelligent Systems · IoT & Edge AI).

A static site in plain HTML, CSS and JavaScript, with no build step and no frameworks, hosted on GitHub Pages.

## Features

- One smooth page: the top bar turns into a floating glass capsule when you scroll, and a
  gradient pill glides to the menu link of the section you're reading
- Section headings rise in word by word; cards fade up as they come into view; the hero
  drifts away softly as you scroll (browsers with scroll-driven animations)
- Experience timeline whose line fills as you scroll; each job lists its projects as short
  cards (a swipeable row on phones) that open a details pop-up with metrics and key contributions
- Dark and light theme (follows the system setting, remembers the visitor's choice)
- Indigo → purple → pink gradient theme with Poppins, Inter and JetBrains Mono
- Interactive particle-network hero, animated gradient name and rotating typed roles
  (animations pause when off-screen and respect reduced-motion)
- Typed "MQTT telemetry" profile console
- Education and certifications, with a CGPA meter
- Contact form: sends through Web3Forms when an access key is set on the form (`data-access-key`), otherwise opens the visitor's email app
- Link-preview image (`assets/og-image.jpg`), self-hosted fonts (`fonts/`, SIL OFL), short intro loader, cursor glow, tech-stack marquee
- Responsive down to small phones; keyboard and screen-reader friendly

## Structure

```
index.html                  page content
css/style.css               all styles (theme tokens at the top)
css/fonts.css               self-hosted font faces
js/main.js                  scroll effects, nav pill, pop-up, interactions and canvas animation
assets/favicon.svg          tab icon
assets/Riya_Kumari_Resume.pdf
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Updating content

Everything is in `index.html`, one `<section>` per block (`#hero`, `#about`, `#skills`,
`#experience`, `#projects`, `#education`, `#contact`). Each job under Experience is an
`<li class="role">` in the `.journey` list; its projects are `<article class="xp-project">`
cards inside `.xp-projects--compact`. A card shows a short version and the pop-up shows
the whole card. To update the resume, replace
`assets/Riya_Kumari_Resume.pdf` with a file of the same name.

### Adding a personal project

The `#projects` section shows a "coming soon" panel. To add projects, delete the
`projects-soon` block in `index.html` and copy the commented `<article>` template
inside `#projectGrid` (it has slots for a live demo and a code link). Company work
lives under each job in `#experience`.
