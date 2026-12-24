# Snowbody, the race

![The first screen: the name, the menu, a rider on the summit, and “Motion sensing ready” in the corner](docs/title.webp)

A 3D snowboarding game in **one file**. Download `snowbody.html`, open it, ride. Nothing to install.

**Newest version: 7**, from 24 December 2026. The game says at the bottom left of its first screen which one you have.

When you open the file, a progress bar shows what Snowbody is preparing. It unpacks the bundled files and builds the mountain, courses and riders before the menu appears. This takes longer on slower graphics cards. You can ride again or return to the menu without repeating the load. The camera stays off until you choose a body control.

**To get it:** open [`snowbody.html`](snowbody.html) here on GitHub and press the download arrow at the top right of the file (*Download raw file*, about 100 MB). Then double-click it. Chrome or Edge work best. Your friends need the same file.

**If you had it before:** delete the old file first. Otherwise your browser calls the new one `snowbody (1).html`, and it's easy to open the old one by mistake. From version 5 on the game tells you when there is a newer one, and one click puts it into your downloads.

| Version | What was new |
|---|---|
| 7 | Load game assets before the first ride, with a progress bar |
| 6 | Seated steering follows the shoulders, the camera preview stays in sync, and tracking does less work during races |
| 5 | The version number, the update button, and a room shows who has an older file. Whoever played before gets a street outfit, too |
| 4 | Street outfits, caps and shades |
| 3 | The main menu, the logo, motion sensing in the corner |
| 2 | Real people, a leader who runs the room, lives and teams, settings |
| 1 | Races with friends by a 6-digit code, realistic riding, snowfall, music |

## Race your friends

1. One of you presses **Race with friends → Start a room** and gets a **6-digit code**.
2. Everybody else opens their own copy, presses **Race with friends** and types the code. Up to 10 riders fit in a room.
3. The leader of the room sets the rules and starts the race.

**The leader controls everything:** race, knockout or tricks; the course, down to its length; how many lives everybody has; two to four teams; whether the race ends with the first one down or with everybody; real or arcade riding; the weather; crashes and snowballs on or off; who is in which team; who gets removed; and when it starts and stops.

Whoever opens the room leads it, and can hand the lead to somebody else. There are also two **leader codes**, typed into the room's menu:

- The room's own four digits, which the host sees and can pass on.
- One secret code that takes the lead in any room. It is not written down anywhere in here, only a one-way hash of it is, in `src/leader.json`. To set your own: `python3 build.py --leader "your new code"`, then give everybody the new file.

Whoever takes the lead, everybody in the room is told.

## Your rider

![Five riders in street clothes: yellow track suit, sunset hoodie, red hoodie, blue varsity jacket, green flannel](docs/outfits.webp)

**Your rider**, on the first screen: boy or girl, an outfit in one of ten colours, what is on the head and in front of the eyes, skin tone, hairstyle and hair colour. Your friends see what you chose.

| Outfit | |
|---|---|
| Snow | The snow jacket and snow trousers |
| Hoodie | Zip hoodie with the game's name on the back, black cargos |
| Varsity | Felt jacket with leather sleeves and your number on the back, blue jeans |
| Flannel | Checked shirt over a grey hood, work pants |
| Track | Track suit with two stripes |
| Sunset | Hoodie with palms in front of a low sun, white cargos |

On top of that: nothing, a beanie, a cap or a cap turned round, and goggles or shades. The outfits are drawn for this game, there are no real brands on them.

## How to ride

![A race: places, time, lives, speed, and which edge the board is on](docs/race.webp)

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
| Change the view: normal, close, far, helmet | <kbd>V</kbd> | |
| Open the menu | <kbd>Tab</kbd> | |
| Sound | <kbd>M</kbd> | |

Every key can be changed in **Settings**.

New to it? **Learn to ride**, on the first screen, teaches turning, three ways to stop, and jumping, one step at a time.

**Real or Arcade.** In *Real* nobody steers for you: turns stop you, edges catch if you drop on to the wrong one while sliding sideways, and there is no boost. *Arcade* helps you stay on the piste.

**It snows now and then.** New snow makes the piste slippery: edges hold less and stops take about half as long again.

**Riders are solid.** Run into somebody and you both fall.

## Motion sensing

With a webcam your body is the controller. The corner at the top right always says how it stands:

