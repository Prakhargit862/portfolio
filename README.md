# Prakhar Chauhan — portfolio

A 3D metro ride through my career. Scroll and a train runs along an elevated line through a night city. It stops at a station for each role or project, and each station's coloured light beams are the skills I used there.

## Stack

- Plain HTML, CSS and JavaScript, with no build step
- [Three.js](https://threejs.org) (loaded from a CDN via an import map) for the scene: a curved track, an instanced city, the train, stations, and bloom post-processing
- The scroll position drives the train and camera, and "Ride the express" plays the whole line automatically
- Without WebGL, the page falls back to readable cards and a route strip

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

It's a static site: any static host works. It's currently deployed on Vercel.
