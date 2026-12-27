# Collaboration

Personal SEMOSS workspace, led by each person's own Digital Twin, based on the
[collaboration mockups](../../mockups).
The landing overview brings together chat, your calendar, actions needing you,
completed work, and Brain reviews. Work starts with topics and
organizes each topic’s actions, source threads, and saved sessions. Brain holds people, topics,
thread context, and source readers. Settings brings together your profile,
appearance, context rules, and data reset.

## Daily brief and chat

The fixed Brief view uses the existing SEMOSS components, semantic color tokens,
Geist typography, and spacing scale. It does not define another theme or palette.
A shared sidebar provides For you, Work, Brain,
foldable Topics and Sessions, with sessions grouped by date. Compact 12px labels
and 32px rows retain 44px minimum touch targets. A keyboard-accessible rail along
the sidebar edge switches between 256px navigation and a 64px icon rail. Desktop
collapse and the disclosure preferences are stored per account and deployment.
Chats and the recent runs under Routines start folded; Chats retain their selection
and scroll position when folded.
Mobile navigation remains a
drawer below 1024px. Waiting on others and Handled are always linked from the
For you summary. Brain contains Review, People, Threads, and Sources navigation;
Settings has a direct link in the sidebar footer, with an icon-only link when
collapsed. The avatar sits at the bottom left beneath Settings in both the sidebar
and mobile navigation drawer. It opens an upward menu with the account name,
Settings, and Log out. Logout failures remain visible and retryable. Appearance
controls remain in Settings only.

A persistent 56px header blends into the page canvas alongside the full-height sidebar.
Opening a saved room's workbench gives it the full desktop height. The header follows
the resizable conversation column, keeping the room name and Search
above the conversation. Search contracts to an icon when the header is narrow.
Mobile keeps the full-width header above the compact workbench, with a drawer trigger.
Search still uses one palette and ⌘/Ctrl K.
Saved conversations compose their title, small agent avatar, and contextual/workbench
actions into that same header, without a second toolbar or horizontal divider.
Search becomes an icon on small screens to leave room for the conversation title.
Selecting the title reveals its full text and agent identity in a keyboard- and
touch-accessible popover. The room controls render into a stable shell target while
retaining their room context, including when a full-width workbench hides the chat.
The desktop navigation control belongs to the sidebar edge, so changing panes does
not move it or duplicate it. Mobile retains its header drawer trigger. Conversation
editors and drafts remain mounted.

Work, Brain, and Settings share the Brief's page canvas, reading width, heading
scale, responsive spacing, and quiet card treatment. Directories retain their
grouped rows and filters; contextual panels become drawers on narrower screens.

The global landing page (Today) opens with its greeting over a decorative hero
photo, shown only on wide windows in the light theme. Each visit shows the next
ready scene from the owner's Digital Twin, with the brand or desk photo as the
fallback. The tab remembers only which scene to request next. A compact composer
and starter questions sit above the cards for Your work, Your day, and Recent
activity. Recent activity lists the newest mail, chat, and meeting conversations with the
files changed lately in the owner's OneDrive. A file opens in a room of its own,
which joins the topics the file is linked to. They share
a row on wide windows and stack in that order on narrow ones, which is also the
reading and keyboard order. On desktop the page scrolls together with the shell
header so the photo runs behind the search box; on smaller screens the header
stays pinned. Saved sessions remain available from the sidebar. The overview has
no topic filter or separate chat mode.

Work, its review, and its topic index keep the brand or desk photo and scroll
the same way. A route uses this layout when `isHeroPath` lists it and its page renders
`CollaborationHeroPage`. The sidebar lists Topics under Work and marks it on
the index and on each topic's page. Settings shows the same topic list under
its own tab bar, without the hero. Work shows what waits for review in a banner, then the
owner's list as Your priorities, with views for every item, the ones with a
next step of the owner's, and the ones waiting on someone, beside a Waiting on
card that lists each handoff. Rows drag into order, and each row's menu moves
it too. The review lists inferred items to add, merge, or dismiss, with a topic
filter, Expand all, and a count of how many were handled.

