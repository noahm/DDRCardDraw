# Event-mode sync: how it works

A developer's tour of the backend and state-sync design behind event mode
(`/e/:roomName`). This describes what exists today and where each piece
lives in the source. For where the design is headed next, see
[partykit-sync-roadmap.md](./partykit-sync-roadmap.md).

## The big picture

Every event is a **room**: a Cloudflare Durable Object run through
[`partyserver`](https://www.npmjs.com/package/partyserver) (the successor to
the hosted PartyKit runtime this started on). It is a single server-side actor
that owns the authoritative copy of that event's state and relays updates
between everyone viewing it. Both the browser and the room run the **same
redux reducer bundle** (`src/state/root-reducer.ts`), so state is
synchronized by shipping _redux actions_ over a websocket rather than
diffing state objects. The server orders those actions and every replica
applies them in the same order — a replicated state machine with a central
sequencer.

```mermaid
flowchart LR
    subgraph B1["Browser (organizer, spectator, OBS source, ...)"]
        UI["React UI"] -->|dispatch| Store["redux store<br/>(display state)"]
        Gate["partyGateMiddleware"] --- Store
        Store -->|listener middleware| SM["SyncManager<br/>(confirmed + pending)"]
        SM <-->|JSON messages| WS["PartySocket<br/>(auto-reconnecting websocket)"]
    end
    WS <--> Room
    subgraph PK["Room: one Durable Object per event"]
        Room["Server class<br/>src/party/server.ts"] --> SStore["server redux store"]
        Room --> KV["room storage<br/>('currentState')"]
        Room --> SB[("Supabase<br/>event_state table")]
    end
    B2["other clients"] <--> Room
```

Key source files:

| Concern                                               | File                                 |
| ----------------------------------------------------- | ------------------------------------ |
| Room server (message handling, ordering, persistence) | `src/party/server.ts`                |
| Wire protocol message types                           | `src/party/types.ts`                 |
| React socket manager (connect UI, toasts, wiring)     | `src/party/client.tsx`               |
| Client replication logic (confirmed/pending, retries) | `src/party/sync-manager.ts`          |
| Dispatch gate while disconnected                      | `src/state/party-gate-middleware.ts` |
| Connection-health flag shared with middleware         | `src/party/connection-status.ts`     |
| Shared reducer + wholesale state replacement          | `src/state/root-reducer.ts`          |
| Host/endpoint resolution, HTTP state fetch            | `src/party/host.ts`                  |
| Store construction and middleware order               | `src/state/store.ts`                 |

`PartySocketManager` (`src/party/client.tsx`) is mounted by the shells that
need a live room: the tournament UI (`src/tournament-mode/index.tsx`) and OBS
browser sources (`ObsSource` in `src/app.tsx`). Preview mode
(`src/preview-mode/shell.tsx`) is read-only and instead fetches a one-shot
state snapshot over HTTP (`getPartykitState` in `src/party/host.ts`, served
by `onRequest` in `src/party/server.ts`). Classic mode uses the same store
factory but never connects a socket.

### Creating a room from a local session

Classic mode is the landing page, and its "Create event room…" dialog
(`src/classic-mode/create-event-room-dialog.tsx`) sends a
`CreateRoomRequest` as `POST /parties/main/<new id>`. The server fills the
room in and saves it before answering `201`. A room with any history answers
`409`, so this can't overwrite an event. Visiting an unused `/e/<id>` still
opens a blank room.

### Who can change a room

A room created by that dialog has an **admin key**, made up by the creator's
browser. Presenting it makes a connection an `admin`; everyone else is an
`observer`, who receives everything but whose actions are all refused. A room
without a key is `open`: anyone can change it. That covers every room from
before keys existed, and any made by just visiting an unused `/e/<id>`.

- **Links.** `/e/<room>` is the observer link. `/e/<room>#admin=<key>` is the
  admin link. `useRoomAdminKey` (`src/party/use-room-admin-key.ts`) saves the
  key once the server accepts it, then strips it from the address bar.
- **On the client**, keys live in the saved event list
  (`src/state/saved-events.atoms.ts`), which is also what the landing page
  offers as "Your events". It is only in localStorage.
