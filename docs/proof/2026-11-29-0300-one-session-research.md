# One-session research (2026-11-29)

Owner asked whether the fleet could stay in a single session and what is best. RF-030 records six sources: Lost in the Middle, METR task horizon, Anthropic building effective agents, Microsoft orchestration patterns, SRE toil and our own one-key/40-rpm constraint.

Verdict: technically possible, practically worse. Research favours one small manager context plus short-lived workers with clean context, communicating through files. The visible new sessions are one bounded ticket each, not extra agents to manage. Worth changing is the clarity of worker titles, not the session count. No code changed; no one-session flag was added because the owner asked for research on what is best.

Settled external revenue remains $0.00, 0 orders.