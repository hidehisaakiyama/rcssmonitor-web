# rcssmonitor-web

A browser-based monitor for the [RoboCup Soccer Simulator](https://github.com/rcsoccersim) 2D server (rcssserver).

It follows the features and the look of [rcssmonitor](https://github.com/rcsoccersim/rcssmonitor):

- Watch live games by connecting to rcssserver over WebSocket with the JSON monitor protocol (`(dispinit version -1)`), with rcssmonitor's referee commands (kick off, drop ball, free kicks, cards, play mode changes).
- Replay game logs (`.rcg` / `.rcg.gz`) in JSON and text (v4–v6) formats, with rcssmonitor's player controls: from a file, from a URL, or from the lists of game logs on GitHub and on web servers such as archive.robocup.info.
- The 2D field drawn like rcssmonitor, its preference dialog (Show, Canvas, Color, Font), the player type list and its keyboard shortcuts.

It adds a 3D view of the game (not in rcssmonitor): cameras from the broadcast angle to the selected player's eyes, the overlays of the 2D view, human figures, and more (see below).

It is meant for servers on the same machine or the local network; connections over the Internet and TLS (`wss://`) are not supported.

## Getting it

> **Beta.** The current release is the pre-release 20.0.0-beta.8. The major version follows rcssserver: version 20 is the asio-based rcssserver, the first with WebSocket connections. The stable 20.0.0 will be released after rcssserver 20.0.0.

- **Single HTML file**: download `rcssmonitor-web-vX.Y.Z.html` from the [releases](https://github.com/hidehisaakiyama/rcssmonitor-web/releases) and open it from disk (`file://`). It replays logs and connects to servers anywhere on your LAN.
- **GitHub Pages**: https://hidehisaakiyama.github.io/rcssmonitor-web/ for replaying logs and for servers on `localhost`. A page served over HTTPS cannot open plain `ws://` connections to other machines.
- **Your own web server**: unpack `rcssmonitor-web-vX.Y.Z-dist.zip` from the releases.

It runs in current Chrome and Firefox (with an AMD GPU on Linux, see [Known issues](#known-issues)). Settings are kept in the browser (localStorage).

## Server requirements

A rcssserver build with WebSocket support: the asio-based rcssserver, to be released as version 20 (its development builds report 19.0.0). The WebSocket port is disabled by default; enable it when starting the server:

```sh
rcssserver server::ws_port=6080
```

If `server::ws_allowed_origins` is set, it must include the origin of the page. A page opened from disk sends `Origin: null` (`"server::ws_allowed_origins='null'"`).

Changing the play mode from the monitor needs the coach mode (`server::coach=true` or `server::coach_w_referee=true`).

## Usage

- **Logs**: File > Open Game Log (Ctrl+O), the open button, or drop a file on the window. File > Open Game Log from URL downloads a log from the web and opens it; so does the URL parameter `log` (below). The server of the log must let other sites read it (CORS), and a page served over HTTPS cannot read `http://` URLs other than `localhost`. Files in public GitHub repositories can be given by their page (`https://github.com/OWNER/REPO/blob/BRANCH/PATH`) or raw link; they are read from `raw.githubusercontent.com`, or from `media.githubusercontent.com` if stored with Git LFS. When the log cannot be read, the status bar offers a link to download it; open the saved file. A log that cannot be opened is told in an error dialog too, which has the download link when the page may not read the URL; binary logs (versions 1 to 3) are not read (rcssmonitor reads them). File > Browse Game Logs (Ctrl+Shift+B) lists the game logs of its sources by directory, with the date, the teams, the score and the size of each game; a click on a column's header sorts by it, and a double click, Enter or Open opens a game, the dialog staying open for the next one. The sources are the public GitHub repository rcsoccersim/RoboCup2026 and the 2D logs of archive.robocup.info at first; Add... adds a public repository on GitHub (`OWNER/REPO`, `OWNER/REPO@BRANCH` or its URL) or the URL of a directory listed by its web server (h5ai, or a page of links such as Apache's or nginx's; the server must let other sites read it, CORS), and Remove removes one; the list of sources is kept in the browser. A repository is read with GitHub's API, which allows 60 requests an hour without an account, and kept in the browser for an hour; a directory of a web server is read when it is opened, and kept for a day (Reload reads them again). The fields above the list filter the games: a team (on either side, the left or the right), its opponent, its result (the winner of a penalty shootout wins) and a range of days (From and To, when checked); Clear shows all again.
- **Live**: Monitor > Connect to ... (host, port and path; the default is `localhost:6080/monitor`), or Monitor > Connect (Ctrl+C) to connect again to the last server. While connected, the view follows the newest frame (live mode, Ctrl+L); step back to look at earlier frames. Live Delay (the tool bar's button after Live Mode, Monitor > Live Delay, or Delay in Live on the Show tab of View > Preference; off by default) draws a live game some seconds behind its newest frame, 2D and 3D, the score and the time together: 3 seconds by default, 1 to 7 in steps of 0.5 (Seconds in the same group, or `?live_delay=3` as rcssmonitor's `--live-delay 3`; 0 turns it off). The tool bar shows how far behind (e.g. `LIVE -3.0 s`). The referee's operations reach the server at once, while the view shows the game some seconds ago; their messages say so. When the connection ends, the frames behind are drawn to the end.
- **Referee**: the Referee menu, and the pop-up menu of the field (right click) for commands at a point. In 3D, a right click on a player aims at that player (for the cards) and its feet; on the ground, at the point on the pitch or its margin.
- **View**: View > Preference (Ctrl+V), View > Player Type List (Ctrl+H), Help > Shortcut Keys. View > UI Color Scheme makes the menus, the tool bar, the dialogs and the status bar light or dark, or follow the system (the default); the field keeps its own colors.
- **3D view**: View > 3D View (D), with eight cameras under View > 3D Camera (E for the next one): free (drag to turn, Shift+drag to move, middle-button drag to zoom), broadcast, two close-ups that follow the ball or the selected player from nearer (12 m by default; Z and X or the Camera tab of View > Preference change the distance, and the tab the elevation), top, behind either goal, and the selected player's. As in 2D, the wheel steps the frames and Z, X (and Ctrl+Z) zoom: the camera nearer or farther, back to its own distance with another camera. I puts the free camera where it sees the whole pitch from the side, Ctrl+I at the next of nine viewpoints of the whole pitch (from the far side, behind either goal, high above, the four corners; also in View > 3D Camera and the tool bar). It needs WebGL. As in 2D, lines in the circle on the ground show each player's body and face directions, and the overlays of the Show tab are drawn on the ground (the focus point with the lines of the same observation noise, and all players' with All Focus Points, as in 2D; the catch, tackle and kick areas, pointto, the offside lines, the ball's path, the player types), and the stamina and its capacity are bars above the heads. The player camera looks over the player's shoulder, turns smoothly with its face and draws only what rcssserver tells the player; the Camera tab of View > Preference sets other styles (e.g. at the eyes, or drawing everything). The goal nets, the boards around the pitch and the banners floating behind the goals are in the team colors (the boards and the banners can be hidden), and a compass and a minimap can be shown (the 3D tab of View > Preference). The players cast shadows from the sun (the 3D tab: Shadows; not from the top camera): by default a soft ellipse under each player, which costs almost nothing; Detailed draws the shapes of the players and the goals from a shadow map. The grass is mowed in stripes; Realistic grass turns the stripes light or dark by the way the camera looks and adds the blades near the camera, patches and the grass worn in the goal mouths. A sky and stands along both touch lines and behind both goals, with a crowd in the team colors toward each team's end, surround the pitch (each can be hidden in the 3D tab), and the ball has the pentagons of a football and rolls. The ball is drawn at its real size (0.085 m) by default; the 2D view's Ball size is its own, and the Players & Ball tab sets a larger one for the 3D view. To find a small ball, a ring on the ground (0.7 m by default) and a trail like a contrail over its last cycles go with it (the Players & Ball tab: Ball). In log replay, the ball can fly in the air, although today's server has no height (the Players & Ball tab: Ball, Flight, or `?ball_flight_3d=on`; off by default): a kick is lofted when the log gives a reason (a long ball, a corner or a goal kick, a cross, opponents near its way that did not touch it), low enough for the next player to touch it and under the crossbar into a goal, then it bounces. It is a guess from the next touch of the ball, the same as rcssmonitor's. In a live game, whose next touches are not known yet, it flies only with Live Delay (see Live): a kick whose next touch has not come when it is drawn stays on the ground; with the delay of 3 seconds, nearly every kick flies as in log replay. The players can be drawn as human figures that walk, run, kick, tackle, catch and fall when fouled by the log (also when stepping back) (the Players & Ball tab: Players, Model): Mannequin, a mannequin all in the team color (the CC0 Mannequin by Quaternius), or Human, people in uniforms (the CC0 Universal Base Characters by Quaternius): a shirt and socks in the team color (or the color of the player's state), darker shorts and shoes, each player of its own body (a man or a woman; Bodies chooses men and women, men only or women only), hairstyle (and beard), skin and hair, the same for the same player of the same team in every game; from the player camera, a player whose number is not known for sure fades to a standard look. As in rcssmonitor 20, they walk and run with their feet kept on the ground at any speed and any way they go (backward and sideways by clips of motion capture, the hips turned toward the way between them), lean as they speed up, slow down and turn, and standing, step as they turn, the legs following the body; they kick at the moment the foot meets the ball (a touch, a pass or a shot, the foot reaching the ball), slide in a tackle and get up from it, and get up from the ground after a foul, by clips of motion, to end when the player can go again, turn the head by the neck, and a goalkeeper crouches for a low ball and raises the hands for a high one (with the ball flying; today's logs have no height, so the catches are low); a live game is drawn in 3D two cycles behind the newest frame, so that the actions show as in log replay; they are life size by default, each player as tall as its type's reach, and Figure Scale (0.8 to 1.5) makes them larger to be seen from afar. The 3D tab can show the frames per second (with the GPU's time of a frame where the browser gives it) and turn off the smooth edges, so that a slow GPU has less to do; a change of the smooth edges takes effect the next time the page is opened (see Known issues). The items of the three tabs of the 3D view tell their details in tooltips (a dotted line under the text); Descriptions at the bottom of the dialog shows them under the items, and is on from the start on a touch screen.

URL parameters stand in for rcssmonitor's command line options, with the same names (also written with `-`). For example:

```
rcssmonitor-web.html?connect=1&server_host=192.168.0.10&server_port=6080&auto_reconnect_mode=on
rcssmonitor-web.html?show_view_area=on&show-offside-line=on&grid_step=10&field_brush=1fa01f&timer_interval=50
https://hidehisaakiyama.github.io/rcssmonitor-web/?log=https://example.org/logs/game.rcg.gz
```

`log` opens the log at that URL, as a log file on rcssmonitor's command line does (it comes before `connect`). A link with it shows a game in one click. Escape `&`, `#` and `+` in the log's URL (`encodeURIComponent`).

Values given in the URL apply to that page; they are not saved unless changed afterwards. See [docs/parity.md](docs/parity.md) for the full list and for how each rcssmonitor feature and key is handled.

## Known issues

- **Chrome on Linux with an AMD GPU**: with Chrome's default graphics (ANGLE on OpenGL, through Mesa's radeonsi driver, e.g. on Ubuntu 24.04), the GPU may hang while the 3D view is drawn, and the desktop session end (seen with the integrated GPU of an AMD Ryzen 7000 processor). It is a problem of Chrome with the driver, reported for other Chromium-based applications too. It did not happen with ANGLE on Vulkan (Choose ANGLE graphics backend: Vulkan in `chrome://flags`, or Chrome started with `--use-angle=vulkan`), nor in Firefox. Making WebGL contexts again and again set it off, so a change of Smooth Edges (the 3D tab of View > Preference) takes effect the next time the page is opened, without a new context.

## Development

Requires Node.js 24 (see `.nvmrc`). The `.npmrc` makes npm pick only versions published at least 14 days ago (`min-release-age`); `npm ci` installs the lock file as it is. See [docs/release.md](docs/release.md) (Japanese) for upgrading the dependencies.

```sh
npm ci                # install dependencies
npm run dev           # start the development server
npm run build         # multi-file build for GitHub Pages (dist/)
npm run build:single  # single-file build (dist-single/rcssmonitor-web.html)
npm run lint          # ESLint
npm run format:check  # Prettier
npm run typecheck     # TypeScript
npm test              # unit tests (Vitest)
npx playwright install chromium firefox  # once, for the end-to-end tests
npm run test:e2e      # end-to-end tests on the single-file build (run build:single first)
npm run test:e2e:firefox  # the same in Firefox only (it needs a display for WebGL; CI uses xvfb-run)
npm run replay-server -- test/fixtures/json-sample.rcg.gz  # a stand-in server on port 6080
```

The replay server plays a game log to monitors as rcssserver does with `server::ws_port`, and prints the commands it receives. See [tools/replay-server/README.md](tools/replay-server/README.md).

See [docs/plan/](docs/plan/) (Japanese) for the plans, starting with [docs/plan/2026-11-07-00_development.md](docs/plan/2026-11-07-00_development.md), [docs/todo.md](docs/todo.md) (Japanese) for the work left for later, [docs/protocol.md](docs/protocol.md) for the protocol notes, [docs/parity.md](docs/parity.md) for the feature comparison with rcssmonitor, and [docs/release.md](docs/release.md) for making a release.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE). Parts of the drawing and log-parsing logic are ported from rcssmonitor, which is also licensed under the GPL.

The tool bar icons are rcssmonitor's, ten of which come from [soccerwindow2](https://github.com/helios-base/soccerwindow2); both are licensed under GPL-3.0-or-later. The human figures are the Mannequin of the [Universal Animation Library [Standard]](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius (CC0 1.0), and the people (Human) the bodies and hairstyles of the [Universal Base Characters [Standard]](https://quaternius.com/packs/universalbasecharacters.html) by Quaternius (CC0 1.0), moved by the Mannequin's motion; they walk and jog backward and sideways by a cycle each of [the 100STYLE dataset](https://www.ianxmason.com/100style/) by Ian Mason (CC BY 4.0; Neutral, cut, looped and thinned to 30 fps, as rcssmonitor bundles them), and slide and get up by the [Universal Animation Library 2 [Standard]](https://quaternius.com/packs/universalanimationlibrary2.html) by Quaternius (CC0 1.0); their motion is ported from rcssmonitor 20. The idea of the ball flying in the air in log replay, rcssmonitor's, comes from Hatakeyama et al., a log visualization system for soccer analysis, JSAI SIG technical report SAI-047, 2024 (in Japanese), https://doi.org/10.11517/jsaisigtwo.2023.SAI-047_05.
