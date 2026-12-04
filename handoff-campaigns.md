# Hand-off: campaign invites and campaign groups

Written 30 Nov 2026 from the code on local `main` (head `a94cddc`). Everything here comes from reading the
migrations, the client and the docs. Nothing was run, and the live Supabase project was not queried.

"Campaign group" here means a campaign: its members, their roles and their characters. There is no
second grouping layer in the campaign schema (no sub-groups, parties or squads inside a campaign).

## 1. Where it lives

| File | What it owns |
|---|---|
| `supabase/migrations/20261108120000_campaigns.sql` | Tables, helpers, every membership and invite function, RLS |
| `app/js/campaigns.js` | The client: link stash, join card, cached roles, all RPC calls, crew reads, campaign picker |
| `app/js/gm_campaign.js` | Sysop pages: invite link, roster, blocked, house rules, rename, transfer, delete |
| `app/js/gm_landing.js` | The Admin desktop's pick or create page |
| `app/js/builder.js` (Manage characters) | The per-character Campaign dropdown, Your campaigns, Leave, New campaign |
| `app/js/app.js` `usePortal` | The fence that keeps crew off the Admin desktop |
| `app/js/gate.js` `denied` | Gizmo's ACCESS DENIED page |
| `app/js/cloud.js` | Re-reads campaigns on sync and on new mail, files mail, Realtime channels |
| `supabase/tests/campaign_checks.sql` | Database checks (run in a rolled-back transaction) |

**The design rule:** the database owns every rule. Clients can only SELECT the campaign tables. Every write
goes through a `security definer` function with `search_path = ''`. Hidden buttons are for clarity only.

The one direct client write is `characters.campaign_id`, guarded by RLS (section 5).

## 2. Data model

| Table or column | Shape | Notes |
|---|---|---|
| `campaigns` | `id`, `name` (1 to 80 trimmed), `created_at`, `advancement`, `settings` | The last two come from later migrations |
| `campaign_members` | PK (`campaign_id`, `user_id`), `role` = `admin` / `coadmin` / `player`, `joined_at` | A partial unique index allows only one `admin` |
| `campaign_invites` | PK `campaign_id`, unique `token`, `created_at` | One live link per campaign |
| `campaign_blocks` | PK (`campaign_id`, `user_id`), `blocked_by`, `blocked_at` | |
| `characters.campaign_id` | nullable FK, `on delete set null` | A character is in one campaign or none |

- Membership belongs to the **account**. Which campaign a **character** plays in is separate. Joining does
  not move any character in, and a member can have zero or many characters in a campaign.
- `campaign_id` is never inside `characters.data`, so it is not in exports or whole-record sync.
- The `updated_at` trigger fires only when `name` or `data` change, so moving or removing a character does
  not look like a sheet edit.
- Ending a membership deletes the row. Rejoining always creates a fresh `player` row.
- The schema sets no limit on campaigns per account, members per campaign, or characters per member.

## 3. The invite

### Token

- Created with the campaign by `create_campaign`: a random UUID with the hyphens removed (32 hex characters).
- **No expiry, no use limit, no approval step.** Anyone signed in who holds the link can join at once.
- `reset_invite(campaign)` (Admin or co-Admin) overwrites the token. The old link dies immediately.
  Existing members are unaffected.
- Only the Admin and co-Admins can SELECT the token.
- The URL is `cloud().appUrl() + "?join=" + token`. `appUrl` is the origin and folder the Admin is on, so a
  link copied from localhost points at localhost.

### Join flow

1. `campaigns.js` is the first script on the page. As it loads, it saves the token to
   `localStorage.en_join_v1` and strips `?join=` from the address. This has to happen early because the
   Discord redirect drops the query string.
2. The login card shows first if it is due. Gizmo's coach mark is skipped while a join is pending.
3. Once the desktop has landed, `checkJoin()` runs:
   - **Signed in:** the preview card.
   - **Session stored, or returning from Discord (`?code=`):** waits up to 6 s for the client, then the
     offline card if it still is not signed in.
   - **Otherwise:** the offline card, with JACK IN (hosted app) or just an explanation (`file://`).
