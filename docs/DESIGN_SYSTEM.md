# Design System

This documents the current visual language. Formal brand approval and accessibility sign-off are **TBD**.

## Foundations

- Primary font: Inter via `next/font/google`.
- Page background: `#F8FAFC`.
- Brand amber: `#D4A22A`; Tailwind yellow variants are also used, creating an inconsistency to resolve.
- Navigation/admin surfaces: black with white text.
- Common surfaces: white cards, gray borders, rounded corners, soft shadows.
- Icons: Lucide React, React Icons, and local SVG assets.

## Inventory status language

| Status | Current visual convention |
|---|---|
| AVAILABLE | Green |
| HOLD | Yellow/amber |
| SOLD | Red or green depending on component — inconsistent, resolution **TBD** |
| CANCELLED | Gray |
| INVESTOR_UNIT | Blue |

Status must never be conveyed by color alone. Approved labels, colors, and icons are **TBD**.

## Components observed

- Top navigation with logo, dashboard links, profile menu, society switch, and logout.
- Responsive admin sidebar.
- Dashboard metric cards and clickable status filters.
- Plot/floor matrix cells with tooltips.
- Tables for users, brokers, customers, plots/floors, and sales.
- Modal forms using custom markup and Ant Design.
- Detail cards for value, broker, customer, co-applicant, payment, milestones, documents, and notes.
- Loading indicator based on `react-loading-indicators`.

## Interaction conventions

- Primary action: amber/yellow or green depending on workflow; standardization is **TBD**.
- Destructive action: red with confirmation where implemented.
- Disabled actions: gray or reduced opacity.
- Desktop/mobile breakpoints rely mostly on Tailwind `md` and `xl` utilities.

## Proposed data-entry and history conventions

- Validation errors appear beside the affected field, identify the expected format, and do not rely on color alone.
- Optional identity fields do not show an error when blank; a non-empty invalid value blocks submission.
- Display formatting is separate from canonical API/storage values so grouping does not alter calculations or data integrity.
- Indian digit grouping is proposed for approved monetary and large-number fields; applying commas to identifiers, dates, floor numbers, plot codes, postal codes, phones, PAN, or Aadhaar is prohibited unless explicitly approved.
- Phone and Aadhaar spacing is visual and must preserve keyboard navigation, selection, copy/paste, screen-reader output, and mobile input behavior.
- Transaction hover content must remain concise and keyboard accessible; complete history belongs in a dismissible side panel with focus trapping and focus return.
- A Notes textarea in an expanded/tall Notes section should grow to fill the available card height while retaining a practical minimum height and user resize behavior.
- Broker selection confirmation uses a clearly labelled green **Done** button below the search/results area. Green communicates successful selection, not final HOLD submission.

## Required future definition

- **TBD:** approved brand palette and logo usage.
- **TBD:** spacing, typography, radius, shadow, and z-index tokens.
- **TBD:** form validation/error/success/loading patterns.
- **TBD:** exact phone grouping, accepted country codes, PAN/email/Aadhaar validation rules, masking, and approved error copy.
- **TBD:** transaction-history hover density, side-panel width, event grouping, pagination, and responsive behavior.
- **TBD:** table behavior on small screens.
- **TBD:** WCAG target (recommended minimum: WCAG 2.2 AA).
- **TBD:** keyboard/focus behavior, contrast, screen-reader names, and reduced-motion behavior.
- **TBD:** whether `designs/*.html` should be retained as specifications or archived.
