# Chess Tournament Director Hub

A zero-dependency, browser-based chess tournament management suite with three pairing formats, `localStorage` auto-save, a shared arbiter theme (including dark mode), and piece/board badges.

## Formats Included

* **Knockout Bracket (`knockout_bracket/`)**
    * Single-elimination double-leg (White & Black) bracket tree with Armageddon tiebreakers
    * Multi-round bye handling, seeded or shuffled entry, and an optional 3rd-place match
    * Sample player loader and champion summary banner
* **Round Robin (`round_robin/`)**
    * Single or double round-robin (home & away) scheduling using the circle/Berger rotation method
    * Live cross-table standings with head-to-head tiebreakers and custom Win / Draw / Loss scoring
* **Swiss System (`swiss_system/`)**
    * Continuous (infinite) or round-capped Swiss pairings with double-leg boards
    * Live leaderboard with Buchholz tiebreakers, win counts, opponent logs, custom scoring, and **Undo Last Round**

## Features

* **Persistence (`localStorage`):** Each format saves tournament state under its own namespace (`chess_hub_knockout_v1`, `chess_hub_rr_v1`, `chess_hub_swiss_v1`) with a **Resume Saved** banner and **Reset** action.
* **Theme & Dark Mode:** Shared warm ivory/forest-green/gold arbiter theme in `home_page/common.css` with a persistent dark mode toggle (`chess_hub_theme_v1`) and `tabular-nums` alignment.
* **Duplicate-Safe Player IDs & Escaping:** Players are tracked internally by ID rather than raw name strings, and rendered text is escaped to avoid HTML injection.
* **No Backend Required:** Plain HTML, CSS, and vanilla JavaScript.

## Project Structure

```text
chess_tournament/
├── index.html
├── home_page/
│   ├── common.css
│   ├── script.js
│   └── style.css
├── knockout_bracket/
│   ├── index.html
│   ├── script.js
│   └── style.css
├── round_robin/
│   ├── index.html
│   ├── script.js
│   └── style.css
└── swiss_system/
    ├── index.html
    ├── script.js
    └── style.css