| It says | That means |
|---|---|
| **Motion sensing ready** | There is a camera, and it can be used. Click to turn it on |
| **Motion sensing on** | Your rider does what you do |
| **Motion sensing: can’t see you** | It is on, but you are out of the picture, or it is too dark |
| **No camera found** | Plug one in and it works at once |
| **Camera blocked** | Allow it beside the address bar |

Choose how on the first screen, under *Steer with*, or with a click on the corner:

- **Body, sitting** works with your face and both shoulders in view. Sit upright and look ahead for two seconds while the game learns your centre. Lean left or right to turn. Duck to tuck, then sit up quickly to jump or slowly to keep riding. Raise both hands above your shoulders to stop. If you move your chair, choose **Scan again** in the Motion menu.
- **Body, standing**: stand sideways as on a board, lean over your toes and heels, bend your knees, both hands up to stop. The rider copies your whole body.

The picture is only looked at inside the page. No video is ever sent or kept.

## Does it work on this computer?

**Settings → This computer** has the answers: motion sensing, graphics (which card is used, and how fast), friends (press *Test* to find out whether this Wi-Fi lets you race with others) and sound.

The graphics adapt while you play: a weak laptop gets fewer pixels and simpler shapes until it runs smoothly, a strong PC with a big screen gets everything. **Settings → Graphics** sets it by hand, from Low to Ultra.

## What needs the internet

Only rooms. Everything else works with no network at all.

A room needs two things from the network: it has to reach PeerJS's free public service, which introduces the computers to each other, and it has to let those computers talk. Many school networks allow that, some don't, and no file can change that. If a room won't connect, the game says why; a phone hotspot usually works.

## For whoever wants to change it

`python3 build.py` puts everything in `src/` and `assets/` into `snowbody.html`. It needs nothing but Python 3.

Raise the number in `src/version.json` with every new `snowbody.html` you push. When it starts, the game reads that file here on GitHub to see whether there is a newer version. It sends nothing, and it doesn't need an answer.

| | |
|---|---|
| `src/boot.js` | Unpacks the game, prepares the motion model and coordinates startup |
| `src/rooms.js`, `src/rules.js` | Rooms, codes, connections; the rules, and who leads |
| `src/people.js`, `src/wardrobe.js` | The people, and choosing one |
| `src/street.js` | The street clothes, caps and shades. They are made while the game runs, so they hardly take any room in the file |
| `src/riders.js`, `src/crash.js` | The others on the mountain, and running into them |
| `src/play.js`, `src/course.js`, `src/rivals.js` | Races, gates, the computer's riders |
| `src/real.js`, `src/weather.js` | Realistic riding and its school, snowfall |
| `src/home.js`, `src/stage.js` | The first screen, and its camera |
| `src/motion.js`, `src/check.js` | What the corner says about motion sensing; what this computer can do |
| `src/chair.js`, `src/seated.js`, `src/mirror.js`, `src/goggles.js` | Riding by camera |
| `src/office.js`, `src/settings.js` | The menu; graphics, keys, views, sound |
| `src/panel.js`, `src/panel.css` | What lies over the picture while riding |
| `src/news.js`, `src/version.json` | Which version this is, and getting a newer one |
| `tools/people/make.py`, `tools/logo/make.py` | Make the people and the logo with Blender |
| `src/music.js` | The music |

To check the seated controls and camera loop without a webcam, run `node test/seated.cjs` and `node test/camera.cjs`. To test the actual pose model, set `FILM` to a Chromium-compatible MJPEG file of a person sitting still, then leaning in both directions, and run `node test/chair.cjs`.

With Playwright installed, run `node test/preload.cjs` after a build to check the loading screen, the first ride and the return to the menu. The menu and multiplayer tests also use the `peer` package.

## Whose work this is

The mountain, the rider, the snow and the riding come from **Snowbody**, a game somebody else made and published as a Claude artifact. I found no licence with it, so ask its author before you use those parts elsewhere. This repository adds rooms, races, new people, street clothes, the computer's riders, realistic stops, weather, crashes, motion sensing from a chair, the logo and all the screens.

The people come from [MakeHuman](https://github.com/makehumancommunity/makehuman)'s free models (CC0), put together with Blender.

Music, all given to everybody (CC0) on OpenGameArt: *Black Diamond* by Joth, *Hyper Ultra-Racing* and *Awake! (Megawall-10)* by cynicmusic. Rooms use [PeerJS](https://peerjs.com) (MIT), body tracking uses Google's MediaPipe models (Apache 2.0). The game's own list of credits is behind *Credits* on its first screen.