New conversations start from the landing composer. Settings and Files open an
inline workbench beneath that composer without navigating away or replacing the
draft. Opening chat files may allocate a room; first send reuses that room.
Attachments, agent selection, and settings otherwise stay local until send.
New and saved chats share the same `RoomSession` owner.

Landing first send submits once and pushes the canonical saved-room route,
consuming the landing draft so Back returns to a fresh overview composer.
A bounded in-memory cache associates unsent drafts with stable history entries,
so Back/Forward restores content. Failures retain drafts, attachments, and
upload receipts; uncertain submissions require reconciliation before another
send. Preparation that finishes after navigation cannot redirect over the
current page. Editable-prompt navigation remains supported.

The overview orders pending actions by deadline and uses existing Work commands
for marking items handled and reopening them. `/work` lists topics with their
status, description, and selector-derived open/waiting counts. `/work/all` starts
with Needs you and provides Open, Waiting, Handled, and Snoozed filters; legacy
waiting/handled links remain valid. Every topic entry opens `/topics/:topicId`,
with Actions, Threads, and Sessions alongside editable goals, people, notes, and
filing signals. Existing Work and Brain topic links redirect to that workspace.
Thread rows retain source details, calendar timing, and thread controls.

Ask about this topic holds the existing chat composer within the topic, where
the owner asks their Digital Twin. Its draft is separate from the home composer
and other topics. Before the first message is sent, the room must be confirmed linked
to that topic. The agent receives the server's topic brief and can retrieve
topic details, search its emails, and read source threads through the existing
collaboration tools. A failed link retains the draft and room for retry.
Archived and suggested topics must be set to Active or Dormant before starting
a chat.

On each turn the agent receives open goals, including their IDs, from the
chat's topics and the confirmed topics of its included threads. When current
evidence fulfills a goal, `CompleteGoal` marks it done automatically, saves the
outcome as a short accomplishment without internal IDs or citations, and the
agent tells the owner. Successful tool results
refresh the goal list. Plans, promises, and partial answers leave goals open.

With memory enabled, the owner's Digital Twin also checks each turn for lasting preferences,
useful facts, and corrections stated by the owner. It uses `Remember` immediately,
checks for existing memories, and updates them with `replaces` instead of creating
duplicates. New and learned memories save automatically; changes to owner-written
or confirmed memories still use the existing approval card. General preferences
use `everywhere`, while topic-specific memories keep their topic links.

Topic Sessions reads validated `RoomOptions.source.threadId` metadata and linked
room topics only when its tab opens, in batches of 25. Direct topic chats and
conversations opened from its source threads are included. Delegation rooms skip
the room-topic lookup. Associations are cached within the current account and
insight, rechecked when reopening the tab, and show partial failures,
retry, and further loading. Multiple rooms from one source are retained; older
explicit thread-to-room links remain supported. Selecting any saved session
opens that exact room. No persistence migration is needed.

Source links import the selected thread into a new room; approvals remain in the
owning room's existing tool workflow.
Brain review uses existing topic/person decisions. Calendar rows open their
source details; failed reads show their error and retry action.

Dashboard customization is no longer exposed in Settings or the home view.
Stored preferences remain available for existing pinned-app search results.

Daily data uses existing Work refreshes and visible/return-to-app calendar and
email reads. Rendering the brief or chat does not start agent work. Chats load
in server pages of 25, with retry and retained scroll position; opening a saved
chat navigates directly to its saved room, without resolving a source association.

Search (⌘/Ctrl K) combines server-side Collaboration chat-name/message searches
with loaded Work/Brain records, the upcoming calendar week, independent Outlook
sender and subject queries, and pinned apps. Results are deduplicated; stale
responses are ignored and category failures are isolated. Work/Brain list limits
(5,000 actions, threads, and people; 1,000 topics) are surfaced when reached.
Calendar and Outlook bounds are shown alongside their results.

## Chat email and calendar browsers

The chat workbench starts with a collapsed Files → Emails → Calendar rail. Its
panels open at 300px and can be resized from 300px to 640px. A new draft initially
has Emails and Calendar; opening Files inserts it
first. Outlook branding and Microsoft sign-in belong to Collaboration, while
the readers, save actions, and connector data come from `@semoss/connectors`.
The shared viewers retain their existing Playground defaults and Google support.

