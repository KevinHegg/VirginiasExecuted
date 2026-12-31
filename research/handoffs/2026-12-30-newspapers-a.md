# Dignity | The threat of dissection and the fate of a body

December 30, 2026 · ChatGPT · Research for Claude to integrate after review

The comprehensive master has six new Articles records and six revision entries. All six are historical context. Leave their Virginia execution and person fields blank. The branch adds ten scans and this handoff. The site has not changed.

## Suggested placement in Dignity

Start with the September 1881 postcard. While President Garfield was still alive, a Baltimore writer wanted a medical college to take Charles Guiteau apart while he lived. A Lynchburg newspaper printed the threat. A separate writer from Danville sent verse about the gallows. Keep the two writers distinct.

Then put the three Pennsylvania notices together as **one prediction in three printings**. The papers said physicians would dissect Leon Czolgosz, photograph his brain and send his bones to Washington. The last paper printed the prediction two days after his October 29 execution. Give readers access to all three versions.

Pair the two October 30 reports. Both describe an autopsy and burial at Auburn Prison in New York. The Inquirer says Spitzka made drawings of the brain. The Post says the physicians replaced the body parts. Neither confirms that a museum received bones or that a medical class dissected the body. The accounts differ about quicklime and when relatives arrived. Attribute both accounts. The Post's twelve hours was an estimate.

Close with the existing [A0456](../../clips/press-k161.jpg) (K161), *Daily Press*, March 28, 1908. The paper reports that James B. Parker, the Black man it credits with disarming Czolgosz, lay on the dissecting table before a class at Jefferson Medical College. Link [A0372](../../clips/press-k117.jpg) (K117) for Robert W. Brown’s fear of the dissecting table on his way to the gallows. Use the master for the exact words. These comparisons supply no evidence of a Virginia transfer, law or Board decision.

## Reading order and source checks

Searched Newspapers.com for Guiteau and Czolgosz with terms including dissection, medical college, dissected and coffin. Read the original pages. Preserved irregular spelling and grammar, with brackets for supplied letters or uncertain type. The short items are complete news briefs. Adjacent unrelated briefs in the same columns are excluded.

| Master ID | Issue and original | What to check |
|---|---|---|
| A1229 | *The Daily News*, Lynchburg, [Sept. 6, 1881, p. 2](https://www.newspapers.com/image/1015174908/) | [Front page](https://www.newspapers.com/image/1015174907/) confirms title. Listed under The News and Advance. Faint letter in Washington Star credit. Includes the verse and its postscript. |
| A1230 | *Public Opinion*, Chambersburg, [Oct. 19, 1901, p. 2](https://www.newspapers.com/image/551558465/) | Opening item of The Whirl of The Busy World, including heading and deck. |
| A1231 | *Public Weekly Opinion*, Chambersburg, [Oct. 25, 1901, p. 2](https://www.newspapers.com/image/552361811/) | Running title Public Opinion. Same paragraph below the Agricultural Building item. |
| A1232 | *The Fulton County News*, McConnellsburg, [Oct. 31, 1901, p. 4](https://www.newspapers.com/image/143726109/) | Unheaded. Prints “declare” and omits the article before “plaster cast.” |
| A1233 | *The Philadelphia Inquirer*, Oct. 30, 1901, [p. 1](https://www.newspapers.com/image/168073226/) and [p. 2](https://www.newspapers.com/image/168073397/) | a opens in col. 8. b and c cover p. 2, col. 3. d and e finish in cols. 4 and 5 below other stories. Keep the printed continuation after “de-” and check the join “coher- / ent.” Autopsy and burial are in e. Several damaged letters are bracketed. |
| A1234 | *The Pittsburg Post*, [Oct. 30, 1901, p. 7](https://www.newspapers.com/image/86384062/) | Archive adds an h to Pittsburg. First column through the visit by relatives. Ink obscures part of “prison.” |

All ten grayscale JPEGs are native crops of the archive downloads, 361–462 pixels wide, below the 500-pixel target. All opened and were checked for first and last lines. No enlargement or viewer controls. The private master lists the first filename for each record. The paired JSON supplies all images in order.

## Integration

1. Compare the research branch with current main. Work on an integration branch. Export a fresh private master. Run `python3 tools/check_handoff.py research/handoffs/2026-12-30-newspapers-a.json --master "$MASTER" --apply` with the local export path in MASTER. Check the resulting six entries in `tools/reviewed-clippings.json`.
2. Rebuild from the master. Link the six records in Dignity using the existing article reader and verify each `#news-A…` link, including the two existing comparisons. Check the five-part Inquirer sequence and preserve line breaks in the Danville verse. Verify the six new articles and ten scans leave execution and disposition counts unchanged.
3. Run the project checks, including privacy and mobile reading. Keep noindex and no-referrer. Record review and integration in Research Handoffs. Wait for the director’s release approval before publishing.
