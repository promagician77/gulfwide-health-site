# Will the Gulfwide Dashboard still be right in March? (demo page)

Static page. Deploy this folder as is (`vercel deploy`); `vercel.json` sets the headers and there is no build step.

A seeded simulation of the twelve weeks after handoff (from 2026-12-21): five fictional node sheets, 188 projects, node leads keeping them current under four reminder designs. Every behavioral number is an assumption; they are listed on the page and the three that matter most are varied in a 27-cell grid.

## Measured
- Over 200 seeded runs per design, after 12 weeks: rows matching the real project (stage and health): dashboard only 81%, per-row alerts 83%, Monday digest 87%, digest with follow-up 87%.
- Rows reviewed in the last 60 days: 16%, 31%, 80%, 79%. Open data-check problems: 28.3, 23.0, 0.5, 0.4.
- Emails per node lead per week: per-row alerts 3.5 (20.0 in week 1), digest 0.8.
- Across 27 sets of assumptions (response, fatigue, capacity), a digest is the most accurate design in 27 of 27, and beats per-row alerts in 27 of 27.
- The Review Due and Data Check helper-column formulas, evaluated row by row on the go-live sheets, agree with the engine on all 188 rows; the Health score summary formula matches the engine for all five nodes.
- Tests: 22 of 22 checks. Browser: 16 of 16; axe 4.14.1: 0 violations in 28 views.

## Not measured
- How real node leads behave. Response, fatigue, capacity and the rest are assumptions, shown on the page; change them on the "Try it" tab.
- Smartsheet itself: formulas are evaluated by a small evaluator written for this page; the workflows are a spec.

Fonts: Piazzolla and Reddit Sans (SIL Open Font License, files in /fonts).

Prepared by Santiago
