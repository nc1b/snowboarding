# Snowbody, the race

A 3D snowboarding game in **one file**. Download `snowbody.html`, open it, ride. Nothing to install.

**To get it:** open [`snowbody.html`](snowbody.html) here on GitHub, press *Download raw file* (it is about 100 MB), then double-click it. Chrome or Edge work best. Your friends need the same file.

## Race your friends

1. One of you presses **Race → With friends → Start a room** and gets a **6-digit code**.
2. Everybody else opens their own copy, presses **Race** and types the code. Up to 10 riders fit in a room.
3. Whoever started the room picks the course, the riding and the weather, and starts the race.

## How to ride

| | Keys | |
|---|---|---|
| Turn | <kbd>←</kbd> <kbd>→</kbd> | One is your heel edge, the other your toe edge |
| Stop | <kbd>↓</kbd>, with <kbd>←</kbd> or <kbd>→</kbd> to choose the edge | The board swings across the hill and scrapes to a stop |
| Stop without braking | Hold <kbd>←</kbd> or <kbd>→</kbd> | The turn takes you across the hill until you stand |
| Faster | <kbd>↑</kbd> | You tuck |
| Jump | Hold <kbd>Space</kbd>, let go | Turn in the air to spin, hold Space again to grab |
| Snowball | <kbd>F</kbd> | At whoever is in front of you |
| Boost | <kbd>Shift</kbd> | In Arcade riding only |
| Ride from your chair with the camera | <kbd>C</kbd> | |
| Sound | <kbd>M</kbd> | |

New to it? **Race → On your own → Learn to ride** teaches turning, three ways to stop, and jumping, one step at a time.

**Real or Arcade.** In *Real* nobody steers for you: turns stop you, edges catch if you drop on to the wrong one while sliding sideways, and there is no boost. *Arcade* helps you stay on the piste.

**It snows now and then.** New snow makes the piste slippery: edges hold less and stops take about half as long again.

**Riders are solid.** Run into somebody and you both fall.

## Move with your camera

- **Ride with your body**: stand sideways, lean over your toes and heels, hands up to stop. The rider copies your body.
- **Ride from your chair**: your face and shoulders are enough. Lean to turn, duck and come up to jump, hands up to stop.

The picture is only looked at inside the page. No video is ever sent anywhere.

## What needs the internet

Only rooms. Everything else works with no network at all.

A room needs two things from the network: it has to reach PeerJS's free public service, which introduces the computers to each other, and it has to let those computers talk. Many school networks allow that, some don't, and no file can change that. If a room won't connect, the game says why; a phone hotspot usually works.

## For whoever wants to change it

`python3 build.py` puts everything in `src/` and `assets/` into `snowbody.html`. It needs nothing but Python 3.

| | |
|---|---|
| `src/rooms.js` | Rooms, codes, connections |
| `src/riders.js`, `src/crash.js` | The others on the mountain, and running into them |
| `src/play.js`, `src/course.js`, `src/rivals.js` | Races, gates, the computer's riders |
| `src/real.js`, `src/weather.js` | Realistic riding and its school, snowfall |
| `src/chair.js`, `src/mirror.js`, `src/goggles.js` | The camera |
| `src/panel.js`, `src/panel.css` | Everything on the screen |
| `src/music.js` | The music |

Tests, with Playwright and the `peer` package installed: `node test/ride.cjs`, and the others in `test/`.

## Whose work this is

The mountain, the rider, the snow and the riding come from **Snowbody**, a game somebody else made and published as a Claude artifact. I found no licence with it, so ask its author before you use those parts elsewhere. This repository adds rooms, races, the computer's riders, realistic stops, weather, crashes, the chair camera and the new screens.

Music, all given to everybody (CC0) on OpenGameArt: *Black Diamond* by Joth, *Hyper Ultra-Racing* and *Awake! (Megawall-10)* by cynicmusic. Rooms use [PeerJS](https://peerjs.com) (MIT), body tracking uses Google's MediaPipe models (Apache 2.0). The game's own list of credits is behind *Credits* on its first screen.
