# Admin Dashboard Page Overrides

> **PROJECT:** Smart Workspace Management System
> **Generated:** 2026-12-03 14:41:22
> **Page Type:** Dashboard / Data View

> **IMPORTANT:** Rules in this file **override** the Master file (`design-system/smart-workspace-management-system/MASTER.md`).
> Only deviations from the Master are documented here. For all other rules, refer to the Master.

---

## Page-Specific Rules

### Layout Overrides

- **Max Width:** 1440px or full-width fluid workspace with collapsible 240px left sidebar (`64px` collapsed)
- **Grid:** 12-column responsive grid for KPI cards, active table grid, live order queue, and analytics charts
- **Sections:** Top status bar (live pending counts + theme toggle) > KPI Summary Row > Live Operational Queues (Session Requests, Order Preparation, Checkout/Cash Confirmation) > Tables & Menu CRUD / Reports

### Spacing Overrides

- **Content Density:** High (8/10) -- compact 8px-24px spacing scale optimized for operational scanning

### Typography Overrides

- Use `Alexandria` (SemiBold 600 / Bold 700) for dashboard headings, table headers, and `tabular-nums` KPIs, durations, EGP bills, and IDs; use `Readex Pro` for body text and dense operational rows.

### Color Overrides

- **Strategy:** Pure Neutral (`#FAFAFA`) and True Obsidian Carbon (`#09090B`) surfaces with Monochrome Obsidian (`#18181B` / `#FAFAFA`) primary accents, Amber Gold (`#B45309` / `#F59E0B`) CTAs, and semantic status badges (Emerald/Amber/Sky/Crimson) always paired with text labels and Phosphor icons.

### Component Overrides

- Use `shadcn/ui` `Table` + `@tanstack/react-table` for Sessions, Orders, Tables, Products, and Bills tables.
- Use `Recharts` with accessible data-table fallbacks and keyboard-accessible tooltips for Reports (Revenue Trend Line/Area Chart, Orders by Product Bar Chart, Table Occupancy Summary).
- Use `sonner` semantic toasts (`toast.success`, `toast.error`) for Admin actions (Approve/Reject Session, Update Order Status, Confirm Cash Payment).
- Avoid: Leaving UI frozen without loading/pending state feedback.
- Avoid: Making drag-and-drop the only way to advance order statuses (always provide explicit action buttons and keyboard support).

---

## Page-Specific Components

- **Live Session Request Queue:** Approve / Reject with optional rejection reason modal (BR-26, BR-27).
- **Order Preparation Board:** Status stepper buttons (`Pending` -> `Preparing` -> `Ready` -> `Delivered`).
- **Final Bill Review & Cash Confirmation Modal:** Displays itemized breakdown (`Session Cost + Orders Cost = Total EGP`), checks that zero non-cancelled orders remain incomplete (BR-19), supports Confirm Cash / Reject Payment Amount (Scenario 2 & 3), and disables confirmation once Confirmed (BR-24).
- **Table & QR Code Manager:** Printable SVG QR Code card per table with copyable table URL.

---

## Recommendations

- Effects: Subtle row hover highlight (150ms), skeleton loading states, smooth filter transitions.
- Accessibility: Full keyboard navigation across tables and modals, focusable error summary on invalid forms, `aria-live="polite"` for new incoming session/checkout notifications.
- Strict Zero-Emoji Rule: All status badges, nav items, and alerts use Phosphor Icons only.