Email browsing uses fixed 25-message pages, raw server offsets, deduplicated
messages, and retry without losing loaded rows. Changing a folder, search, or
filter restarts the list. Messages, conversations, events, and the full calendar
open retained tabs, reused by provider and item identity while the chat is open.
Explicit reopening focuses the detail heading; Back reveals and focuses the
originating browser row without closing the detail tab. The calendar rail and
full calendar share dates and view selection. A calendar narrower than 640px
shows an agenda and restores the selected grid view when it widens.

The dock measures its own width and uses compact navigation below 768px.
Desktop refresh and external links live in workbench headers; compact layouts
use the viewer's inline controls. Email links require a matching loaded message
with an absolute HTTPS URL. Hidden viewers cannot publish another panel's controls.

Browsing initializes a draft's insight without saving a room or running an agent.
Saving prepares and retains the originating room, then refreshes its Files scope
without changing selection or navigation. Add to chat also queues the saved file,
deduplicated by file location. Draft and saved chats share removable attachment
chips. Queued attachments survive navigation and source restoration; pending
submission cleanup removes only submitted entries, preserving later additions,
including a removed and re-added path. These viewers do not send email or edit
calendar events, and require no persistence migration or backend changes.

Host navigation and session adapters live in `src/features/room-connectors`.
The workbench remains independent of connectors and authentication.

## State and backend boundaries

Work and Brain share a session backed by the existing `Brain*` and `Work*`
reactors. Connected profile edits, topics, review decisions, notes, thread exclusions,
and Work status changes are synchronized to the backend. Sample records remain local.

Every conversation uses one `RoomSession` and the existing Playground agent
harness: collaboration rooms, `RunAgent`, streamed events, approvals,
cancellation, and reconnect. Each room owns an isolated insight for files and
retains its composer state. Before a new chat's first send, agent selection and
saved settings remain local; first send creates its room. Saved chats restore
their room directly.

While the agent works, the room's composer stays usable. Send (Enter) hands the
message to the working agent, which reads it at its next step; Send After
(Alt+Enter) holds it until the agent has finished. The messages that wait are
listed above the composer, each with its state in words, and can be removed.
Stop is a button of its own and ends only the run that is working.

Opening a source thread reads its permitted history, creates a fresh room, and
uploads one Markdown snapshot into that room's files. Concurrent openings of the
same source share the pending import; subsequent openings create new rooms.
Brain history follows all existing 100-message continuation pages. Connected
Outlook, Teams, and calendar snapshots retain the bounds of their current APIs.
Exclusions and ingestion rules apply before export; display-only HTML is never
agent context. Attachment names are included without downloading file bytes.
The saved source file is queued for the first user request. Importing never starts
an agent request. Room options store only the source identity, saved file
reference, and included message envelope metadata. No backend changes are needed.

The room's standard transcript, composer, settings, and workbench replace the
separate thread session and rich Emails/Context workspace. Chat settings use
existing room options and apply to future turns. Failed imports retain allocated
rooms and confirmed upload receipts for retry; abandoned imports cannot navigate
over another page.

## Microsoft sources and drafts

Sources are initially loaded through explicit actions under Brain → Sources.
Loaded email lists refresh while the page is visible and on return to the app.
Work also refreshes existing Brain/Work summaries and actions without remounting
readers or drafts; connection failures offer a retry on the source and Work pages.
Connected mail is checked on opening Collaboration, every minute while visible,
and when returning after a minute away, using the existing mailbox sync. This
also works on local servers that cannot receive Graph webhooks. Unassigned in
the main navigation lists imported conversations without a confirmed topic,
including mail with no action needed, with sender/subject search and topic assignment.
Automatic agent execution remains a backend integration dependency.
They use the existing SEMOSS Microsoft reactors and `oauth("microsoft")`; the
backend must have Microsoft authentication and the relevant permissions enabled.
Failures are displayed without substituting sample results.

| Source | Bounded read |
| --- | --- |
| Outlook | Up to 20 message headers from the last 1, 7, 30, or 90 days (default 7); folder, sender, subject, and unread filters |
| Teams | Up to 20 chats; the latest 30 messages in a selected chat |
| Calendar | Up to 30 events in the next 7 days, normalized to UTC |

