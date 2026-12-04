# Hand-off: persistent campaigns with invite links

## Goal

Replace session-style join codes with persistent campaigns. A GM creates a campaign and shares a link.
Players click it, join, and stay members for as long as the campaign lasts (days, months or years).
Nobody opens or closes a table, and closing the app changes nothing.

Keep it small and quick to build. Write the backend code for this app's own stack.

**Out of scope for now:** co-GMs and transferring leadership.

## Flow

1. **GM creates a campaign.** The app creates it, records the GM and generates an invite token.
2. **GM shares the link**, such as `https://yourapp.com/?join=<token>`.
3. **Player clicks it.** Save the token on the device immediately, so it survives a sign-in redirect.
4. **Player signs in** if needed.
5. **Join prompt:** "Join *Campaign*, run by *GM*?" with Join and Not now.
6. **Player joins.** Clear the saved token.
7. **Player picks a character** for the campaign.

## What to store

| Record | Holds |
|---|---|
| Campaign | Name, GM's user id |
| Invite | Token, campaign id (one live invite per campaign) |
| Membership | Campaign id, user id, joined date (one per user per campaign) |
| Block | Campaign id, user id |
| Character | Owner's user id, campaign id or empty |

## Rules

- Membership belongs to the **account**, not the character.
- A character is in one campaign or none. A player can be in several campaigns.
- Only members can put a character in a campaign.
- The token is long and random (such as a UUID), not a short code. It has no expiry or use limit.
- Anyone signed in with the link can join. There is no approval step, so say that next to the link.
- Before joining, the invite reveals only the campaign name and the GM's name.
- Joining while already a member changes nothing.
- Removing someone never deletes their characters.

## Actions

| Action | Who | Result |
|---|---|---|
| Create campaign | Any signed-in user | They become its GM |
| Copy link | GM | |
| Reset link | GM | Old link stops working, current members stay |
| Join | Anyone with the link, unless blocked | Becomes a player |
| Kick | GM | Membership removed, their characters leave the campaign, they can rejoin by link |
| Block | GM | Kick, plus they can't rejoin |
| Unblock | GM | They can join again with the link |
| Leave | Player | Same effect as a kick, by choice. The GM can't leave |
| End campaign | GM, after a confirm | Campaign, invite, memberships and blocks deleted, characters leave it |

## Who can see what

| Data | GM | Player |
|---|:--:|:--:|
| Member list | Yes | Yes |
| Other players' character sheets | Yes, read only | No |
| Invite link | Yes | No |
| Block list | Yes | No |

Enforce all of this in the backend's security rules or server code. Hiding a button is not enough.

## Messages

| Case | Message |
|---|---|
| Dead or reset link | "This invite link doesn't work anymore. Ask your GM for a new one." |
| Blocked | "You can't join this campaign." |
| Network failure | Keep the saved token and offer Try again |
| Not now | Clear the saved token. The link still works if clicked again |

## Screens

- **GM:** create campaign, copy and reset link, member list with Kick and Block, block list with Unblock,
  End campaign.
- **Player:** join prompt, campaign picker on each character, list of joined campaigns with Leave.

## Done when

Tested with two accounts:

1. A new player joins from the link, including when signed out at the click.
2. Membership is still there after closing the app and signing in again.
3. A second click on the link changes nothing.
4. Reset kills the old link and keeps members.
5. A kicked player can rejoin. A blocked player can't until unblocked.
6. A player can't read another player's sheet or manage the campaign, even outside the UI.
7. Ending the campaign removes it for everyone and keeps all characters.
