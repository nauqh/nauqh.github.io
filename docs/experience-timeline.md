# Work history layout

Exploration only. The company tabs were replaced on 2026-12-26. See Study ruler and Marked answer in [DESIGN.md](../DESIGN.md).

Reviewed 2026-12-20. The two CoderSchool roles overlap, so show the role and dates before visitors choose an entry. The dates in [the resume](../assets/pdf/resume.pdf) are October 2024 to present for Automation Engineer and September 2023 to July 2026 for Operations Executive.

| Reference | Observation | Portfolio decision |
| --- | --- | --- |
| [Brittany Chiang, v4](https://v4.brittanychiang.com/#jobs) | Five employer tabs share one reading area. | Restore the compact desktop layout. List jobs rather than employers so both CoderSchool roles are visible. |
| [Brittany Chiang, current](https://brittanychiang.com/#experience) | Each entry keeps dates separate from its description. | Leave dates visible in the list even when another note is selected. |
| [GitHub Primer Timeline](https://primer.style/components/timeline/) | Timeline items connect along a vertical line. | Use a solid line between markers. Selection changes the marker, not the line length. |
| [WAI-ARIA tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) | Vertical tabs use Up and Down arrows, with optional Home and End. | Use these keys for the desktop list and keep only the selected role in the tab order. |
| [HTML disclosure elements](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element) | A summary labels the associated disclosure. | On narrow screens and without JavaScript, keep each note immediately under its own summary. |
