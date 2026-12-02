# QA report – Match Arena (local build)

Date: 2 December 2026 · Tester: automated browser QA (Playwright, Chromium) · Environment: local dev server, local PostgreSQL `ludo_arena`.
Test accounts (all `@example.com`, password set by the test): Player A (`qa.playera.*`), Player B (`qa.playerb.*`), Player C (`qa.playerc.*`, third player), Admin (`qa.admin.*`, promoted to ADMIN in the database for testing), Stranger (`qa.stranger.*`). No production data or credentials were used. No real money; real-money features are off and were checked as off (`real_money_enabled = false`). No source code was changed for this QA.

Evidence: `screenshots/` (33 PNG files). Raw results: `results.json` (run as executed) and `results-final.json` (after the corrections listed under "Test-script corrections").

## Summary
| | Count |
|---|---|
| Pages/screens exercised | about 22 (sign-in, register, forgot password, dashboard, profile, matches, lobby, result, dispute, history, stats, leaderboard, notifications, rules, home, admin overview, players, player detail, matches, review, disputes, dispute detail, audit) |
| Test cases executed | 57 in the run, plus 2 re-runs (EDGE-01, SEC-05) |
| PASS (final) | 52 |
| FAIL (final) | 2 |
| NOT TESTED | 3 |
| BLOCKED | 0 after re-run |

Original run as executed: 45 PASS, 7 FAIL, 4 NOT TESTED, 1 BLOCKED. Five of the seven FAILs were test-script errors, corrected below with the reason.

## Bugs
| ID | Severity | Page | Steps to reproduce | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|
| BUG-01 | Medium | Profile | 1. Sign in as Player A. 2. Create and leave an unfinished match (so game name is locked). 3. Change Display name and Game name, press Save changes. | Display name is saved; game name is refused with a clear message. | The game-name refusal is shown ("You cannot change your game name while you have an unfinished match"), but the display-name change is also dropped, and the message does not say so. | `PROF-01-profile-saved.png`, `PROF-04-save-refused-no-message.png` |
| BUG-02 | Low | Admin · Players | Search "qaplayera" (name without spaces). | Finds "QA Player A". | No result. "QA Player A", "qa player" and "QA%20Player" do find the player. | `ADMIN-02-players-search.png` |
| BUG-03 | Low | Profile | Look at the Edit profile form. | Consistent labels. | "game name" is lower-case while "Display name" and "Username" are capitalised. | `PROF-01-profile-saved.png` |

Not bugs (checked and confirmed as intended): a game name cannot be changed while a match is unfinished, and cannot be changed again within one day. Both are the configured rules.

## Test-script corrections (these were my test errors, not site bugs)
- AUTH-01, SETUP-01, SETUP-02: the test read the URL after a helper that opens the profile page. The users were signed in. Now PASS.
- LOBBY-01: the test expected the wrong opponent game name ("QAGameB"; real value "QAPlayerB"). Screenshot confirms the lobby. Now PASS.
- ADMIN-04: the state was read before the save committed. Database check afterwards: COMPLETED, PLAYER1_WIN. Now PASS.
- EDGE-01: the first attempt used signed-out browsers, so no join button existed. Re-run with two signed-in players racing for the seat: exactly two seats. PASS. (The clicks were issued from threads, so the timing is close to simultaneous but not exact.)
- SEC-05: first attempt never reached the submit step. Re-run: the failed upload shows "The upload failed. Check your connection and try again.", the form stays available to retry, and the match stays IN_PROGRESS. PASS.

## Results by area
**Authentication:** register with valid details (PASS); invalid email, username, short password and mismatch show validation (PASS); wrong password shows a generic error (PASS); log out and protected pages redirect (PASS); correct password signs in (PASS); player cannot open admin (PASS); forgot password completes without error (PASS, but email delivery was not verified); expired or cleared session goes to sign-in (PASS).

**Profile:** saving display and game name (FAIL, BUG-01); HTML in game name is rejected or stored safely (PASS); fake profile picture is rejected (PASS).

**Match system:** create match (PASS); double-click creates only one match (PASS); invalid match ID shows an error (PASS); cannot join own match (PASS); join with ID (PASS); joining a full match is refused (PASS); seats stay at two after repeated attempts (PASS); creator cancels a waiting match (PASS); simultaneous join gives exactly two seats (PASS, re-run).

**Lobby:** both players, game names and match ID shown (PASS); ready and not-ready persist after reload (PASS); both ready starts the countdown (PASS); countdown ends and the match starts (PASS); the six instructions are shown (PASS).

**Result submission:** fake screenshot (text renamed .png) is rejected (PASS); 9 MB screenshot refused (PASS); valid screenshot previews and submits (PASS); opponent is notified (PASS); duplicate submission refused (PASS); network failure shows a retry message (PASS, re-run).

**Disputes:** submitter cannot report own result (PASS); short explanation refused (PASS); dispute with reason filed (PASS); duplicate dispute refused (PASS); dispute deadline passing blocks reports (NOT TESTED – needs a backdated match; unit-tested only).

**Admin:** admin sign-in and overview (PASS); player search (PASS with BUG-02); dispute resolved with a decision (PASS); audit log records actions (PASS, 12 rows); a player calling admin actions directly (NOT TESTED – no admin JSON API exists; admin actions are protected in server code and tested through redirects).

**Statistics and leaderboard:** statistics match the database after a result (PASS); match history lists the match (PASS); unfinished matches are not counted (PASS); leaderboard shows the player (PASS).

**Notifications:** unread badge matches the database (PASS); dropdown opens and "View all" works (PASS); mark all as read is saved (PASS); notification link opens the match (PASS).

**Security:** another player cannot see someone else's match, result or evidence (PASS, evidence returns 404); malformed IDs show not-found, not a crash (PASS); SQL-like search text is harmless (PASS).

**Edge cases:** refresh during countdown keeps state (NOT TESTED – covered only by the ready-state reload checks).

**Responsive:** no sideways overflow on 19 public and signed-in pages at phone, tablet and desktop widths, and 7 admin pages (PASS). Phone screenshots of dashboard and matches are in the screenshots folder.

**Accessibility basics:** sign-in form fields are labelled and images have alt text (PASS, sign-in page only).

## Backend and database
- Data saved to PostgreSQL: confirmed by direct queries after each write (match creation, seats, readiness, status changes, result, evidence rows, dispute, notifications, admin decision, audit rows).
- Data persists after reload: profile, readiness and match state (PASS).
- Relationships: two seats per match, one result per match, evidence linked to the right match, dispute linked to the right match (confirmed by queries).
- Access control: a non-participant gets 404 for evidence and is redirected from the result page; a player is redirected from the admin area.

## Overall assessment
The core workflow works end to end: registration, matches, lobby, countdown, result submission, dispute, admin decision, statistics and notifications. Security checks passed on the cases tested. The problems found are small: one profile-saving issue that can confuse a player, one search limitation, and a label inconsistency. The 3 NOT TESTED cases and the email delivery are the main gaps.

## Recommended fixes (priority order)
1. **BUG-01 (Medium):** save each profile field independently, or say clearly which field was not saved.
2. **BUG-02 (Low):** let player search ignore spaces (or match word by word).
3. **BUG-03 (Low):** make profile form labels consistent.
4. Test password-reset email against a real mailbox before launch.
5. Add a backdated-match test for the dispute deadline (currently unit-tested only).
