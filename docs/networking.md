# Sharing an Event

Event mode keeps card draws in sync across every device with the event open. Draw, protect, and veto on a tablet, report results from a laptop, and your stream overlays update automatically. For technical details, see [how event sync works](partykit-sync-design.md).

## Creating an Event

Open the menu in the top left at [next.ddr.tools](https://next.ddr.tools/) and choose "Create event room…". You can give it a name, and bring along the draws and configs you already have on that device.

The new event opens with two links to share, which you can get back to at any time from the "Share" button.

## Inviting Others

- The **observer link** is for players, spectators and the public. It shows everything as it happens, but can't change anything. It's also the address your browser shows while you have the event open.
- The **admin link** is for people helping to run the event. Anyone who opens it can do everything you can, including altering configs, drawing cards, and deleting draws. Take care not to post it publicly or show it on stream.

> [!IMPORTANT]
> Save a copy of the admin link somewhere safe. There are no accounts, so if it's lost there is no way to recover it, or to replace one that got out.

### Letting Players Try Your Configs

Anyone with the event open, including from the observer link, can pick "Draw on your own" from the menu. It copies the event's draw configs to their device, where they can make as many draws as they like without affecting the event. To share those draws with others, they can go on to create an event of their own from there.

Links to preview a config, from before this existed, now do the same thing.

### Events from before admin links

Events created before there were two links have just the one, and anyone who has it can make changes. They keep working that way.

## Getting Back to an Event

Your browser remembers each event you create, along with any whose admin link you've opened. The latest are at the top of the front page, and "Your events…" in the menu lists them all, with buttons to copy each one's links.

The list is only kept in that browser. Clearing its data clears the list, which is one more reason to save your admin links. To run the event from another device, open its admin link there.

## What Is Shared

Everyone in an event sees the same:

- draws, along with every action taken on them, scores and winners
- draw configs
- event rules
- cabs, and which draw is assigned to each one
- OBS labels and styles from the stream dashboard

Some things stay local on individual devices, and are deliberately not shared:

- everything in the _This Browser Only_ section of the settings page
- the list of events you can run, and their admin links
- the brackets linked in _Integrations_, along with your credentials for start.gg or Blame the Pads
- light/dark theme choice

## Common Setups

- **Several people running draws:** each opens the admin link on their own device. The "Never draw the same chart twice in this event" rule applies across all of them.
- **Streaming:** embed the event's stream dashboard in OBS and individual [OBS sources](obs.md) into your stream layout. They update as soon as anyone changes the match on that cab.
- **Drawing in advance:** draw matches ahead of time, then assign each to a cab when it's about to be played.
- **Your own tools:** bots and overlays can read an event's data from the [event API](api.md).

## When the Connection Drops

Event mode is always online and needs an internet connection. If a device loses its connection, a notification will appear and that device can't make changes until it's back. Reconnecting is automatic, and brings the device up to date with whatever it missed. It's normal for this to happen briefly when you return to a device that has been asleep.

The event is saved on the server, so closing a tab, locking your phone, or losing a laptop won't lose any draws.

A few other messages may come up:

<dl>
<dt>"Still reconnecting to the event server. Your change was not applied."
<dd>You tried to change something while disconnected. Try again once you're reconnected.

<dt>"Another device drew one of those charts first, so this draw was undone."
<dd>Two people drew at the same moment while charts can't be repeated in the event. Draw again.

<dt>"The event server has stopped saving changes."
<dd>This one is serious. Everyone still sees new draws, but they could be lost if the server restarts. Write down anything important, and get in touch on Discord.
</dl>

If something seems out of sync, open "Connection diagnostics" from the menu in the top left. It lists any changes still waiting to be saved, along with a log you can copy and post [on the Discord server](https://discord.gg/QPyEATsbP7) for help.