- **On the wire**, the key is the socket's first message. It is never in the
  url, which ends up in request logs. The url only carries an `auth` flag
  saying a key is coming, and the server sends that socket nothing, broadcasts
  included, until it has the key and can answer with the right `access`.
  Anything else sent in the meantime is dropped, and re-sent by the client
  after its roomstate.
- **On the server**, only the hash is kept, as `adminKeyHash` in the
  `RoomSnapshot` and never in `AppState`, which is public. A lost key can't be
  recovered.
- **Enforcement** is in the server, in `handleAction` and for `reload-sources`. Hidden controls
  (`src/party/access.tsx`) and `partyGateMiddleware` are there for clarity.
- **If storage can't be read** and the room comes up blank, everyone is an
  observer, since a protected room would look the same as a new one.

Reading is not protected: plain GET, `/api/e/...`, previews and OBS sources
need only the room id.

## Wire protocol

All messages are JSON. The types live in `src/party/types.ts`.

| Message                                           | Direction                         | Meaning                                                                                                                                                                                                                                                     |
| ------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{type:"auth", key}`                              | client → server                   | First message on a socket opened with `?auth=1`. Answered with a `roomstate`.                                                                                                                                                                               |
| `{type:"action", action, id}`                     | client → server                   | "Please apply this redux action." `id` is a unique message id (nanoid) used for receipt confirmation and dedupe.                                                                                                                                            |
| `{type:"action", action, id, seq}`                | server → **all** clients          | The same action, stamped with its canonical position. The copy sent back to the sender doubles as the receipt confirmation. Only ever sent for an action the server **already applied** — see "apply before ordering" below.                                |
| `{type:"roomstate", state, seq, recentActionIds}` | server → one client               | Full state snapshot, sent on every (re)connect. `seq` is the last action baked into `state`; `recentActionIds` lets a reconnecting client drop pending re-sends that already landed. `access` says what this client may do: `open`, `admin` or `observer`.  |
| `{type:"ack", id}`                                | server → sender                   | Sent instead of a re-apply when a duplicate re-send arrives for an already-applied `id`.                                                                                                                                                                    |
| `{type:"reject", id, reason}`                     | server → sender                   | The reducer threw on this action, so it was never ordered, broadcast, or applied. The sender rolls it back out of its display state immediately instead of waiting out the ack timeout. An observer gets one for every action, with the reason `view-only`. |
| `{type:"catchup", since}`                         | client → server                   | "I saw a gap on a live socket; replay every stamped action after `since`." Sent instead of tearing down the socket for a fresh snapshot.                                                                                                                    |
| `{type:"catchup", actions}`                       | server → sender                   | The stamped actions with `seq > since`, ascending. If the gap reaches back further than the server's retained tail, the server sends a `roomstate` instead and the client resyncs.                                                                          |
| `{type:"ping"}` / `{type:"pong"}`                 | client ⇄ server                   | Application-level heartbeat. The client pings every ~10s; two unanswered pings mean a stalled (half-open) socket and force a reconnect.                                                                                                                     |
| `{type:"reload-sources"}`                         | client → server → **all** clients | Stream sources should reload to pick up a new version of the app. Not an action: it has no `seq` and is never stored or replayed, so it only reaches clients connected at the time. Ignored from an observer.                                               |

`id` and `seq` are optional on the wire for compatibility with older
deployments; see "Version interop" at the end. The `catchup`, `ping`, and
`pong` messages are additive: an older server never answers `catchup` (the
catch-up timeout falls back to a reconnect) and never sends `pong` (the
missed-pong counter forces a harmless reconnect that lands a fresh roomstate).
`reject` is likewise additive: an older server simply never sends one, and a
rejected action falls back to being abandoned by the ack timeout.

### Apply before ordering

The server dispatches an action into its own store **before** stamping it with
a `seq` and broadcasting it. This ordering is load-bearing, because the echo
doubles as the receipt confirmation: anything broadcast is a promise that the
server applied it.

Ordering first would break that promise whenever the reducer throws. The
action would reach every peer, take a `seq` the server's own store never
advanced past, and — since the tail was introduced — enter both the catch-up
replay tail and `recentActionIds`. The server would be silently behind every
client, with no divergence signal, until the next `roomstate` reverted
everyone at once. A client would have no way to notice: its pending entry is
settled by the echo, and `recentActionIds` would tell a reconnecting client
the effect was already baked into the snapshot when it never was.

So a throwing action consumes no `seq`, is not remembered, is not broadcast,
and never enters the tail. The room is left exactly as it was, and the sender
gets a `reject` so it can roll the optimistic change back out immediately
rather than waiting out four ack timeouts.

A legacy client (no `id`) has no ack channel, so its rejections are silent —
the action is still refused, it just cannot be told.

## The client state model

The heart of the client is one invariant, maintained by `SyncManager`
(`src/party/sync-manager.ts`):

> **display state == confirmed state + pending actions, replayed in order**

- **Confirmed state** is built _only_ from server-stamped actions applied in
  `seq` order. It converges identically on every replica. It lives as a
  plain object inside `SyncManager` — not in the redux store.
- **Pending actions** are the user's own dispatches that the server hasn't
  confirmed yet. They're already applied to the display store (optimistic
  UI) and are re-sent until confirmed.
- **Display state** is what the redux store holds and the UI renders.

Most of the time the invariant maintains itself with no extra work (your own
echo just moves the boundary between confirmed and pending). When it can't —
a foreign action gets ordered underneath your unconfirmed one, a reconnect
brings a fresh snapshot, or a pending action is abandoned — `SyncManager`
recomputes `confirmed + pending` with the shared reducer and swaps it into
the store wholesale. That swap is the `receivePartyState` action
(`src/state/central.ts`), which the root reducer treats as full state
replacement (`src/state/root-reducer.ts`).

How a local dispatch reaches the wire: the redux listener middleware
(`src/state/listener-middleware.ts`, registered in `src/party/client.tsx`)
forwards every locally-originated action to `SyncManager.send()`. Actions
that arrived _from_ the network are marked `meta.source: "partykit"` and
skipped by the listener's predicate, so nothing echoes back out.

## Message flows

### Connecting

```mermaid
sequenceDiagram
    participant C as PartySocketManager (client.tsx)
    participant S as Server (server.ts)

    C->>S: websocket connect
    Note over S: onStart (once per room):<br/>load state from room storage,<br/>else Supabase, else fresh,<br/>then applyMigrations
    S->>C: {type:"roomstate", state, seq, recentActionIds}
    Note over C: applyMigrations(state)<br/>SyncManager adopts it as confirmed<br/>dispatch(receivePartyState(...))<br/>un-gate dispatch, render children
