# Integrations

DDR Tools can pull matches and player names from start.gg and [Blame the Pads](https://www.blamethepads.com/), so nobody has to type them in. Integrations are part of event mode, so [create an event](networking.md) first.

Set them up under _Integrations_ on the settings page. They are saved in your browser only, so everyone who will be drawing matches needs to do this on their own device.

## start.gg

### Connecting

1. Create a personal token on the [start.gg developer page](https://start.gg/admin/profile/developer), then paste it into the api key field and press "Save".
2. Choose your event. Pick it from the list of tournaments you manage, or paste the address of its page on start.gg and press "Save".

### Head to head matches

1. Click "Draw!" and set "Players from" to "start.gg (h2h)".
2. Pick a match. If it isn't there yet, use the refresh button above the list.
3. As songs are played, mark each winner with [Pick Winner](readme.md#actions), or enter everyone's scores to have winners marked for you.
4. Choose "Save Winner to Start.gg" in the match menu to report the result. If two players are tied for the most wins, the songs are reported without completing the match.

### Gauntlets

A gauntlet is a group of players who all play the same songs, ranked by [points](#gauntlet-scoring). Each heat needs its own phase on start.gg:

- The phase's bracket type must be **Custom Schedule**. Other types are not listed.
- Players come from the phase's seeding, so seed them into it before drawing.
- One phase is drawn as one heat. If a phase is split into pools, everyone in it is still drawn together.
- Keep each phase to 32 players or fewer, as only the first 32 are loaded.

To draw a heat, click "Draw!", set "Players from" to "start.gg (gauntlet)", and pick the phase. A phase that has already been drawn is dimmed and can't be picked again unless you delete its match.

**Gauntlet results are not sent to start.gg.** Copy the final placements over from the [standings](#standings) by hand.

## Blame the Pads

Paste a link to your tournament, then choose "Blame the Pads" under "Players from" when drawing. There is no account to connect. Results are not sent back.

Gauntlet rounds pay out the points set on the round in Blame the Pads, and ignore the payout settings described below.

## Gauntlet Scoring

Gauntlets from either service are scored on points, and so is any custom draw with more than two players. Every song awards points by finishing place, and the player with the most total points leads.

### Entering scores

Choose "Edit Scores" from the menu of a drawn set. `Enter` saves a score and moves on to the next player. For StepManiaX, "Import Scores from SMX" can find recent plays for you to assign to each player.

### Standings

The "Standings" tab beside the scores shows each player's points per song and in total, across every set in the match. A song counts as soon as one player has a score on it. Players level on points share a place, and are listed in order of total score.

"Copy points" copies the points per song and totals as a table, ready to paste into a spreadsheet or refer to while entering results elsewhere.

To show standings on stream, use the [Gauntlet Standings](obs.md#gauntlet-standings) source.

### Payouts

"Gauntlet payout" under _Event rules_ sets the points for each place, listed from first place down. `n` stands for the number of players, and `…` (or `...`) at the end continues the pattern. A preview below the field shows what each place earns.

| Payout                       | With 5 players |
| ---------------------------- | -------------- |
| `n+1, n-1, n-2, …` (default) | 6, 4, 3, 2, 1  |
| `n, n-1, …`                  | 5, 4, 3, 2, 1  |
| `5, 3, 2, 1`                 | 5, 3, 2, 1, 0  |

Players who tie on a song both earn the points for the higher place, and the next place is skipped. With the default payout and 5 players, a tie for first pays 6, 6, 3, 2, 1.

Each match keeps the payout it was drawn with, so set this before drawing. To change it for a match that's already drawn, use "Edit Title & Players" in the match menu.
