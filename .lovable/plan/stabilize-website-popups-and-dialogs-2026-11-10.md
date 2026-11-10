# Stabilize website popups and dialogs

## Goal
Stop popup, modal, and dialog flickering without changing the website's appearance or existing form behavior.

## Confirmed finding
College detail pages render the site-wide Apply Now popup through `Layout` and also render a second college-specific Apply Now popup. Both use the same dismissal key and delay, so they can open together.

## Work
1. Audit shared dialog/sheet wrappers and their current callers for duplicate instances, repeated state changes, unstable effects, and lifecycle or style conflicts.
2. Trace the initial-load and college Apply Now conditions; remove the duplicate rendering while preserving the college-specific title and course choices, global Apply Now button, delay, and dismissal behavior.
3. Apply only source-level fixes supported by the audit; keep existing layouts, styling, form submission, and backend behavior unchanged.

## Verification
- Open and close the initial-load popup and the college-specific popup repeatedly; confirm only the intended popup appears and stays interactive.
- Check dialog close, Escape/outside-click behavior where currently supported, input typing, and form state while open.
- Inspect the available popup/dialog callers and run the project's relevant checks; report any flows that cannot be exercised.

## Technical details
- Likely touchpoints: `src/components/lead/ApplyNowPopup.tsx`, `src/components/layout/Layout.tsx`, `src/pages/CollegeDetail.tsx`, and shared dialog wrappers only if the audit confirms a shared cause.
- No database, authentication, API, redesign, animation additions, or unrelated changes.