Lists omit message bodies. Reading a selected item fetches its content with a
12,000-character body cap, and importing it into Work is a separate action.
Truncated content is identified. These bounds describe the available first page,
not complete mailbox or conversation synchronization.

Outlook supports formatted new, native reply/reply-all, and forward drafts. The
send path records the originating Collaboration chat and its explicit topic links
before delivery; the sent copy and replies inherit those links during ingestion.
When Graph provides a draft Message-ID, an alias also catches replies that arrive
before the sent copy. Drafts remain editable in their originating chat until sent.
The shared Lexical editor exports sanitized HTML with inline formatting, including
tables. Reply/forward saving creates a native draft, prepends authored HTML to
Outlook's quoted body, and updates that new draft before confirming success.
Further saves create a new copy. Reply composers show editable To and Cc chips,
initialized from the original reply-all envelope, honoring Reply-To and excluding
the connected Microsoft account. Context exclusions do not alter this
envelope. Recipient edits survive panel reopening and agent body revisions;
empty lists explicitly clear recipients. Loading or unverified recipient defaults
block saving, and the saved draft's envelope must match the reviewed addresses.
Save draft never sends; uncertain saves require an Outlook check before another
attempt.

Email-source rooms open the existing email reader in their workbench. Reply opens
the existing editable draft form; choosing Reply again resumes that room's edits.
The composer’s + menu includes View email to reopen the reader. Source selection
is included in the next message to the agent. Opening a room only reads permitted
source messages and does not create a draft, send email, or request an agent
response. Brain reads preserve current exclusions; Outlook reads verify the saved
message identities. The agent's email tools also produce room-owned editable drafts.
Every shared draft editor separates Save draft from explicit Send, including new
emails. Sending first saves the reviewed envelope, then sends that exact draft
identity. Uncertain delivery requires an Outlook check before retrying the same
draft. Delete confirms moving the selected message to Outlook Deleted Items.
Teams sending is unavailable.

## Source context and new sessions

Work and Brain retain their source summaries, participant rules, topics, and
action items independently of chat rooms. A source import captures the
permitted messages at that moment. Its file identifies missing or bounded
history and does not silently replace unavailable messages with sample content.

The landing composer starts a source-free draft with an initially closed workbench.
Files and tool results use the same panels as saved and imported rooms. Email
actions remain available through explicit prompts and tool results; restored
draft proposals never open editor panels automatically.

Thread readers opt in to `includeDisplayBody`; older callers default to plain
text. Display bodies are session-only and excluded from agent context. HTML
emails use DOMPurify and a script-free sandboxed iframe with an independent CSP;
remote images require per-message consent. Teams uses sanitized app typography,
quotes/code/mentions, and media placeholders. Display bodies cap at 128 Ki
characters, falling back to plain text with a notice rather than cutting markup.

**Backend compatibility:** the current SEMOSS backend already supports the
opt-in HTML readers, formatted reply/forward drafts,
`MicrosoftOutlookGetMail(includeReplyRecipients=true)`, and
`MicrosoftOutlookReplyMail(overrideRecipients=true, to=[...], cc=[...])` used here.
These contracts were checked against both the backend source and the deployed
Tomcat classes on October 6, 2026 (Semoss `c92b5cd2c553`, Monolith
`5aa478598af7`). This frontend requires no backend code changes,
database migration, or authentication-configuration changes on that baseline.
Existing Microsoft permission errors flow through the current UI. Live Microsoft
permissions and delivery still depend on the connected account.

Source readers retain explicit attachment downloads through the existing
Microsoft APIs. Source snapshot imports include attachment names only. Files
chosen for a room's composer use the room's ordinary upload and submission flow.

## Digital Twins

"Digital Twin" names two things with opposite rules, and the wording keeps them apart.

- **Your Digital Twin** is each person's own twin, private to them. It is the seeded
  Collaboration Agent (`collaboration-agent`) as that person sees it, under their own name
  for it (`<First name>'s Digital Twin` until they rename it), their picture and their
  persona. It is not a project and cannot be shared. It works with the owner's mail, Teams,
  calendar, files, work and routines, and a chat that agent runs is a chat with it. In the
  app, "your Digital Twin" always means this one.
