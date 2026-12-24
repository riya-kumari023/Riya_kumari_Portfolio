# Riya Kumari · Portfolio

Personal portfolio of **Riya Kumari**, AI / ML Engineer (Intelligent Systems · IoT & Edge AI).

A static site in plain HTML, CSS and JavaScript, with no build step and no frameworks, hosted on GitHub Pages.

## Features

- Separate pages: Home, About, Skills, Experience, Projects, Education and Contact. Moving
  between pages is a soft fade, and the gradient pill in the menu glides from the old link to
  the new one (cross-document view transitions; other browsers just load the page)
- The top bar turns into a floating glass capsule when you scroll; the footer is a fixed glass
  bar at the bottom (links, live New Delhi time, back-to-top) and the page scrolls between them
- Old one-page links such as `…/#contact` open the matching page
- Section headings rise in word by word; cards fade up as they come into view; the hero
  drifts away softly as you scroll (browsers with scroll-driven animations)
- Experience timeline whose line fills as you scroll; each job lists its projects as short
  cards (a swipeable row on phones) that open a details pop-up with metrics and key contributions
- Dark theme by default, with a light theme one click away (the visitor's choice is remembered)
- Indigo → purple → pink gradient theme with Poppins, Inter and JetBrains Mono
- Interactive particle-network hero, animated gradient name and rotating typed roles
  (animations pause when off-screen and respect reduced-motion)
- Typed "MQTT telemetry" profile console
- Education and certifications, with a CGPA meter
- Contact form: sends through Web3Forms when an access key is set on the form (`data-access-key`), otherwise opens the visitor's email app
- Link-preview image (`assets/og-image.jpg`), self-hosted fonts (`fonts/`, SIL OFL), short intro loader, cursor glow, tech-stack marquee
- Responsive down to small phones; keyboard and screen-reader friendly
- Soft 3D background on every page (`js/sky3d.js`): floating crystal stations in the side
  margins, storm clouds with the odd lightning strike, drifting motes and a small drone that
  flies past now and then. The camera sinks as you scroll and leans toward the mouse. It loads
  after the page, follows the light/dark theme, drops quality on slow devices, and is off for
  reduced motion, Save-Data and browsers without WebGL
- A **3D** button in the menu of every page, and an "Explore my work in 3D" card on the home page
- **3D island (`world.html`):** a night-time sensor island built with three.js.
  Each glowing crystal station is a project; a drone flies to the one you pick and a panel
  opens with its details. Skills orbit as floating names and storm clouds throw lightning.
  Drag to look around, scroll or pinch to zoom, ← → to move between projects, Esc to go back.
  Project details are read from `experience.html`, so there is only one place to edit them.
  Quality drops on its own on slow devices; with reduced motion or no WebGL it shows a short
  card that links to the classic site

## Structure

```
index.html                  home (hero)
about.html, skills.html, experience.html,
projects.html, education.html, contact.html
css/style.css               all styles (theme tokens at the top)
css/fonts.css               self-hosted font faces
js/main.js                  scroll effects, nav pill, pop-up, interactions and canvas animation
js/sky3d.js                 soft 3D background on every page
world.html, css/world.css,
js/world.js                 3D island preview (reads its projects from experience.html)
vendor/three/               three.js r188 (MIT), bundled and minified; see vendor/three/README.txt
assets/favicon.svg          tab icon
assets/Riya_Kumari_Resume.pdf
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Updating content

Each page is its own HTML file with the same head, menu and footer; a change to the menu or
footer has to be made in all seven files. In the menu, the current page's link carries
`class="is-active" aria-current="page"` and the `nav__pill` span. Each job under Experience
(`experience.html`) is an
`<li class="role">` in the `.journey` list; its projects are `<article class="xp-project">`
cards inside `.xp-projects--compact`. A card shows a short version and the pop-up shows
the whole card. To update the resume, replace
`assets/Riya_Kumari_Resume.pdf` with a file of the same name.

### Adding a personal project

`projects.html` lists personal projects in `#projectGrid`, with a short "Next:" line under
the grid for work that is not public yet (no empty cards). Add a project only once its code
is on GitHub and its README has a results table: copy the commented `<article>` template at
the end of `#projectGrid` (it has slots for a live demo and a code link) and take the project
off the "Next:" line. 4 to 5 cards are enough; mark the strongest two `project--featured`.
A lone card spans the full width, with its main text on the left and results on the right.
Company work lives under each job in `experience.html`.
