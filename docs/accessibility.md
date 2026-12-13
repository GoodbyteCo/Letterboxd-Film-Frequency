# Film Frequency screen reader test

On 13 December 2026, I tested the existing site at `accf940` and repeated
the core tasks after the changes. With Orca, I could find the annual total,
explore a specific day, reach its public diary link and return to the month.
The desktop calendar now takes 12 month stops to
cross, including leap years.

## Test environment and limits

I ran Orca 48.1 with Chromium 156 on Debian 13 in an isolated X11 session.
I sent keyboard input to the browser and checked Orca’s speech output log.
Speech Dispatcher used eSpeak NG with audio routed to a null device. This
checks what Orca said and when. It does not evaluate pronunciation.

I used the public profile `holopollock`, a synthetic diary and watch dates
from the public feed for the save and refresh check. I activated the file
picker by keyboard and used Playwright to supply fixture files. The operating
system’s file chooser was outside the test. The narrow layout used desktop
Orca in a 390 pixel viewport. VoiceOver, TalkBack, NVDA and JAWS remain
untested. These results cover the paths below and do not certify WCAG conformance.

## Findings and fixes

| Task | Before | Verified result |
| --- | --- | --- |
| Find results | Orca announced “Loading...” but missed the displayed total. The only heading was the site name. | The import area and annual total have headings. A persistent status region announces the total, year and coverage. The local public lookup announced “83 films in 2026”. Live totals may change. |
| Cross the calendar | The empty graphic exposed a year of zero counts. A public day could be announced twice as a link and a clickable image. | The decorative grid is outside the reading and Tab order. Each month button gives its total. Tab after December reaches the footer on desktop and the import controls on narrow screens. |
| Inspect a date | Imported dates relied on hover. Numeric dates could be ambiguous. | Both layouts use the same month dialog. A native radio group exposes the full date, count and selection. Only public lookups have a date link. The link announces the selected date and new tab. Escape restores the month button. |
| Import or correct an error | The picker label included the step number and instructions. Rapid changes could leave Orca saying only “Reading diary…”. | The picker names both accepted formats. Invalid files and usernames have associated messages. Rapid updates are grouped so Orca reports the final counts. |
| Save or clear | Saving replaced the focused control. Clearing could leave focus on the page body. | Saving moves focus to Check now if the user stayed in the form. Refresh announces progress. Clear and Forget return focus to the username field. |
| Track focus visually | The footer text measured 2.53 to 1 contrast. Focus on the hidden file input was hard to see. | Footer text uses the normal foreground color. Interactive controls and the visible file target show focus outlines. |
| Read a narrow layout | During testing, a hidden announcement inherited the visible prompt’s width and caused horizontal scrolling. | The prompt styles only apply to visible messages. The browser tests compare the page width with the viewport. |

## Repeat the native check

1. Start the app with Node 24, `npm ci` and `npm run dev`. Start Orca, open the local URL in Chromium and use a fresh browser profile. Use H in browse mode to review headings.
2. Submit `bad!`. Expect an actionable error. Replace it with `holopollock`. Verify that the spoken year and total match the screen. A partial result must identify the coverage limit.
3. Tab through the months. Open March with Enter. If Orca is in browse mode, press Insert+A to switch to focus mode. Use Right to select the next date. Tab to the public link and verify its date. Escape should return to March.
4. Choose a CSV without a Watched Date column. Expect a correction and the previous graph to remain. Then save the following as `diary.csv` and choose it.

```csv
Watched Date
2026-03-07
2026-03-07
2026-03-25
2024-02-29
```

5. Expect “4 watches imported. 3 films in 2026” on desktop. In the narrow layout, the focused heading announces the year total and the status adds “4 watches imported”. March 7 has two films. March 8 has zero. A missing day in a partial diary says “No data”. Imported days have no public link.
6. Select 2025 for zero films, then 2024. Open February and check that February 29 has one film. Clear the diary and verify focus returns to the username field.
7. Use a fresh export that matches a public feed for the optional save check. Verify the storage description, save, run Check now and forget the test diary. Use a disposable browser profile to avoid replacing a personal diary.
8. Repeat at 390 pixels. After import, focus should reach the annual heading above the picker. Check the month dialog, return focus and Tab order through to the import controls.

## Automated regression checks

Run `npm ci`, `npx playwright install chromium` and `npm run test:a11y`.
To use system Chromium, set `CHROMIUM_PATH` to its executable path.
The tests start a local server, substitute deterministic API responses and
use synthetic CSV data. They check keyboard navigation, partial and zero
counts, focus and error recovery, and scan the landing page, public results,
open dialog and imported diary with axe at 1200 and 390 pixels. Repeat the
native check when changing announcements, focus behavior or the calendar.
