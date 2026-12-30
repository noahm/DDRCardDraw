# Sharing an Event

Event mode keeps card draws in sync across every device with the event open. Draw, protect, and veto on a tablet, report results from a laptop, and your stream overlays update automatically. For technical details, see [how event sync works](partykit-sync-design.md).

## Creating an Event

Visit [next.ddr.tools](https://next.ddr.tools/) and choose "Create New Event?". Every event has its own unique URL, which looks like this:

```
https://next.ddr.tools/e/x0al49meVHr97AHKScNRd
```

That address is the whole event, so bookmark it somewhere safe. There are no accounts or directory of events to look it up later.

## Inviting Others

Share the event's address with anyone who will be helping use it.

> [!IMPORTANT]
> Everyone with the address can make changes, including altering config, drawing cards, and deleting draws. Only share it with people you trust to help run the event, and take care not to show it on stream.

To let players look over your settings ahead of time, use "Share preview link" in a draw config's menu. A preview lets them try sample draws without affecting your event. The link still contains the event ID, so don't treat it as a way to keep the event secret.

Note: This will be replaced with separate admin and spectator links, so public-safe links are coming soon.

## What Is Shared

Everyone in an event sees the same:

- draws, along with every action taken on them, scores and winners
- draw configs
- event rules
- cabs, and which draw is assigned to each one
- OBS labels and styles from the stream dashboard

Some things stay local on individual devices, and are deliberately not shared:

- everything in the _This Browser Only_ section of the settings page
- the brackets linked in _Integrations_, along with your credentials for start.gg or Blame the Pads
- light/dark theme choice

## Common Setups

- **Several people running draws:** each opens the event on their own device. The "Never draw the same chart twice in this event" rule applies across all of them.
- **Streaming:** embed the event's stream dashboard in OBS and individual [OBS sources](obs.md) into your stream layout. They update as soon as anyone changes the match on that cab.
- **Drawing in advance:** draw matches ahead of time, then assign each to a cab when it's about to be played.
- **Your own tools:** bots and overlays can read and write an event's data from the [event API](api.md).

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
