# Copy standards — state the value, never beg

Applies to every public message, page and outreach draft written by an agent.

## Why

Nielsen Norman Group measured that users scan, detest "marketese", and perform better with concise, scannable, objective language (https://www.nngroup.com/articles/how-users-read-on-the-web/). Stanford's credibility research says trust rises when claims are verifiable, a real organization is visible, contact is easy, design is professional, and small errors are absent (https://credibility.stanford.edu/guidelines/index.html). Begging signals low status and shifts the reader's attention from the product to the sender's need.

## Rules

1. **State what it does, for whom, and what it costs.** One sentence each. No superlatives without a linked proof.
2. **No pleading.** Forbidden: "no reply needed", "we are not asking for anything", "please consider", "if you have a moment", "sorry to bother", "I would be grateful". These reduce trust instead of increasing it.
3. **No invented urgency or scarcity.** No "limited", "only today", "spaces filling" unless a dated source is linked.
4. **No invented social proof.** No customer count, testimonial, review, or "used by teams" unless a named, openable source exists.
5. **Disclose authorship plainly once.** "I maintain Navego" is enough. Do not apologize for it.
6. **One clear action.** A reader should know exactly what to do next: read, install, buy, or reply. One primary action per message.
7. **Respect a no.** If the answer is not useful, end politely and stop. Do not ask a second time in the same window.
8. **Use proof, not adjectives.** Link the repo, the artifact, the recorded run. If there is no proof, leave the claim out.

## Gate

`scripts/dev/agent-fleet/copy-gate.ts` refuses drafts containing forbidden phrases and requires one action plus one disclosure. Only verdict `pass` may be sent.
