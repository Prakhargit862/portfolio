# Prakhar Chauhan — portfolio

A 3D metro ride through my career. Scroll and a train runs along an elevated line through a live city that matches each visitor's own time of day and weather. It stops at a station for each role or project, and each platform's light beams are the skills I used there. They switch on as the train passes.

## What's in it

- A driver's cab view (button or the C key): ride from the front seat with a live speedometer, next-stop display and doors light
- A three-carriage train whose doors slide open at every stop, with a pantograph that rises to the overhead wire between stations and folds at the platform
- Platform beams that light up as you pass, a shockwave across the streets on arrival, and fireworks at the terminus
- A live city: the sky follows the visitor's local time (night, dawn, day, dusk), and their current weather plays out in 3D: rain with wet, glossy surfaces and windscreen wipers in the cab, thunderstorms with lightning, snow, fog or cloud
- My GitHub commits run as glowing green trains on a second line above the rooftops, pulled live from the GitHub API
- A live status chip shows the visitor's time and weather; tapping it previews night, dawn, day and dusk
- URL overrides for demos: `?hour=21`, `?weather=rain|storm|snow|fog|cloudy|clear`, `?gh=off`
- "Ride the express": an automatic ride that stops at every station
- A departure board with the next stop and live speed, and a route map drawn from the real shape of the line
- Optional sound: a traction hum that follows the speed, and a chime at each stop
- Arrow keys hop between stations, and the route map dots jump straight to a stop
- Without WebGL, the page falls back to readable cards, and it respects reduced-motion settings

## Stack

Plain HTML, CSS and JavaScript, with no build step. [Three.js](https://threejs.org) is loaded from a CDN via an import map, and the sound uses the Web Audio API. Weather comes from [Open-Meteo](https://open-meteo.com) using a city-level location from the visitor's IP ([GeoJS](https://www.geojs.io)); nothing is stored beyond a 30-minute cache in the visitor's own browser.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

It's a static site: any static host works. It's currently deployed on Vercel.
