# DDR Tools User Manual

## What is this?

[DDR Tools](https://ddr.tools/) is a versatile web app designed for the needs of the dance game community. That is, fans of _Dance Dance Revolution_ and other similar games.

The app's primary feature is **Card Draw**, or the ability to pull a few random selections from the hundreds of possible songs in the game. This is most often used in tournament play to decide what songs competitors should play when facing off against each other.

# Card Draw

DDR Tools has song data available from a variety of different games. Each [draw config](#settings) picks one from its _Game Data_ menu, and you can also [import packs from ITG/SM5](#sm5itg-imports). If there are other games you would like to see the app support, [please reach out](#contact)!

![Screenshot of the game selection menu](images/game-selection.png)

## Basics

Clicking "Draw!" in the top right corner will ask you to pick a settings preset, and pick between entering a match title and player names manually, or import a match from a start.gg or [Blame the Pads](https://www.blamethepads.com/) bracket. Once confirmed, a new _match_ will be created with one _set_ of charts, selected at random based on the chosen settings. Each card can be clicked to access a menu of [actions](#actions).

![Screenshot of 3 cards representing charts from StepManiaX](images/cards.png)

All matches and drawn sets are automatically saved and will persist after the page is closed or refreshed.

Additional sets can be drawn within a single match, and kept separately, or merged together into a single set later.

## Settings

The app has many detailed settings giving you fine-grained control over exactly which songs and charts are picked from the selected game. Access the settings page with the gear button in the top right.

Settings are grouped into sections: _Draw configs_ manages your presets, _Event rules_ (_Global Settings_ in classic mode) applies across all draws, and _This Browser Only_ stores your personal display options. Event mode also adds _Integrations_ (for start.gg and Blame the Pads) and a link to the [stream dashboard](obs.md).

Some of the less self-explanatory settings are described below.

![Screenshot of the settings page, open to a draw config](images/settings-page.png)

<dl>
<dt>Free picks
<dd>Adds extra empty placeholder cards to the beginning of each draw which can be replaced with player picks.

<dt>Reorder by pick/ban
<dd>Moves charts to the beginning or end of the set when charts are protected or vetoed.

<dt>Picks must match draw options
<dd>Limits charts selected in a free/pocket pick action to those that match current draw settings.

<dt>Card order
<dd>How a finished draw arranges its cards: "In drawn order" leaves them as the draw produced them, "By chart level" sorts by difficulty level from lowest on the left to highest on the right, and "Shuffled" randomizes them. Free pick placeholders lead the set whichever order is chosen, and a draw that merges several sets into one is arranged as a single set.

<dt>Use granular levels
<dd>Some game data (DDR A3) has additional, more granular comunity-provided difficulty level available for use. (SanbaiIceCream Tiers) When this setting is enabled "Lvl Min" and "Lvl Max" can be set to sub-level values, and sub-level buckets are available within the Weighted Distribution settings.

<dt>Hide vetoed charts
<dd>When players take a veto action on a chart, hide from view it completely, rather than simply marking it as vetoed.
</dl>

### Weighted Distributions

The weighted distribution options allows manual control over the probabilities for charts of any specific difficulty level to be drawn.

Without this setting enabled, each individual chart matching the level range and filters has an equal chance of being drawn. In other words, it is equivalent to configuring the "weight" of each difficulty level to the number of possible charts contained within it.

> Consider a hypothetical scenario: The configured settings allow for charts to be drawn with the following counts by difficulty level.
>
> |       Lvl |   Count |
> | --------: | ------: |
> |        18 |      30 |
> |        19 |      30 |
> |        20 |      20 |
> |        21 |      15 |
> |        22 |       5 |
> | **Total** | **100** |
>
> In this scenario there is a 5% chance _any single drawn card_ will be a lvl 22 chart. In a single 3 card draw, there will be a 14.4% chance of seeing at least one 22.
>
> For the curious, I have another page with much more on [the probability math behind card draw](probabilities.md).

![Screenshot of weighted distribution settings](images/weights.png)

The weighted distribution options allows you to replace the natrual chances of specific levels with artificial ones. The calculated chance of _any single drawn card_ being drawn at a specific difficulty level is displayed next to the corresponding input.

<dl>
<dt>Force Expected Distribution
<dd>Reduces randomness by preventing any outlier draws that contain more than the expected number of charts of each difficulty level. (e.g. For the above example, this would limit a 3 card draw to either zero or one level 22 chart.)

<dt>Group cards into this many buckets
<dd>A very versatile setting. At lower numbers it will combinine charts across multiple levels into fewer "difficulty buckets" that span several levels, or at higher numbers (when combined with "Use granular levels") can divide individual levels down into sub-level ranges that can be weighted differently.
</dl>

## Actions

Clicking any drawn card will open a menu of actions that can update the state of the card.

![Screenshot of a menu full of actions](images/card-actions.png)

<dl>
<dt>Protect and Veto (Pick/Ban)
<dd>
Tournaments often provide players some choice in which songs are played using protect and veto actions. By default, a protect will move the chart to the beginning of the set, and a veto will move it to the end. A tag will be left on the card indicating which player took the action.
<dt>Redraw
<dd>Replaces the selected card with a new one, randomly selected according to the current settings. When used with weighted distributions, the "Force expected distribution" option is not applied to the redraw. (It does not take into account the other songs already in the set, instead treating it as a standalone single-card draw.)

<dt>Pick Winner
<dd>Leaves a tag on the card to indicate which player was victorious. This is the only action that can be taken on cards that already have been protected or replaced by a pocket pick. Once a winner is marked, the card's other actions are no longer offered until the winner's tag is removed.

<dt>Pocket Pick
<dd>
Some tournaments may also a "pocket pick" where a players freely picks a chart of their choice to replace one of the drawn cards. Upon selecting this action, a search overlay opens to quickly find the intended song. This also leaves a tag on the card indicating the acting player.

![Screenshot of song search](images/song-search.png)

</dl>

## Keyboard and Arcade Controls

Draws can be run without a mouse:

- `N` opens the new draw dialog, and `Enter` in its title field creates the draw.
- The arrow keys move between cards. Up from the top row leads to the "Draw!" button, and down leads back.
- `Enter` or `Space` opens the menu of actions for a card.
- `1` to `9` open the same menu on behalf of that player, so an action applies to them without asking who.
- `Escape` closes menus and dialogs.

The buttons of an arcade cabinet can do the same, whether they reach the computer as key presses or as gamepads. Assign them under _Button Mapping_ in the _This Browser Only_ settings. There are two sides, each with four directions, an accept button, and a back button, and either accept button can be set to always act for a particular player. A key assigned here stops doing anything else, including typing in text fields.

Accept steps through the options of a dropdown. Gamepads are told apart by the order they were first used in, so if two of them trade sides after a restart, assign them again.

# Networking

Event mode shares draws between devices over the internet as they happen. Several people can run draws for the same tournament, while the stream shows each match with [OBS sources](obs.md). Create an event at [next.ddr.tools](https://next.ddr.tools/), then share its admin link with whoever is helping, and its observer link with everyone else.

See: [Sharing an Event](networking.md)

# Integrations

Event mode can fill in matches and players from start.gg or Blame the Pads, including gauntlets of more than two players scored on points.

See: [Integrations](integrations.md)

# Other Features

## Player Labels

Every match can have a title and any number of players. Enter them in the "New Draw" dialog, or pick a match from a bracket there to have them filled in for you.

![Screenshot of the New Draw dialog with a title and two players](images/new-draw.png)

They appear above each drawn set along with each player's win count. You can change them later via "Edit Title & Players" in the match menu, or hide them by turning off "Show player & round labels on draws" on the settings page.

![Screenshot of player labels on a drawn set](images/player-labels.png)

## Preview Eligible Charts

Each draw config has an "Eligible charts" tab beside its settings, which lists all charts that _could be drawn_ by current settings along with a histogram chart to provide a quick summary of the overall difficulty pool. First and foremost, it allows easy review of the current song data and helps catch issues. Any special song categories like "Unlockable songs" can be shown separately to confirm the appropriate categorization.

Second, it can also be handy to summarize an entire game's song library by using the settings to include all charts, or to view the subset of a game's charts that are used according to specific tournament settings.

![Screenshot of the eligible charts tab](images/eligible-charts.png)

### Export Chart Data

While viewing the list of eligible charts, the "Export Chart Data" button (icon only for mobile devices) will save the current list of charts as a CSV file for future reference or data processing.

## Save as Image

Each drawn set has a camera icon in the top right. This saves an image of the current set with a transparent background suitable for use in stream layouts and other such designs. Resize your browser window to adjust the aspect ratio of the generated image.

## Save/Load Settings

Draw configs can be exported to and imported from JSON, making them easy to share or edit by hand. Find "Import configs…" and "Export configs…" in the menu next to "New" above the config list, or export a single config from its own menu.

![Screenshot of the import and export menu above a list of draw configs](images/save-load.png)

## Use as OBS Layer

The app is aware of when it is loaded into an OBS Browser Source and will automatically remove its own background elements to better blend into a stream layout. (I recommend cropping out the top toolbar.) DDR Tools is fully usable within the browser source "Interact" window, but for an event you'll have an easier time with the dedicated [OBS sources](obs.md), which follow along with draws made on any other device.

## SM5/ITG imports

Drag and drop an ITG pack folder or `.zip` file into the browser window to import it, or choose "Create custom data…" at the bottom of a config's _Game Data_ menu. The pack is published as a custom data set so everyone in the event can draw from it.

![Screenshot of a dialog confirming a song pack import](images/local-import-dialog.png)

The app has special support for tiered packs as used in some tournaments where each song title includes a tier tag `[T01] Song Name`. When importing in tiered mode, the draw settings will allow you to draw charts based on the given tier rather than the chart difficulty levels.

You can also build a pack directly into a local development copy of the project.

In a terminal:

```sh
# Switch directories into the project
cd DDRCardDraw

# Install project dependencies
yarn

# import a local ITG song pack into a song data file
# providing a stub name without spaces
yarn import:itg path/to/pack/folder some-stub-name

# OR, if importing a tiered pack
yarn import:itg path/to/pack/folder some-stub-name tiered

# then you have a choice of either of the following:

# start a local development server.
# card draw will be available at http://localhost:8080
yarn start

# prepare a build usable elsewhere
# static HTML/CSS/JS output in dist/* can be hosted anywhere
yarn build
```

# Contact

DDR Tools is primarily developed by me, Noah Manneschmidt, aka Cathadan. I'm open to contact on a variety of platforms:

- [DDR Tools Discord](https://discord.gg/QPyEATsbP7)
- [Facebook Messenger](https://m.me/noah.manneschmidt)
- [The Fediverse](https://mastodon.content.town/@noahm)
- Here on Github, via Discussions, Issues, or Pull Requests
