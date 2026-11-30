# Prakhar Chauhan — portfolio

A 3D metro ride through my career. Scroll and a train runs along an elevated line through a city, from dusk through the night to dawn. It stops at a station for each role or project, and each platform's light beams are the skills I used there. They switch on as the train passes.

## What's in it

- A driver's cab view (button or the C key): ride from the front seat with a live speedometer, next-stop display and doors light
- A three-carriage train whose doors slide open at every stop, with a pantograph that rises to the overhead wire between stations and folds at the platform
- Platform beams that light up as you pass, a shockwave across the streets on arrival, and fireworks at the terminus
- A sky that moves from dusk to night to dawn over the journey
- "Ride the express": an automatic ride that stops at every station
- A departure board with the next stop and live speed, and a route map drawn from the real shape of the line
- Optional sound: a traction hum that follows the speed, and a chime at each stop
- Arrow keys hop between stations, and the route map dots jump straight to a stop
- Without WebGL, the page falls back to readable cards, and it respects reduced-motion settings

## Stack

Plain HTML, CSS and JavaScript, with no build step. [Three.js](https://threejs.org) is loaded from a CDN via an import map, and the sound uses the Web Audio API.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

It's a static site: any static host works. It's currently deployed on Vercel.