```

Until the first roomstate arrives, the UI shows a "Connecting..." card and
the app's children aren't rendered at all (`ready` state in
`src/party/client.tsx`).

### The happy path: one client edits, everyone converges

```mermaid
sequenceDiagram
    actor U as User
    participant D as redux store (display)
    participant M as SyncManager
    participant S as Server
    participant O as Other client

    U->>D: dispatch(addCab("Left"))
    Note over D: reducer applies optimistically
    D->>M: listener middleware forwards action
    Note over M: pending += m1, 5s ack timer
    M->>S: {type:"action", action, id:"m1"}
    Note over S: seq := 42<br/>dispatch to server store<br/>persist storage + Supabase
    par echo = receipt confirmation
        S->>M: {type:"action", action, id:"m1", seq:42}
        Note over M: confirmed += action<br/>m1 settled — display already right,<br/>no re-dispatch needed
    and relay
        S->>O: {type:"action", action, id:"m1", seq:42}
        Note over O: confirmed += action<br/>no local pending → apply directly
    end
```

Server-side, `onMessage` in `src/party/server.ts` does the stamping,
broadcasts to **everyone including the sender**, applies the action to its
own store, writes the new state to room storage (`currentState` key), and
upserts it to Supabase's `event_state` table when credentials are configured.

### Concurrent edits: the rebase

This is why confirmed/pending exists. Suppose client A dispatches `AA` while
client B's `BB` is in flight, and the server orders `BB` first:

```mermaid
sequenceDiagram
    participant A as Client A (SyncManager)
    participant S as Server
    participant B as Client B

    B->>S: action BB (id:"b1")
    A->>S: action AA (id:"a1")
    Note over A: display = confirmed + [AA]
    S-->>B: BB stamped seq:7
    S->>A: BB stamped seq:7
    Note over A: foreign action under a pending one:<br/>confirmed += BB<br/>REBASE: dispatch receivePartyState(confirmed + [AA])
    S-->>B: AA stamped seq:8
    S->>A: AA stamped seq:8
    Note over A: own echo at head of pending:<br/>confirmed += AA, a1 settled, no dispatch
