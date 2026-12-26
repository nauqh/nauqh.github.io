# Experience: showing concurrent roles

Exploration only. The company tabs were replaced on 2026-12-26. See Study ruler and Marked answer in [DESIGN.md](../DESIGN.md).

Reviewed 2026-12-20. Design options only. Keep the company tabs, white detail card, metric chips and arrow-only page flip.

## What a reader misses

The [current tabs](../index.html#L477) repeat CoderSchool and put the dates inside separate panels. The [resume](../assets/pdf/Resume.pdf) shows that Automation started in October 2024 while Operations continued through July 2026. A promotion arrow or sequential milestones would imply a handoff that the dates do not support. [GOV.UK's tabs guidance](https://design-system.service.gov.uk/components/tabs/#when-not-to-use-this-component) specifically cautions against making readers switch tabs to compare facts.

## Options

1. **Pencil bracket.** Group the two CoderSchool tabs with a hand-drawn bracket in the margin. Add one short note: "Both roles: Oct 2024 to Jul 2026". On narrow screens, place the note inside either CoderSchool card below the dates. This answers the overlap question without introducing another control. It does not show the earlier overlaps.
2. **Notebook ruler.** Above the tabs, align four thin strokes against shared year ticks. Label each by role, keep the current one open-ended and darken the selected stroke. [Google's timeline examples](https://developers.google.com/chart/interactive/docs/gallery/timeline) show how separate rows on one time scale reveal concurrent terms. Borrow the layout, not the library. Better for comparing all four roles, but adds height and repeats the tab labels.
3. **Role-first labels.** Lead with Automation Engineer and Operations Executive, then set CoderSchool in smaller type. This fixes the repeated first word but leaves the overlap hidden. A useful fallback if the margin note feels busy.

Keep the [existing tab controls](../assets/js/main.js#L231) as the only selectors. Follow the [W3C tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) for focus and keyboard interaction. Keep any visual bracket decorative and the dates in real text.

Review question: Can someone tell when both CoderSchool roles ran together without switching tabs?
