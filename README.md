# Prakhar Chauhan · Portfolio

Personal portfolio for **Prakhar Chauhan**, Zoho CRM developer working on API integrations and automation.

The site is a small solar system. The sun is the FastAPI core; the planets are the systems Prakhar connects (Zoho CRM, Canvas LMS, Vapi voice, n8n, Email, SMS, Lead scoring), and comets carry real event types between them (`lead.updated`, `call.ended`, `token refresh`…). Hover or tap a planet to read what that integration does, or drag to turn the system.

Further down:

- **Mission log**: experience on a scroll-driven trajectory
- **Probes**: the two side projects, animated as running pipelines
- **Constellations**: skills drawn as a star map you can explore
- **Signal**: contact

## Stack

Plain HTML, CSS and JavaScript with hand-written Canvas 2D and SVG. No framework, no build step, no dependencies.

- `index.html`: content and structure
- `styles.css`: layout, type and colour
- `main.js`: star field, the solar system, probes and constellations (pauses off-screen and respects `prefers-reduced-motion`)

## Run locally

```bash
npx serve .
```

## Deploy

Hosted on Vercel as a static site.

## Contact

prakharchauhan435@gmail.com
