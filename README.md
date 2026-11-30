# Prakhar Chauhan · Portfolio

Personal portfolio for **Prakhar Chauhan**, software developer working on backend services, APIs and AI agents.

The site is a transit map. The black **career line** runs through every stop so far: VIT Vellore, Krutanic, Allrounder.ai, Maticlane, Edmo, two projects, and a terminus called "your team". Eight coloured lines cross it, one per skill set (backend, AI agents, integrations, data and SQL, machine learning, analysis and writing, education, toolkit), and each interchange is where that skill was used.

- On load the network draws itself, then the camera dives in and drifts along the map.
- Scrolling drives a train along the career line. The camera follows it, stations light up as it passes, the travelled route turns orange and a departure board flips to the current and next stop.
- Ambient trains run on every skill line.
- In the line guide, pointing at a line highlights it and glides the camera to it. Clicking a station on the map jumps to its section.
- **Ride the express** runs the whole journey end to end.

## Stack

Plain HTML, CSS and JavaScript with hand-written SVG. No framework, no build step, no dependencies. Respects `prefers-reduced-motion`.

## Run locally

```bash
npx serve .
```

## Contact

prakharchauhan435@gmail.com
