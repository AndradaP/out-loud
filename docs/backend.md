# Out Loud backend

Everything here runs on Lovable Cloud. One backend serves both the preview and the published app.

## Kind of accounts

**Classic accounts**: Lovable Cloud's built-in accounts (Supabase Auth), not the newer "Lovable Auth". The session lives in the browser and is read through the `supabase` client. There is no profiles table; a person is just their account id and email.

Sign-in methods that are on: **Google** and **email link**. No passwords are offered, and no typed codes.

## Files to import

| For | Import |
| --- | --- |
| Database and storage (browser) | `import { supabase } from "@/integrations/supabase/client"` |
| Table types | `import type { Database, Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types"` |
| Sign-in and sign-out helpers | `import { signInWith, signInWithEmailLink, signOut } from "@/lib/auth"` |
| The signed-in user in a component | `import { useAuth } from "@/hooks/use-auth"` |

Never edit anything in `src/integrations/` or `.env`; they are generated. Only the publishable key is in the repository and the browser. Secret keys stay on the server and must never be imported into browser code (`client.server.ts` is server-only).

## Sign in

**Google**

```ts
const error = await signInWith("google"); // null on success or while redirecting
```

**Email link** (new and returning people)

```ts
const error = await signInWithEmailLink(email, "/board/some-id"); // null once the email is sent
```

This calls `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } })`. The second argument is the page the link opens; leave it out to return to the current page. Every path is allowed on the preview address and on the published address. The link signs the person in when the page loads; `useAuth` picks it up by itself.

Emails are Lovable Cloud's default sign-in emails from its default sender. No domain is set up. A first-time address receives the "Confirm signup" email and a returning one the "Magic link" email; both carry a link that signs the person in.

## Sign out

```ts
const error = await signOut();
```

## Get the signed-in user

```ts
const { user, session, loading } = useAuth(); // user is null when signed out
```

Outside React: `const { data } = await supabase.auth.getSession()`, then `data.session?.user`.

## `boards` table

| Column | Notes |
| --- | --- |
| `id` | uuid. Generated when left out; the app may supply its own. Cannot be changed later. |
| `owner_id` | The signed-in user's id. Filled in by the database when left out. Cannot be changed. Deleting a user deletes their boards. |
| `name` | Text, 1 to 100 characters. Default "Vision board". |
| `content` | JSON object holding the whole board, at most 1 MB. Its fields are not checked. |
| `revision` | Starts at 1. Increments on ordinary updates; starting a new version preserves it so an in-flight save does not become stale. |
| `created_at`, `updated_at` | Set by the database. Ordinary updates change `updated_at`; starting a version preserves it. |
| `visibility`, `link_on` | Default `private` and `false`. Gallery visibility and link sharing are independent. |
| `maker_name`, `inspired_by` | Optional text, 1–60 characters when supplied. Never filled from account information. |
| `published_at` | Set when becoming public, retained while public, cleared when private. |
| `preview_file` | Optional `preview-<36 hexadecimal/hyphen characters>.jpg` filename. |
| `copied`, `version_number` | Default false and 1. Only `start_new_version` advances the number from the app. |

Index on `owner_id, updated_at` (newest first) for listing a person's boards.

```ts
// create
const { data } = await supabase.from("boards").insert({ content }).select().single();
// save
await supabase.from("boards").update({ name, content }).eq("id", id).select("revision, updated_at").single();
// list mine, newest first
await supabase.from("boards").select("id, name, updated_at").order("updated_at", { ascending: false });
```

### Access rules (row-level security is on)

- A signed-in person can see, create, change and delete **only boards where `owner_id` is their own id**.
- Creating a board for another id is refused. Changing a board's owner is refused.
- Someone else's board behaves as if it does not exist: reads return nothing, and updates and deletes touch 0 rows. Check the returned row rather than only the error.
- Signed-out visitors have no permission on the table at all.
- These table rules also apply to public and link-shared boards. Other viewers use the functions below, never direct board-table reads. There is still no profiles table.

## `board-photos` storage

- Private bucket. It has no public addresses.
- 25 MB per file. Only `image/jpeg`, `image/png` and `image/webp`.
- Path: `{owner id}/{board id}/{photo id}.{extension}`.

### Access rules

- A signed-in person can **upload, view, list and delete** files only when the first folder in the path is their own id. Uploads must sit exactly two folders deep (`owner/board/file`).
- Viewing includes making temporary signed links to their own files.
- Replacing a file in place is not allowed; upload under a new photo id instead (so do not use `upsert`).
- Nobody else, signed in or signed out, can read, list, upload or delete those files.
- Deleting a board or a user does not remove the stored photo files; the app has to delete them.

```ts
const path = `${user.id}/${boardId}/${photoId}.jpg`;
await supabase.storage.from("board-photos").upload(path, file, { contentType: file.type });
const { data } = await supabase.storage.from("board-photos").createSignedUrl(path, 3600);
await supabase.storage.from("board-photos").list(`${user.id}/${boardId}`);
await supabase.storage.from("board-photos").remove([path]);
```

## Changing the database

Database and account changes are made in Lovable, not by hand. The applied changes are recorded in `drizzle/migrations`; do not edit those files.

## Notes, versions and moderation

