# Prakhar Chauhan · Portfolio

Personal portfolio for **Prakhar Chauhan**, software developer working on backend services, APIs and AI agents.

The page is one HTTP request. A live architecture diagram stays pinned beside the content, and as you scroll, a request travels through it hop by hop: DNS, load balancer, FastAPI services, queue and workers, the database, then the `200 OK` response back to you. The camera follows the request, a latency readout and waterfall fill in, and each hop opens a section:

| Hop | Section |
| --- | --- |
| client | intro |
| DNS | about, written as a DNS answer |
| load balancer | highlights, as health checks |
| FastAPI | experience, as service endpoints and deploy history |
| queue + workers | projects, animated as running jobs |
| database | skills, as a SQL console you can query |
| response | contact, as a JSON response body |

Press **Send a request** to watch one full round trip.

## Stack

Plain HTML, CSS and JavaScript with hand-written SVG and Canvas 2D. No framework, no build step, no dependencies. Respects `prefers-reduced-motion`.

## Run locally

```bash
npx serve .
```

## Contact

prakharchauhan435@gmail.com
