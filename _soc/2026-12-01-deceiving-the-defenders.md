---
title: "Deceiving the Defenders: Triaging a Living off Trusted Sites Attack"
date: 2026-12-01
permalink: /soc-notes/deceiving-the-defenders/
tags: [soc, phishing, lots, kql, defender-xdr, sentinel, devfest]
status: Talk slides
excerpt: DevFest 2026 talk. A redacted phishing case that passed SPF, DKIM and DMARC by riding on Google AppSheet, and how it was triaged from alert to evidence. Slides available as a PDF.
---

<p>
  <a class="button primary" href="{{ '/assets/files/deceiving-the-defenders-devfest-2026.pdf' | relative_url }}" download>Download the slides (PDF)</a>
</p>

## About the Talk

Slides from my DevFest 2026 talk. The case is real and fully redacted: a credential-phishing email sent through Google AppSheet passed SPF, DKIM and DMARC, bounced through Google's own redirects to a five-day-old domain, and survived automatic clean-up. Nobody clicked, and the investigation proved it with evidence.

## What's Inside

| Part | Covers |
| --- | --- |
| Warm-up | How phishing evolved, its variants, and real AI-driven attacks in the news |
| The attack | Living off Trusted Sites, SPF/DKIM/DMARC in plain words, the lure, and the attack flow |
| The investigation | Five-question triage method, OSINT on the redirect chain, KQL hunts for clicks, connections, downloads and sign-ins |
| Hands-on | Running KQL in Defender XDR Advanced hunting and Microsoft Sentinel, with pros and cons |
| Response | Blocking the IOC in Defender for Endpoint and the Tenant Allow/Block List |
| Quiz | Six questions with answers |

## Key Takeaways

- SPF, DKIM and DMARC confirm **who** sent a message, never **what** it says. When the sender really is Google, all three pass.
- Judge the destination, not the sender: unwrap every redirect, and treat domain age as a top signal.
- A `ZAP-failed` alert means a live phish is still in someone's inbox. Treat it as an active incident.
- Prove impact with data: hunt clicks, network connections, file writes and browser events, not just deliveries.
- Block the destination, not the borrowed sender. Blocking `noreply@appsheet.com` would break every legitimate AppSheet notification.

## Also Available

The same slides are on the [UNIT7000 Resources page](https://unit7000.org/resources), along with the community's membership, academy and CTF platform.
