# Sharing an Event

Event mode keeps card draws in sync between every device that has the same event open. Draw/protect/veto on a tablet, report results from a laptop, and all the while embedded info on stream follows along. This page explains use cases for running an event. For the technical details on how it all works, see [how event sync works](partykit-sync-design.md).

## Creating an Event

Visit [next.ddr.tools](https://next.ddr.tools/) and choose "Create New Event?". Every event has its own unique URL, which looks like this:

```
https://next.ddr.tools/e/x0al49meVHr97AHKScNRd
```

That address is the whole event. bookmark it or save it somewhere you can find it again later. There are no accounts, and no list of events to look it up in later.

## Inviting Others

Share the event's address with anyone who will be helping use it.

> [!IMPORTANT]
> Everyone with the address can make changes, including altering config, drawing cards, and deleting draws. Only share it with people you trust to help run the event, and take care not to show it on stream.

To let players look over your settings ahead of time without giving them the event itself, use "Share preview link" in the menu of a draw config. A preview lets them try out sample draws without accidentally affecting your event. The link does contain the event's id though, so don't rely on it to keep the event a secret.

Note: This whole system will be revised soon to have distinct admin and spectator links, so links that are truly safe to share publicly will be available soon!

## What Is Shared

Everyone in an event sees the same:

- draws, along with every action taken on them, scores and winners
- draw configs
- event rules
- cabs, and which draw is assigned to each one
- OBS labels and styles from the stream dashboard

Some things stay local on individual devices, and are deliberately not shared:

- everything in the _This Browser Only_ section of the settings page
- the brackets linked in _Integrations_, along with your credentials for start.gg or BlameThePads
- light/dark theme choice

## Common Setups

- **Several people running draws:** each opens the event on their own device. The "Never draw the same chart twice in this event" rule applies across all of them.
- **Streaming:** embed the event's stream dashboard to OBS and individual [OBS sources](obs.md) into your stream layout. They update as soon as anyone changes the match on that cab.
- **Drawing in advance:** draw matches ahead of time, then assign each to a cab when it's about to be played.
- **Your own tools:** bots and overlays can read and write an event's data from the [event API](api.md).

## When the Connection Drops

Event mode is always online and needs an internet connection. If a device becomes disconnected it, a notificaiton will appear and that device can't make changes until it's back. Reconnecting is automatic, and brings the device up to date with whatever it missed. It's normal for this to happen briefly when you return to a device that has been asleep.

The event itself is saved on the server rather than on any one device, so closing a tab, locking a phone, or losing a laptop entirely won't lose any draws.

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
