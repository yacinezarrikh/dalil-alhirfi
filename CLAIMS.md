# طلبات أصحاب المحلات — zid raqmak / Ajoutez votre numéro

The app lets a shop owner add the phone number of their own business. It exists because the
numbers we can harvest from open data are thin (11.0% of places on 27 Dec 2026) and because
inference from proximity produced wrong numbers.

## How it works

1. On any place with no phone, the result card shows **زيد رقمك / Ajoutez votre numéro**.
2. The sheet asks for the number, validates it as a Moroccan number (05/06/07/08 or +212),
   and builds a WhatsApp message:

   ```
   CLAIM|<lat,lng at 5 dp>|<place name>|<number in +212 … form>
   ```

3. The message goes to `CLAIM_WA` (constant at the top of `app.js`) and **must be sent from
   the shop's own phone**. The sender's WhatsApp number is the proof of ownership: the merge
   step rejects any message whose sender differs from the number being claimed.
4. Accepted claims live in `data/claims.json` and are read by the app at load time, so they
   survive the daily data rebuild (they are a layer, not an edit to `places.json`).

## For the agent that maintains this app

- Read the claim messages from the app's WhatsApp line. Each message is one line.
- Put them in a text file, one per line: `SENDER<TAB>CLAIM|key|name|phone` (or pass
  `--sender` when the export does not carry it), then run:

  ```
  python3 scripts/merge-claims.py --inbox claims-inbox.txt [--dry-run]
  ```

- The script rejects: unknown place key, name mismatch, non-Moroccan number, and a sender
  number that differs from the claimed number. A claim that disagrees with an already
  verified number is stored as `conflict` and is **not** applied; both numbers stay on record.
- Commit `data/claims.json`. Bump `VERSION` in `sw.js` when the app shell changes.
- Cost per claim: about a minute (read message, append a line, run the script, commit).

## What an attacker can still do

- Send a claim from a number they control that happens to belong to the shop (for example a
  shop phone they own or have taken over). The check proves the sender controls the number,
  not that they own the shop. A number that is already published for the place is the main
  guard against this, since a differing number lands as `conflict` and is never applied.
- Claim a place that has no number at all with any number they control, including one that is
  not the shop's. Nothing in a static app can rule this out; the defence is that the claim is
  only ever shown as "رقم من صاحب المحل" and the owner can overwrite it later with the same
  flow.
- Spam the WhatsApp line. The merge step is manual, so nothing reaches the app unreviewed.

## Files

- `data/claims.json` — accepted and conflicting claims, keyed by `lat,lng`.
- `scripts/merge-claims.py` — validates and merges.
- `app.js` — `openClaim()`, `maPhone()`, the merge in `mapRows()`, `CLAIM_WA`.