- **Twins You Share** are the agents a person builds from copies of emails, Teams chats and
  files and shares with named people. Each answers only from what was copied into it and
  never acts as its owner. The app calls one "this twin", "the new twin" while it is being
  created, and several "the twins you share".
- **Shared With You** lists the twins other people share with the signed-in person.

Digital Twins (`/twins`) leads with Your Digital Twin, then Twins You Share, then Shared
With You. A shared twin is managed at `/twins/mine`, its copies at `/twins/mine/contents`,
and a chat with it starts at `/twins/chat`. Routines keep their "... agent" names; the
Routines page says the owner's Digital Twin runs them. "Brain" stays the name of the part
that reads and files mail.

### Avatar Studio

**Avatar Studio** and **Name and Picture** expand inline on the personal Digital Twin
page (`/persona`). You can keep editing your style while images load. Start with a
Microsoft profile photo, upload a reference, or generate without a photo. An optional
expression suggestion uses English cues in the saved voice or confirmed writing style.
Only the chosen expression goes to the image model from those notes.

The same image model used for personas generates three headshots at a time.
The first group is Anime, Ink, and Painted. Select **Try More Styles** once for
Pixar, Comic, and Royalty. The studio cycles through fifteen styles in five groups.
Each full-body option uses the selected headshot as an image reference.
**Try New Outfits** rotates through six clothing combinations each for Casual,
Tailored and Creative. Retrying a failed image keeps its original outfit.

**Use This Look** saves the pair and starts three background scenes. Hello greets
you in an office, In Focus shows the twin taking notes and Presenting uses a
whiteboard. New scenes are 16:9 PNGs up to 1536 × 864, with the twin on the right
and space on the left for the page heading. For taller images the server keeps
the full height and widens the background on the left. Older square scenes stay intact.
Home requests one JPEG preview up to 1024 pixels across with `WorkGetTwinScene`.
While waiting for the first scene, Home checks every ten seconds until one is
ready or generation stops.
You can close the studio and return to see the scenes or retry failed ones.
If a progress check fails, Studio keeps the saved look visible and checks again
after 5, 10, 20 and then 30 seconds, or as soon as the browser reconnects.
These checks only read the gallery. OpenAI scene requests cap network inactivity
at three minutes and disable automatic SDK retries. **Retry Missing Scenes**
requests only failed or expired scenes.
To replace a cropped scene, select it and choose **Regenerate**. The model uses
the saved outfit and expression. The current image stays in place until its
replacement succeeds. The other two scenes and the avatar stay unchanged.
Replacing the picture in **Name and Picture** clears this set. Renaming the twin
leaves it intact.

The server uses `COLLAB_AVATAR_GENERATION_ENABLED` and `COLLAB_AVATAR_ENGINE_ID`.
The model needs to support image inputs. A new server advertises `twinStudio` in
`BrainGetSettings`. It keeps the gallery in `BRAIN_PERSONA` by owner and login type,
apart from the small thumbnail sent to chat. Older servers keep the headshot picker.

## Your persona

Open Persona from the sidebar (`/persona`) or from Digital Twins (`/twins/persona`).
Both routes edit the same persona. The interview returns to the route where it started.

- **Persona** shows one section at a time. A section can hold prose or a list of points.
  Use **Add point** to add an entry or **Edit** to change or remove entries. Saving updates
  just that section.
- **Usage** controls whether the owner's own Digital Twin uses their persona. With it on,
  the twin weighs things the way the owner described and writes email and Teams drafts in
  their voice; it still answers the owner in a plain voice. This is on by default, and the
  drafts routines write follow the same switch. Each twin the owner shares has its own
  persona switch in its profile.

The owner's Digital Twin and the inbox daily brief use the enabled persona when writing for the owner.
Changes apply to newly generated drafts. Settings → Email controls the font, signature and draft folder.

## Routes and ownership

