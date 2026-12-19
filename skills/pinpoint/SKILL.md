---
name: pinpoint
description: Diagnose the cause of an observed problem. Use for unexpected behavior, regressions, recurring failures, or requests to trace a specific incident to its cause.
---

Establish what was expected, what happened, and under which conditions. Treat proposed causes, including the user's explanation, as hypotheses until evidence connects them to the observation.

Choose the check that best distinguishes the plausible explanations given the available evidence. For example, recovery after a restart shows that restarting helped. To attribute the failure to a stale cache, look for evidence specific to the cache, such as whether clearing it alone restores the expected behavior.

Explain in plain language how the evidence connects the cause to the symptom, including contributing factors when supported. If competing explanations would change the diagnosis or remedy, pursue the most informative feasible check. Stop when the evidence supports the decision the user needs or further investigation is unlikely to change it. When the cause remains uncertain, state what is established, what remains open, and what observation would distinguish the alternatives.

Keep experiments reversible and within the user's authorization. Make persistent corrective changes only when the user requests a fix.