4. `invite_preview(token)` returns only the campaign name and the Admin's Discord name. No rows means a dead link.
5. JOIN calls `join_campaign(token)`:
   - Dead token: `EN_DEAD_INVITE`.
   - Blocked account: `EN_BLOCKED` (they see the preview first and are told at Join).
   - Already a member: nothing changes (`on conflict do nothing`), so an Admin clicking their own link keeps
     the role.
   - Otherwise a `player` row is inserted.
6. The app switches to the Freelancer desktop, opens Manage characters with "You're in <name>. Pick a
   character below.", and refreshes.

### What happens to the stashed token

| Event | Stash |
|---|---|
| Joined, dead link, or blocked | Cleared |
| Not now (preview or offline card), or OK on the `file://` card | Cleared. The link itself still works if opened again |
| Network failure | Kept, with TRY AGAIN |
| Jack in from the card | Kept through the redirect |

The stash is per browser, not per account.

## 4. Roles

| Action | Admin | Co-Admin | Player |
|---|:--:|:--:|:--:|
| See the member roster (names, roles, each character's name, level, class) | Yes | Yes | Yes |
| Read other members' full sheets, notes included | Yes | Yes | No |
| Read or reset the invite link | Yes | Yes | No |
| Remove or block a player, see the block list, unblock | Yes | Yes | No |
| Remove a co-Admin | Yes | No (`EN_ADMIN_ONLY`) | No |
| Make or unmake a co-Admin (`set_role`) | Yes | No | No |
| Transfer leadership, rename, delete | Yes | No | No |
| Send mail, set Advancement Type and house rules, SYNC the desktop | Yes | Yes | No |
| Leave | No (`EN_ADMIN_LOCKED`) | Yes | Yes |

Nobody but the owner can write a character row. The Admin can only send things the player's own app applies.

## 5. Characters in a campaign

- The player picks from a dropdown per record in Manage characters. `setRecord` calls `ensureRow` (a
  local-only record uploads itself first), then updates `characters.campaign_id`.
- RLS: only the owner can update, and only to `null` or a campaign they are a member of. The same check
  applies on insert.
- The dropdown shows the pick optimistically. On refusal or failure it reverts with a toast.
- Locked records (missing content pack) have the dropdown disabled. That is a client rule. Examples get none.
- Moving a character changes no sheet data. While it sits in a campaign it follows that campaign's
  Advancement Type and house rules, and its own settings come back when it leaves.
- The #POST tab shows only while jacked in and the open record is in a campaign (a viewed sheet always has it).

## 6. Membership changes

| Function | Who | Effect |
|---|---|---|
| `create_campaign(name)` | Any signed-in account | Campaign, token and `admin` row in one go |
| `leave_campaign(campaign)` | Co-Admin or player | Their characters' `campaign_id` cleared, membership deleted. No block |
| `remove_member(campaign, user, block)` | Admin or co-Admin | Same, plus an optional block |
| `unblock_member(campaign, user)` | Admin or co-Admin | Lifts the block only. They still need the link to rejoin |
| `set_role(campaign, user, role)` | Admin | `coadmin` or `player` only |
| `transfer_leadership(campaign, user)` | Admin | Any other member becomes `admin`, the old Admin becomes `coadmin` |
| `rename_campaign(campaign, name)` | Admin | |
| `delete_campaign(campaign)` | Admin | Characters set to no campaign, campaign deleted |

Deleting cascades to members, the invite, blocks, inbox rows, the GM mailbox, player mail and saved desktops.
Characters survive. Delete and Transfer ask the Admin to type the campaign's name.

Role and removal functions lock the campaign row first so they cannot interleave. `join_campaign` and
`reset_invite` do not take that lock.

You can only block someone while removing them. There is no "block a non-member" call.

Error codes become words in the `WORDS` map in `campaigns.js`.

## 7. How the client knows

- `refresh()` reads own memberships, campaigns and own characters' `campaign_id`, then caches them per
  account in `localStorage.en_campaigns_v1`. The cache lets the Admin fence answer at boot.
- It runs on a user change, after a sync that pulled, when mail arrives, after roster writes made on this
  device, on entering the Admin desktop (`refreshSoon`, at most every 5 s), and after a refused Sysop read.
- Membership tables are not watched in real time. A removed or promoted player learns at the next read.
- If the newer columns are missing, `readCampaigns` falls back to fewer columns. Failures are quiet.

### The Admin desktop

- **Fence:** an account in at least one campaign that runs none is sent back to the Freelancer desktop with
  Gizmo's page, naming the first campaign it joined. Running any campaign, belonging to none, or jacking out
  passes. It protects nothing; the database does.
- **Pick:** per tab (`sessionStorage.en_campaign_pick_tab_v1`), falling back to the last pick anywhere
  (`en_campaign_pick_v1`). `none` means this browser's own desktop.
- `desktop()` answers from cache (survives offline, decides which Table is open). `current()` also requires
  being signed in and online (decides whose characters are the crew).
- Each campaign has its own desktop in `en_gm_camp_<id>_v1`. Work from before that can be moved once
  (`checkMove`, `en_gm_asked_v1`).
- Co-Admins share a desktop only through the SYNC button (`desk_read`, `desk_save`), which only adds.
- The crew is read with `campaign_roster` plus a `characters` select by campaign, cached for 30 s. Other
  players' sheets are stripped, read-only copies. Any query for "my characters" must filter on `owner_id`,
  because a runner's RLS also returns members' rows.

## 8. What rides on membership

| Feature | Table or column | Access |
|---|---|---|
| GM mail and packages, paydays, XP | `character_inbox` | Written by runners; read by the sender and the character's owner |
| Player to GM | `gm_mailbox` | Read by runners and the sender; 60 per 5 minutes |
| Player to player | `player_mail` | Read by the sender and recipient only, **not** the GMs; 60 per 5 minutes |
| Advancement Type | `campaigns.advancement` | `set_advancement`, sends a letter to each character |
| House rules and market uplinks | `campaigns.settings` | `set_house_rules`, same pattern |
| Saved desktops | `campaign_desks` | Current runners only |

## 9. Gaps and gotchas

1. **There is no approval step.** JOIN adds the account immediately. The invite panel now says "Anyone with
   this link can join right away" (`gm_campaign.js`, `inviteSection`). It used to say "can ask to join".
   Reworded 30 Nov 2026 in `74c7565`, committed on local `main` and not pushed when this was written.
2. **Removal does not revoke the link.** A removed member who is not blocked can rejoin with the same token.
   A removed or demoted co-Admin has also seen it. Reset the link if that matters.
3. **Queued mail outlives membership (from code reading, not tested).** Leave and remove do not touch
   `character_inbox`. `mark_delivered` and `mark_applied` check ownership only, and the player's app reads
   pending rows by character, so a waiting letter, package or payday sent before removal can still be filed
   afterwards. The sender can still recall a `waiting` row.
4. **Deleting a campaign drops pending rows** by cascade, including paydays not yet applied. The Admin's
   ledger can still read them as paid (listed as open in the build report).
5. **Deleting an Admin's auth user would leave a leaderless campaign.** Nothing in the app deletes accounts.
6. **A saved desktop stays in the database** after someone stops running the campaign. Nobody reads it
   unless they run it again.
7. **Concurrency is untested.** The row locks have never contended in a test (the build report says so).

## 10. Changing it safely

- Add a new migration. Do not edit applied ones.
- New functions need an explicit `revoke ... from public, anon, authenticated` then `grant execute` to
  `authenticated`, because Supabase grants new functions by default.
- Policies should call `is_member`, `runs_campaign` or `leads_campaign` and not query `campaign_members`
  directly, to avoid recursion.
- Add a new refusal code to `WORDS` in `campaigns.js`.
- Extend `campaign_checks.sql`, and test locally with the `pg/` tools in "Elysium Nights Test Suite"
  (`campaigns_realdb.js`) before applying anything live. Browser chains are in its `tests/` folder
  (`campaigns_joinlink.js`, `campaigns_b2_1.js`, `campaigns_fence_*.js` and others).
- App code that reaches the live site before its migration should fail quietly, as `readCampaigns` and
  `noMailbox` do.

Further reading: `README.md` (Campaigns), `CAMPAIGNS-BUILD-REPORT.md` (build history and decisions),
`HANDOFF.md`, `DEFERRED-FIXES.md` under "Campaigns".