| Routes | Feature |
| --- | --- |
| `/` | Global landing overview and compact chat composer |
| `/work` | Topic overview |
| `/work/all`, `/work/waiting`, `/work/done` | Global work lists |
| `/topics/:topicId` | Shared topic actions, threads, sessions, and editable context |
| `/topics/:topicId/contents` | Full-screen page for adding and removing a topic's emails and chats by hand: the Outlook folder tree, what Brain has read, and the Digital Twin chats |
| `/work/topic/:topicId`, `/brain/topics/:topicId` | Redirects to the shared topic workspace |
| `/thread/:id` | Source import bridge, or saved room when the identity starts with `room:` |
| `/brain`, `/brain/sources` | Review and source readers/imports |
| `/settings/about-you`, `/settings/appearance`, `/settings/rules`, `/settings/data` | Profile, theme, context rules, and data reset |
| `/brain/people`, `/brain/people/:personId` | People directory, VIPs first, and detail |
| `/brain/threads`, `/brain/threads/:threadId` | Thread context directory and detail |

`/room` redirects to Work; `/agents/*` redirects to Brain;
`/brain/topics` redirects to the sidebar's Topics page (`/work/topics`);
`/settings` and the legacy `/brain/profile` and `/settings/dashboard` links open Settings → About you.
Settings categories support direct links and browser history. Unsaved profile and
rule form entries survive category changes and are discarded when leaving Settings.
Profile and filing preferences keep their explicit save actions. Appearance applies
immediately using the existing browser preference (Light, Dark, or System; Light
remains the default). Microsoft sign-in, source readers, drafting, and imports
remain under Brain → Sources, with a link to Settings → Rules.

Thin route pages live in `src/pages`. Shared session state and Work/Brain UI live
in `src/features/collaboration`; Microsoft adapters and forms live in
`src/features/connectors`; dashboard, customization, and search contracts live in
`src/features/dashboard`; settings composition lives in `src/features/settings`;
conversation ownership and source imports live in `src/features/rooms`;
room-local email editing lives in `src/features/room-email`. Existing message,
tool, delegation, and agent-run infrastructure is shared by every room.

## Development

```bash
pnpm dev:collaboration
```

The app runs on port `5180`. Configure `ENDPOINT`, `MODULE`, `APP`, `ACCESS_KEY`,
and `SECRET_KEY` through the workspace environment when connecting to a SEMOSS
backend. Development credentials are not embedded in production builds.

Use the repository's Node and pnpm versions. Route pages are loaded on demand;
generic helpers belong in `@semoss/utility`.

### HTTPS development with an existing Microsoft login

To share a Tomcat login session, open Vite using the same hostname as the
Microsoft callback and use HTTPS. The dev port can differ from Tomcat's port.
Set these environment variables when launching the development command:

| Variable | Purpose |
| --- | --- |
| `SEMOSS_DEV_ORIGIN` | HTTPS frontend origin, for example `https://your-host.local:5181` |
| `SEMOSS_DEV_PFX` | Absolute path to a local PKCS12 certificate with its private key |
| `SEMOSS_DEV_PASSPHRASE` | Keystore password, supplied through the process environment |
| `ENDPOINT` | Tomcat HTTPS origin, for example `https://127.0.0.1:8443` |
| `MODULE` | Backend context path, usually `/Monolith` |

The HTTPS listener binds only to `127.0.0.1`. The frontend hostname must resolve
to that address, and its certificate must be accepted by the browser. Keep
keystore files and passwords outside the repository. These options apply only
to the dev server; production builds retain their existing behavior.

The Microsoft redirect URI can continue pointing at Tomcat. The SDK verifies
popup completion through the backend session, so a callback on another port
does not require access to the popup's document. Tomcat must remain running
while using the dev app. The usual HTTP development command remains available
when `SEMOSS_DEV_ORIGIN` is unset.

## Validation

Run package checks from the repository root:

```bash
pnpm dlx knip --workspace @semoss/collaboration
pnpm --filter @semoss/collaboration type-check
pnpm --filter @semoss/collaboration test
pnpm --filter @semoss/collaboration build
```

The October 9, 2026 chat email/calendar integration was checked with Node 24.4.0
and pnpm 10.13.1. Connectors passed all 185 tests and workbench passed all 65.
Collaboration passed 1,076 tests with two existing failures in the source-email
and stale-recipient fixtures; Playground passed 253 with four existing failures
in workspace-editor and attachment fixtures. All six failures were reproduced
against the original source. Regression coverage includes retained tabs/focus,
container breakpoints, more than 100 mail messages, stale requests and retry,
originating-session saves, and attachment additions during pending submissions.

