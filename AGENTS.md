# AGENTS.md

**Virginia’s Executed: Trials and Remains**

The project director approves every release.
Repository: https://github.com/KevinHegg/VirginiasExecuted
Website: https://kevinhegg.github.io/VirginiasExecuted/

This is the working agreement for every AI assistant on the project. Read it before you start. If another file in this
repository disagrees with it, follow this one and tell the director. The site maintainer’s own procedures are in
[CLAUDE.md](CLAUDE.md). The data and the build are described in [README.md](README.md).

## 1. Purpose

The project documents executions in Virginia, what became of the bodies, and how capital punishment, racial injustice,
anatomical law and medical education were connected. It serves scholars, students, descendants and the public. Write about the
people in it plainly and with respect.

## 2. Who does what

| | Leads | Normally leaves alone |
|---|---|---|
| **The director** | Priorities, interpretation, disputed evidence, privacy, design, approval of every release | |
| **Research assistant** (ChatGPT) | Finding sources, scans and clippings, transcription, provenance, research fields in the master, tracking sheets, research branches | `main`, page and script code, build scripts, generated data, validation rules, data schemas, privacy policy |
| **Site maintainer** (Claude) | The website, build and audit scripts, data schemas, integration of research, tests, privacy checks, releases after approval | Historical findings. Send a disagreement back for research. Do not overwrite it. |

The director can reassign any task. Either assistant may suggest work outside its own column. Ask before doing it.

The maintainer may also transcribe or research when the director asks. The same evidence and handoff rules apply.

## 3. Where the truth is kept

| What | Authoritative copy |
|---|---|
| People, articles, transcriptions, certificates, appeals, relatives | The **comprehensive master**, a private Google Sheet |
| Which scans belong to an article, and in what order | `tools/reviewed-clippings.json` |
| Notes, page numbers and other hand-kept research | The JSON and CSV files in `tools/` that [README.md](README.md) lists |
| `data/`, the counts and the downloads | Generated. Never edit them by hand, and never let one be the only copy of a correction. |

A transcription goes in the master: in the Articles tab, or in one of the two “Full texts” tabs for an article that has no row there. The
build takes the text from the master, and that text replaces every older reading. Correct a transcription there and nowhere else.

Never commit the master, an export of it, a restricted lookup, a private link or sheet ID, or a password or key.

The project’s earlier repository is retired and private. Never push from it, merge it or copy its history.

## 4. Editing the shared sheets

* Find rows by their ID. Row numbers move.
* Read the row again just before you write. Other people and assistants edit the same sheet.
* Change only the cells your task needs. Never paste a whole tab or a block of rows from an older copy.
  Leave formulas, formatting and other people’s notes as they are.
* Never renumber or reuse an ID.
* Make a dated copy of the master before a large edit. Record the edit in the newest revision log tab.
* If someone else has changed the same cell, settle the difference first.
* Do not change the earlier sheets (the original research sheet and the first MASTER). New information goes in the comprehensive
  master.
* Do not delete or trash files in Drive without the director’s permission.
* Tell the maintainer before adding or renaming a column or tab. The build reads them by name.

## 5. Evidence

* Do not give a person’s fate without a source in the master. “Unknown” is an honest value.
* **Copy what the paper printed.** Keep its spelling, misprints, punctuation, capitals and wording, including offensive words. Do
  not correct a misprint (decided December 27, 2026). Put anything you add or guess in [brackets].
* Transcribe from the page image, not from the archive’s machine text.
* Do not show a summary, a search result, a headline or a clipping title as a transcription. Such rows carry a value in the
  **Reading** column, and their words go under **Finder’s summary**.
* Use these values in **Reading**: `Transcribed from clipping` for the whole article, `Transcribed from clipping (…)` with the part in
  parentheses when some of it is missing, and the values in README for items nobody has read.
* Follow an article to its last column and page. List the scans in reading order.
* Record enough for another person to find the original: paper, date, page, archive and image or clipping number.
* Keep these dates apart: publication, dateline, execution and later reporting.
* Keep these apart too: a claim to a body, a request for it, an authorized release, a planned burial, a reported shipment and a
  confirmed receipt. A claim or an authorization does not prove delivery.