- `board_notes`: `(board_id, photo_id)` identifies a note; `owner_id` defaults to the caller, `body` is at most 500 characters, `shown` defaults false. Owners alone can read/change/delete their notes; inserting or moving a note requires owning its board. Private notes belong here, **never inside board `content`**, which the shared-board function returns except for its top-level `savedBy` field.
- `board_versions`: owner-only snapshots with `number`, `name`, `content`, `notes`, and a date. The app can read/delete its own snapshots but cannot insert/update them directly. Snapshots retain all notes, including private ones.
- `board_reports`: no direct browser access or RLS policies, intentionally. Reports are submitted through `report_board` and read through admin functions.
- `hidden_boards`: owners may read their board's takedown marker, but cannot insert/change/delete it. It includes `reported` (whether reports existed), optional admin-written `reason` (up to 500 characters), `asked_at`, owner `message` (up to 500 characters), and `kept_down_at`. It never includes reporter identities or report text. Only moderation functions can lift a takedown.
- `sharing_blocks`: an account-level sharing restriction with unique `user_id`, the originating `board_name`, and date. Owners can read only their own row and cannot insert/update/delete blocks. No anonymous table access. A block hides all that owner's boards through the public functions, without preventing owner-only creation/editing. It survives deletion of the originating board. Admin accounts cannot be blocked by `admin_block_sharing`; only admin functions create/remove blocks.
- Deleting a board cascades to its notes, versions, reports and takedown marker. The existing account-to-board relationship also deletes these when their owner's account is deleted. Stored photos still require separate cleanup. Role rows and reporter ids have no account foreign key and are not automatically cleaned up.

## Functions the screens use

| Function | Who calls it | Result / rule |
| --- | --- | --- |
| `gallery_boards(p_limit=24, p_before=null, p_before_id=null)` | Signed out or signed in | Public, non-hidden boards with previews; newest first, maximum 48. Returns `id`, `name`, `maker_name`, `preview_file`, `inspiration` (unused, always `false`), `published_at`. No owner ids. Cursor is the last date and id. |
| `shared_board(p_board)` | Signed out or signed in | JSON or null. Public or link-enabled boards only; hidden boards only for admins. Fields: `id`, `name`, `maker_name`, `is_public`, `hidden`, `mine`, `copied`, `inspired_by`, `preview_file`, `content`, `notes`. Notes include only nonempty shown notes attached to current photo elements. No owner id; removes `savedBy`. No earlier versions. |
| `shared_file_path(p_board, p_file, p_include_hidden=false)` | Service-role server only | Storage path or null for an allowed current uploaded photo or preview. Rejects traversal and unreferenced filenames. Never expose this RPC or its owner-containing path to browsers. `p_include_hidden` is trusted server input, not a visitor-controlled bypass. |
| `report_board(p_board, p_reason=null)` | Signed out or signed in | Reports only public/link-enabled non-hidden boards, truncates reason to 500 characters, caps at 25 reports, suppresses repeated reports by the same signed-in person. No report data is returned. |
| `start_new_version(p_board)` | Signed-in owner | Saves the current number and all notes as an owner-only snapshot, then returns the next number. At most 100 retained snapshots. Numbers never reused after deleting snapshots. Ordinary saves cannot advance the number. |
| `is_admin()` | Signed in | Whether the caller has the protected admin role. No user argument. |
| `ask_for_another_look(p_board, p_message=null)` | Signed-in owner | Updates only their own down board, once while a request is pending. Trims/truncates the message to 500 characters and clears `kept_down_at`. Never restores the board; other owners and boards not down are no-ops. |
| `admin_boards()` | Signed-in admin | Shared boards with reports or individual takedowns: `id`, `name`, `maker_name`, `preview_file`, `hidden`, `reports`, `reasons`, `last_report`, `takedown_reason`, `asked`, `message`, `blocked`, `can_block`. `hidden` here means an individual takedown; `blocked` separately means account sharing is restricted. No owner id. |
| `admin_hide_board(p_board, p_hidden, p_reason=null)` | Signed-in admin | Takes down/restores a board; existing two-argument calls still work. First takedown records reports and the trimmed reason. Repeating a takedown does not overwrite it. Restoring removes the marker and clears reports, but does not remove an account sharing block. Owner edits/settings cannot remove either restriction. |
| `admin_keep_down(p_board)` | Signed-in admin | Declines a pending request, clearing its date/message and recording `kept_down_at`. Owner may subsequently request another look. |
| `admin_block_sharing(p_board)` | Signed-in admin | Blocks the non-admin owner of a public or link-enabled board from sharing any board. Repeated calls do not add duplicate blocks. |
| `admin_sharing_blocks()` | Signed-in admin | Returns only block `id`, `board_name`, `created_at`, newest first; never user ids. |
| `admin_unblock_sharing(p_block)` | Signed-in admin | Removes the account block by its block id. Individual board takedowns remain in place. |
| `admin_clear_reports(p_board)` | Signed-in admin | Clears reports for that board. |

`app_private` helpers are not exposed to browser roles. `public.user_roles` has RLS: callers may read their own role, never assign/change/delete roles. Admin moderation does not grant direct access to other owners' private boards, notes, photos or versions.

`app_private.hidden` checks both individual takedowns and the board owner's sharing block. Gallery reads, shared-board reads, reports and normal shared-file authorization all honor this. The existing trusted admin hidden-board inspection path remains unchanged. Restoring one board cannot bypass a remaining sharing block.

## Server credentials

`SUPABASE_SERVICE_ROLE_KEY` is read only inside the generated server-only client; it has no `VITE_` variable or browser import.

`PIXABAY_API_KEY` is used by photo search. It is the one key that browsers may have: the app hands it out when someone searches, because Pixabay often turns the app's server away. It only searches free photos. It is entered under More, Settings, Secrets. `PEXELS_API_KEY` is no longer used.