```

Both clients end at `confirmed = ...BB, AA` — identical state in canonical
order, even though A briefly displayed `AA` without `BB`. Without the
sequencer each replica would have kept its own arrival order forever.

This only works because reducers are **deterministic**: replaying the same
action must produce the same state on every replica. Ids and timestamps must
be minted in `prepare` callbacks or thunks so they ride inside the action
payload (see `addCab` in `src/state/event.slice.ts` for the pattern), never
inside reducers.

### Loss, retry, and giving up

Sends are tracked until the stamped echo (or an `ack`) settles them
(`transmit`/`handleAckTimeout` in `src/party/sync-manager.ts`):

```mermaid
sequenceDiagram
    participant M as SyncManager
    participant S as Server

    M->>S: {action, id:"m1"}  (attempt 1)
    Note over M: no confirmation for 5s
    M->>S: {action, id:"m1"}  (attempt 2, same id)
    Note over S: first copy applied at seq:9,<br/>duplicate recognized via seenActionIds
    S->>M: {action, id:"m1", seq:9}
    S->>M: {type:"ack", id:"m1"}
    Note over M: settled once — duplicate ack is a no-op
```

- The server remembers the last 1000 applied ids (`seenActionIds` in
  `src/party/server.ts`) so a re-send is **never applied twice** — it just
  gets re-confirmed.
- After 4 unconfirmed attempts on a live connection, the client gives up:
  the action is dropped from pending, the display state is rebased _without
  it_ (rolling the phantom change back out of the UI), and a danger toast
  explains that the change could not be delivered.

### Disconnect and reconnect

```mermaid
sequenceDiagram
    actor U as User
    participant C as Client
    participant S as Server

    Note over C,S: socket dies (network drop, server restart, ...)
    Note over C: onClose: gate dispatch shut,<br/>persistent "Lost connection" toast
    U--xC: edits are blocked (warning toast)
    C->>S: reconnect (automatic, PartySocket)
    S->>C: {type:"roomstate", state, seq, recentActionIds}
    Note over C: pending ids in recentActionIds → drop<br/>(already baked into the snapshot),<br/>the rest → rebase onto snapshot + re-send
    C->>S: re-send surviving pending actions
    Note over C: un-gate dispatch,<br/>"Reconnected" toast
```

Two details worth knowing:

- **Dispatch stays gated until the roomstate is fully applied**, not merely
  until the socket reopens. This closes a race where an action dispatched in
  the open-but-not-yet-synced window would be silently erased by the
  arriving snapshot. The gate is `partyGateMiddleware`
  (`src/state/party-gate-middleware.ts`), which consults a module-level
  health flag (`src/party/connection-status.ts`) that deliberately lives
  _outside_ the synced `AppState` — connection health must never replicate
  to other clients or persist to the server.
- Actions that went unconfirmed _before_ the drop survive it: they're held
  in pending and replayed after the snapshot. `recentActionIds` exists so an
  action that actually landed just before the disconnect isn't applied a
  second time.

### Incremental catch-up: repairing a gap without a reconnect

If a client observes a **gap in `seq`** (a missed broadcast on a live
socket) it can't trust its confirmed state anymore, but the socket itself is
fine — only a frame or two went missing. Rather than tear the connection down
for a full snapshot, the client asks the server to replay just the actions it
missed:

```mermaid
sequenceDiagram
    participant M as SyncManager
    participant S as Server

    Note over M: lastSeq = 40, receives seq:43 → gap
    Note over M: resyncing = true; buffer live broadcasts (43, 44, ...)
    M->>S: {type:"catchup", since:40}
    Note over S: tail still holds 41, 42, 43, ...
    S->>M: {type:"catchup", actions:[41, 42, 43, ...]}
    Note over M: apply in order → confirmed advances to head of tail<br/>drain buffered 44, ... → resyncing = false
