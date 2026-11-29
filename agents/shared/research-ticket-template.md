# Research ticket template

Research is not a lane. It is a bounded ticket written when a decision needs dated evidence.

Title: operator -> research task -> <date>

Body must name: the decision this evidence supports, the `decision-change:` line saying exactly what action the answer would change (a ticket with no decision-change has zero value of information and is refused), at least one exact public URL **outside this site and this repository** to read with the internet browser, plus the live artefact URL, and a `barrier:` line naming the human obstacle (distrust, confusion, cognitive_load, risk, no_proof, social_proof, habit or price_uncertainty), plus an `adoption:` line naming the measured adoption failure (no_market_need, bad_timing, unit_economics, no_distribution, low_usefulness, low_ease_of_use, low_trialability, low_observability or social_proof_gap), what fact to extract, the date of the reading, and the ID and path where the result lands: shared/findings/RF-<next-number>-<ISO-date>-<slug>.md. The next number is the highest ID in shared/findings/index.md plus one. Acceptance: one dated row with an openable URL, no invented claim, no personal contact data, and no outreach performed by the research task.

A research task never sends a message and never opens a standing agent.

Before dispatch, run `node scripts/dev/agent-fleet/research-gate.ts <ticket-name.md>` with the bare filename, which the gate matches against entries in the queue and `agents/shared`. Only verdict `run` is dispatched; `skip` means the question is already answered or the ticket asks for outreach, and `needs-human` means the ticket is incomplete. The gate is deterministic, so a model never spends a run discovering those facts.
