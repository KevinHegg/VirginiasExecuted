# Research handoffs

Each batch of research has two files here with the same name: a short note (`.md`) for people and a list (`.json`) that
`tools/check_handoff.py` can check. These files are public. Leave out private links, sheet IDs, the names of people who may be living and
unproved leads about families.

Name them `YYYY-MM-DD-subject-a`, with a second letter if there is more than one batch that day.

## The note

Date and contributor. What was searched and why. What was found. What is unresolved. Corrections to consider, with the source. What was
checked, and what was not.

## The list

```json
{
  "batch": "2026-12-27-newspapers-a",
  "date": "2026-12-27",
  "contributor": "ChatGPT",
  "area": "newspapers",
  "branch": "press-review-dec27",
  "starting_commit": "3730a4b",
  "master_fields": ["Transcription", "Clip file", "Reading"],
  "articles": {
    "A0135": {
      "date": "1905-02-11",
      "status": "complete",
      "images": ["clips/press-a0135a.jpg", "clips/press-a0135b.jpg", "clips/press-a0135c.jpg"],
      "public_note": "The article resumes on page 10."
    }
  },
  "other_records": [],
  "questions": []
}
```

| Field | Meaning |
|---|---|
| `articles` | Keyed by article ID. The transcription itself stays in the master. |
| `date` | The issue date, as in the master. |
| `status` | `complete`, `partial` or `lead`. A partial needs a `partial` sentence saying what is missing. A lead has no images. |
| `images` | In reading order. |
| `public_note` | Shown on the site under the article. May be empty. |
| `other_records` | Death records, court papers and other sources: `{"id": "", "execution_id": "", "source": "", "finding": ""}`. |
| `questions` | Points for the director or the maintainer to decide. |

## Status in the master

The **Research Handoffs** tab uses one of these: In progress, Ready for review, Under review, Changes requested, Integrated, Published,
Deferred. The research assistant sets the first two. The maintainer sets the rest.