Type checking introduced no new errors: the baseline remains 13 Collaboration
fixture errors, two connector fixture errors, and two Playground attachment
fixture errors. Workbench type checking passes. Both production application
builds and changed-file Biome checks pass; existing large-chunk warnings remain.
Temporary baseline and preview harnesses are excluded from the implementation.

The real shared viewers and workbench were inspected in a fixture browser at
320, 360, and 1440px, with 300px rails, light/dark themes, the 767/768px workbench
and 639/640px calendar transitions, and 720px reflow equivalent to 200% zoom from
1440px. Loading, empty, error, disconnected, and long-content states showed no
horizontal page overflow. Keyboard checks confirmed detail open/reopen, tab reuse,
row return, full-calendar rail collapse, and agenda focus after reopening the rail.
The selected month grid also survived narrowing and widening. Native browser zoom
and live Microsoft operations were not exercised; saves and account data were
isolated by the preview fixtures.

The October 7, 2026 landing/topic Work implementation passed all 921 tests across
125 files, package type checking, the production build, and Biome checks on all
42 touched TypeScript files using Node 24.4.0. Existing React test warnings and
large-bundle build warnings remain. The real-layout preview was inspected at
320, 360, 720, and 1440 CSS pixels in light/dark themes, including long content,
keyboard composer and tab navigation, topic sessions, and the mobile Settings
workbench. No horizontal page overflow was observed. Native 200% zoom is not
available in the preview browser; the equivalent 720-pixel reflow was checked.
Live backend sends/uploads and real-device screen-reader behavior were not
exercised by this preview pass; lifecycle and recovery checks use test fixtures.

The October 6, 2026 backend-compatibility pass used Node 24.4.0: all 1,055 tests
across 138 files passed, along with package type-check, production build, and
Biome checks on changed source/configuration files. Regression coverage includes
queued server IDs, priority clearing, topic calendar series,
native source identities, empty versus omitted email fields, and HTTPS development
configuration. Existing React test warnings and large-bundle build warnings remain.
The isolated browser reached sign-in; authenticated Microsoft operations and
delivery were not exercised. No backend files were changed.

The Settings consolidation passed 62 focused tests across settings, routes,
dashboard layout/interactions, and Collaboration interactions, plus package
type-check, production build, and Biome checks on touched source files. The build
reports large-bundle warnings. Its design fixture was checked at 320, 360, and
1440 CSS pixels in light/dark themes, including mobile navigation, keyboard theme
selection, draft retention, source navigation, and reset confirmation/cancellation.
Reset writes were mocked. Live backend writes, screen-reader announcements, and
native 200% browser zoom were not exercised by this pass.

Dashboard behavioral tests cover paginated chats and retry, stale search responses,
independent Outlook queries, scoped message search, account/storage isolation,
reversible presets, keyboard resizing/reordering, stable app nodes, source reader
initialization, agent snapshots, visible refresh, and calendar DST boundaries.

The dashboard was checked at 320, 360, and 1440 CSS pixels in light/dark themes.
Settings customization, keyboard search, Brain navigation, layout persistence,
and cancel/restore were exercised in the development preview. The signed-in app
was inspected for Home, Brain, and New Task. Native 200% zoom, live Microsoft
calendar/email operations, pending approvals/delegations, and published app
embedding/permission changes still need an end-to-end integration pass. The
in-app browser could not open the HTTPS deployment because its certificate was
untrusted; no certificate settings were changed.

The coordinated header update passed 123 focused tests across navigation, account
menus, search, settings, room controls, and conversation/workbench state. Package
type-check, production build, and touched-file Biome checks passed using Node
24.4.0; the build retains the existing large-chunk warnings. The preview was checked
at 320, 360, and 1440 CSS pixels in light/dark themes, including long names/titles,
loading/error states, keyboard focus, account navigation, and retained chat drafts
across pane changes. The unified room header remains 56px tall without horizontal page
overflow; route transitions clear the room controls without remounting global controls.
Logout success/failure/pending cases were mocked; no live session was ended. Native
200% browser zoom and real-device touch/screen-reader behavior were not exercised.
The preview's Files panel lacked an AccessStoreProvider, so file operations were not
validated by this shell pass.