```

- The server keeps a **tail** of the last `MAX_TAIL` (500) stamped actions in
  a SQLite table (`tail`, in `src/party/server.ts`). `handleCatchup` returns
  every tail entry with `seq > since`. It has to be durable because the room
  hibernates: an idle room is evicted from memory while its sockets stay
  open, so the instance answering a catch-up may have just woken up. Rows are
  written as each action is stamped, ahead of the snapshot covering them, so
  `onStart` drops any row past the restored `seq` (and the whole table when
  hydrating from R2).
- If the gap reaches back **further than the tail** (`since` older than the
  oldest retained action), the server sends a `roomstate` instead and the
  client resyncs wholesale — the same code path as a reconnect.
- While a catch-up is in flight the client sets `resyncing` and **buffers**
  every live broadcast (`SyncManager.buffer`); once the replayed actions fill
  the gap it drains the buffer in `seq` order (`drainBuffer`). A gap that
  reopens mid-drain simply starts another catch-up round.
- Catch-up requests re-send on a 5s timeout and, after
  `MAX_CATCHUP_ATTEMPTS` (3) unanswered rounds, fall back to
  `socket.reconnect()` (the `resync` handler) — so a server that doesn't
  understand `catchup` still recovers.

### Heartbeat: noticing a stalled-but-open socket

A websocket can stay `OPEN` while the server is frozen or the TCP link is
half-open; nothing surfaces the dead connection until a send's ack times out.
An application-level heartbeat closes that window: `PartySocketManager` pings
every `HEARTBEAT_INTERVAL_MS` (~10s) and, after `MAX_MISSED_PONGS` (2)
unanswered pings, calls `socket.reconnect()` to force the normal
disconnect/reconnect flow. The pong counter resets whenever a `pong` or a
fresh roomstate arrives. This is the failure mode exercised by SIGSTOP-ing
`workerd` in `.claude/skills/verify/SKILL.md`.

The server registers `{"type":"ping"}` → `{"type":"pong"}` as a websocket
auto-response, so the runtime answers heartbeats without waking a hibernating
room. The match is byte-exact; `onMessage` still answers any ping that slips
past it.

## User-facing connection health

All the toasts live in `src/party/client.tsx` (strings in
`src/assets/i18n.json` under `party.*`, en + ja):

| Moment                                | UI                                        |
| ------------------------------------- | ----------------------------------------- |
| Socket closed after a successful sync | persistent danger toast; edits blocked    |
| Edit attempted while blocked          | warning toast, action dropped by the gate |
| Roomstate applied after reconnect     | success toast, edits re-enabled           |
| Action abandoned after repeated sends | danger toast + local rollback             |
| Action rejected by the server         | danger toast + local rollback             |

Toasts render through the app-root `OverlayToaster` (`src/toaster.tsx`) and
are suppressed when running inside an OBS browser source (`useInObs` from
`src/theme-toggle.tsx`) — an overlay on stream should never show connection
chrome.

## Server persistence

`src/party/server.ts` keeps three copies of truth in sync:

1. **In-memory redux store** — authoritative while the room actor is alive.
   Hydrated in `onStart` with `applyMigrations` (`src/state/migrations.ts`) run
   over whatever loads. The room hibernates (`static options = { hibernate:
true }`), so `onStart` runs again on every wake while sockets stay
   connected; nothing a live client depends on may be memory-only.
2. **Durable Object storage** — one `snapshot` key holding a `RoomSnapshot`
   (`{seq, seenIds, state, savedAt}`, defined in `src/party/snapshot-store.ts`),
   rewritten after every applied action. State and sequencer metadata are one
   value on purpose: as two keys of very different sizes the small one kept
   landing after the large one started failing, leaving a restarted room
   remembering the `seq` and dedupe ids of actions whose effects it had lost.
   Stored gzipped; the class is SQLite-backed, which caps a value at 2 MB.
   The catch-up `tail` lives beside it in its own SQLite table — see
   "Incremental catch-up" above.
3. **Remote snapshot store** — the same `RoomSnapshot` written at
   `rooms/<roomId>/snapshot.json`, behind the `SnapshotStore` interface in
   `src/party/snapshot-store.ts`. Writes coalesce on a short interval rather
   than firing per action, carried by a Durable Object alarm rather than a
   timer: a pending timer would keep the room from hibernating and die with an
   evicted instance, while the alarm wakes the room and writes the current
   state even after every socket has left. Failed writes retry every 30s. The store is the R2 bucket bound as `SNAPSHOTS` in
   `wrangler.jsonc`; `wrangler dev` simulates it on disk under
   `.wrangler/state`, so local development runs the same path with no
   credentials. It is also what carried rooms across the move off hosted
   PartyKit: the bucket and its key layout are unchanged, and a room whose
   Durable Object storage is empty hydrates from it.

   Without the binding the room runs on Durable Object storage alone, which
   `?debug` warns about.

**Hydration compares, it does not prefer.** `onStart` adopts whichever durable
copy carries the higher `seq`. The earlier `storage || remote` short-circuit
meant a stale-but-present local value pinned a room to an old checkpoint while
the copy that was still advancing went unread — the exact shape of the
incident in step 6 of the roadmap. Since a hibernating room runs `onStart` on
every wake, R2 is only _read_ when it could win: room storage is empty, or the
`remoteSeq` key (the last seq this room confirmed in R2, or what R2 held when
last read) is ahead of it. `?debug` reports this as `hydration.remoteRead`.

**Durability is reported, not assumed.** Once a write settles, the server
broadcasts `{type: "persisted", seq, appliedSeq}` (throttled). `SyncManager`
records it and exposes `durabilityLag`; the client polls that on a timer rather
than reacting to arrivals, because a room that has stopped saving stops sending
the message entirely. A standing lag raises a danger toast.

The room also answers plain HTTP `GET` with its current state JSON
(`onRequest`), which preview mode and debugging tools use via
`partyEndpoint`/`getPartyState` in `src/party/host.ts`. In development
the client targets `localhost:1999` (`yarn start:backend`); in production,
the deployed Worker. Webpack sets which as `PARTY_HOST`.

## Version interop

The protocol fields are optional so mixed deployments degrade instead of
corrupting state:

- Actions **without `id`** (pre-protocol clients) are relayed the old way —
  broadcast excluding the sender, unstamped — because such clients can't
  recognize their own echo and would double-apply it.
- A roomstate **without `seq`** (older server) drops the client back to
  plain optimistic apply: pending tracking still works via `ack`s, but no
  rebasing, no give-up rollback, and no catch-up (all guarded by
  `lastSeq == null` in `src/party/sync-manager.ts`).
- `catchup`, `ping`, and `pong` are additive messages an older server ignores.
  A new client against such a server never gets a `catchup` reply (the 5s
  catch-up timeout falls back to `socket.reconnect()`) and never gets a `pong`
  (the missed-pong counter forces a reconnect on the same path). Both degrade
  to the pre-step-2 behavior of reconnecting for a fresh roomstate.
- `reload-sources` is also ignored by an older server. The sender waits 5s for
  its own copy to come back, then says that sources may not have reloaded.
- Deploy order when the protocol grows: **server first, web app second.**

## Poking at it locally

Run `yarn start:backend` (`wrangler dev` on `:1999`) and `yarn start:frontend`
(webpack on `:8080`), then open `/e/any-room-name` in two tabs and watch the
websocket frames in devtools. `.claude/skills/verify/SKILL.md` documents a
scripted version of this, including how to freeze the server mid-flight
(SIGSTOP the `workerd` process) to exercise the retry, rebase, catch-up,
heartbeat, and reconnect paths.