* The State Anatomical Board dates from 1884. An earlier transfer went to a school, not to the Board.
* Never present a possible match between people as a relationship.
* When reports disagree, keep both and say so.

## 6. Scans

* Name new scans `clips/press-<article id in lower case><letter>.jpg`, such as `press-a0135a.jpg`. Use letters for reading order.
* Keep the size of the best copy available. Aim for a column at least 500 pixels wide. If only a smaller copy can be had, use it and say so in
  the handoff.
* Save as grayscale JPEG at about quality 70, or as PNG with a small palette.
* Leave out viewer controls and other screen parts. Screenshots of a viewer are not clippings.
* Open every new file to check that it decodes and shows the first and last lines.
* When a better scan replaces an earlier capture, the maintainer may remove the earlier one from `clips/` and list it in
  `tools/retired-clips.json` (decided December 27, 2026). Keep any capture that has no replacement.
* The published site must stay well under 1 GB.

## 7. Privacy and publication

These are the director’s decisions. Do not change them without him.

* Transcriptions through 1962 may be published (December 23, 2026). Accusers may be named.
* Parents and other kin named in public records belong on the site, with the record cited (December 24, 2026).
* Survivors who may still be living appear with the relationship, a permanent `KIN-####` reference in place of the name, and a note
  to write to the director. Their names, and the citation of any obituary that lists them, stay in the private master. They must never enter this
  repository, including code, data, tests, images and commit messages.
* The master supplies the `KIN-####` references. Never make one from a name, reuse one or publish the lookup.
* For the July 1, 2027 reference date, treat a descendant born after July 1, 1927 with no documented death as possibly living. Withhold the name when
  dates are unknown or unclear, or when anything else suggests the person may be living. Reaching 100 is not proof of death.
* Keep private links and review ratings off the site.
* Keep the `noindex` and `no-referrer` tags until the director asks for their removal.
* Do not change who can see the repository.

## 8. Branches

* Start from the current `main`. Check for other open branches and read the newest file in `research/handoffs/`.
* Name branches `research/newspapers-YYYY-MM-DD`, `integration/research-YYYY-MM-DD`, `feature/…` or `fix/…`.
* A research branch holds scans and a handoff. It does not hold changes to `data/`, page code or build scripts.
* Never force-push a shared branch or drop another contributor’s work.
* The site and this repository do not name the people who did the research (decided December 30, 2026). Say “the original research” for work done before AI was used and “the project’s researchers” for the people who direct it now. `tools/credits.py` changes the names in the private sheets, and `tools/audit_evidence.cjs` stops if one gets through.
* `main` is the live site. Push to it only after the director approves that version.

## 9. Handing over research

Every batch comes with two files in [`research/handoffs/`](research/handoffs/README.md): a short note and a JSON list. Check the list before you
push:

    python3 tools/check_handoff.py research/handoffs/2026-12-27-newspapers-a.json

Then set the batch to “Ready for review” in the **Research Handoffs** tab of the master. The maintainer records when it is
integrated and when it is published.

## 10. Before a release

The maintainer:

1. compares the branch with `main` and looks for overlapping edits;
2. exports a fresh master and rebuilds everything from it (CLAUDE.md has the steps);
3. explains every changed count and every new warning, without loosening a test to hide one;
4. checks identifiers, scans, reading order, downloads and links;
5. tests phone and desktop widths, privacy and repository size;
6. waits for the director’s approval, publishes, and checks the live site;
7. points temporary links in the sheets to the live site and records the commit and date.

## 11. When things conflict

Keep the existing material. Say exactly what disagrees. Check the sources, write down a proposed answer, and send open
questions of history or policy to the director. Do not settle a real disagreement by overwriting someone’s work.

## 12. Reporting

Say what changed, what was checked, what is unresolved, and who needs to act. Say whether the work is researched, integrated or
published. Write handoffs so that another assistant can carry on without seeing your conversation.
