# Notes for the site maintainer

Read [AGENTS.md](AGENTS.md) first. It is the shared agreement for every assistant on this project, and it holds the rules on evidence,
privacy, shared sheets, branches and approval. This file adds only the maintainer’s procedures.

The website is static HTML, CSS and vanilla JavaScript. There is no build step in the browser.

## The one rule

The files in `data/` are generated. Never edit them by hand. The source is a private Google Sheet, the comprehensive master:

    COMPREHENSIVE MASTER - Virginia executions and the State Anatomical Board, 1880-1962 (drives the website)

## “Update the site from the master”

1. Export the master as .xlsx (Google Drive connector: download the file with the export type
   `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, saved to a file). Keep the workbook outside the
   repository. Never commit it.
2. Run, in this order:

       python3 tools/pardon_review.py MASTER.xlsx
       python3 tools/build_data.py MASTER.xlsx
       python3 tools/build_due.py MASTER.xlsx
       python3 tools/export_research.py
       node tools/audit_evidence.cjs
       node tools/audit_evidence.cjs --check
       python3 tools/sync_stats.py
       python3 tools/build_mob.py INVENTORY.xlsx LYNCHINGS.xlsx
       python3 tools/build_pardon.py
       python3 tools/wall_marks.py
       python3 tools/build_wall.py

   The last two make the data for `wall.html`. They need tesseract, opencv-python and numpy. `wall_marks.py` reads only new or changed scans.
   Always run `audit_evidence.cjs` after `export_research.py`. Both write `data/research-register.csv`, and only the second version is complete.
   `sync_stats.py` writes the counts into `ai.html` and `index.html`. The AI page has no script that updates them.
   `build_mob.py` needs two private lists (README). Skip it if they have not changed and no executed person was added.
3. Read the report (`data/build-report.txt`). Tell the director what changed in the numbers and list everything new under “To look at”. Fix
   what can be fixed in the sheet, not in `data/`. If the build made up an ID, write it into the sheet.
4. If the report lists clippings that are not in `clips/`, and the director wants them on the site, add them as AGENTS.md section 6 describes and
   list them in `tools/reviewed-clippings.json`.
5. Check the pages: `node --check` on the files in `js/`, then open them in a headless browser at 390px and at a desktop width.
   There should be no console errors, no sideways scrolling, and no “NaN” or “undefined” in the text.
6. Reread the sentences around numbers that moved (`<span data-stat="...">` in `index.html`). The numbers update themselves. The
   sentences do not. The audit stops if a page still prints an old count of clippings.
7. Commit on a draft branch. Push to `main` only when the director approves that version. GitHub Pages serves `main`.

## Taking in a research branch

1. Fetch it and compare it with `main`. Read every change outside `clips/`.
2. Run `python3 tools/check_handoff.py HANDOFF.json --master MASTER.xlsx`. With `--apply` it adds the batch’s articles to
   `tools/reviewed-clippings.json`.
3. Rebuild from a fresh master. Do not merge generated data from the branch. If the build stops at an article, an older reading file no
   longer matches the master. Settle it there.
4. Compare a sample of the text with the scans, the longest articles first.
5. Update the batch in the Research Handoffs tab.

## Kin names

`data/kin.js` is built from the `Family relationships` tab. The build stops if a withheld name appears in a visible name or note, if a
`KIN-####` reference is missing or repeated, or if an article about that person prints the name. Black the name out in the clipping and
write [name withheld] in the transcription (A0779 is the example). The `Withheld reference ID` column supplies the references. Unconfirmed
candidates are kept in the restricted lookup. Leads about people who may be living stay in `Family research`, or in `Family relationships` with
“Show name on the site” set to Withhold.

The note in a case file’s family section comes from `tools/family-notes.json` when it has an entry there, and otherwise from the sheet.
Keep working notes in the sheet and plain wording in that file.

## Where things are

`casefiles.html` (with `css/cases.css` and `js/cases.js`) is the case-file reader. Its text is written by hand in `js/cases.js`, and every
quotation in it must be copied from the page image (README, “Case files”).

`README.md` describes the tabs of the master, what the build accepts in new rows, the placeholders on the page (`data-stat`, `data-cert`,
`data-proof`, `data-articles`) and the open questions in the data.
