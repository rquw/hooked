# HOOKED

Nine party games, one button. Hold to swing, let go to fly.

**[Play it here](https://rquw.github.io/hooked/)**

![](preview.png)

One screen is the host. Phones join it and turn into one big button. Whoever sits at the screen plays along with any key. Up to eight at once, whoever comes later waits in line and gets the next free seat.

| | |
|---|---|
| **CROWN** | Hold the crown for 20 seconds. |
| **BOMB** | Pass it on before it goes off. The redder, the sooner. |
| **LAVA** | It rises, and the pegs give way. The redder, the weaker. |
| **CUT** | Fly through other people's ropes. |
| **GOAL** | One ball, everybody for themselves. Last touch scores. |
| **COINS** | Collect ten. Ram people and they drop some. |
| **TAIL** | Everybody drags a tail. Do not touch the others. |
| **SMASH** | Knock the others off the platform. |
| **HOLE** | A black hole pulls and grows. Stay out of it. |

The ring in your colour shows which peg you grab next. It is always the closest one.

Out of lives? You fly on as a ghost and get in everybody's way. Catch the heart and you are back in.

## Join

With a phone: scan the code, or open the page and type the five digits.

At the screen itself: press any key. Every key is one player, the mouse is one too.

**LOCAL**: everybody is in the room and looks at the same screen. In the same wifi the phones talk to the screen directly.

**ONLINE**: everybody is somewhere else and sees the game on their own screen. Copy the link and send it to them.

## For streams

Turn on ONLINE and leave the code on screen. Your address stays private, all traffic goes through the server. The game goes on when another window covers it. Click on a player to remove them.

## Download

[Mac](https://github.com/rquw/hooked/releases/latest/download/HOOKED-Mac.zip) (macOS 13 or newer) and [Windows](https://github.com/rquw/hooked/releases/latest/download/HOOKED-Windows.zip) (10 or newer). Same game. LOCAL then runs in your wifi only and also works without internet.

The apps are not signed. On a Mac: open it once, then System Settings, Privacy & Security, Open Anyway. On Windows: More info, Run anyway. If your computer asks about incoming connections, allow them, otherwise phones cannot join.

## How it works

No engine and no build step, just JavaScript and a canvas. The world runs at 240 steps per second. Every press carries the moment it happened. The host goes back to that moment, applies it and catches up, so a slow connection does not cost anybody a swing. Online players run the same world themselves and see their own press at once.

- `js/world.js` rules and physics
- `js/view.js`, `js/letters.js` everything you see
- `js/host.js`, `js/pad.js` the screen and the phone
- `js/rooms.js` connections, `server/` the room server (one Cloudflare Worker), `app/` the downloads

To run it: any static web server in this folder, for example `python3 -m http.server`.

The code is there to read and to learn from. The sounds belong to the game and may not be used on their own.
