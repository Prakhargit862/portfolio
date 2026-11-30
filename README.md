# Prakhar Chauhan · Portfolio

Personal portfolio for **Prakhar Chauhan**, Zoho CRM developer working on API integrations and automation.

The hero is a live integration map: the systems I've connected (Zoho CRM, Canvas LMS, Vapi voice, Email, SMS, n8n, lead scoring) around a FastAPI hub, with data packets moving between them and an event log of each hop. Hover or tab to a system to see what the integration does.

## Stack

Plain HTML, CSS and JavaScript. No build step, so it's quick to load and easy to host anywhere.

- `index.html`: content and structure
- `styles.css`: layout, type and colour
- `main.js`: the animated integration map and event log (respects `prefers-reduced-motion`)

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

## Deploy

Hosted on Vercel as a static site. Pushing to `main` redeploys once the repository is connected to the Vercel project.

## Contact

prakharchauhan435@gmail.com
