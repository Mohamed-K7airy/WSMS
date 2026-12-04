# Customer Portal Page Overrides

> **PROJECT:** Smart Workspace Management System
> **Generated:** 2026-12-03 14:41:22
> **Page Type:** Checkout / Payment

> **IMPORTANT:** Rules in this file **override** the Master file (`design-system/smart-workspace-management-system/MASTER.md`).
> Only deviations from the Master are documented here. For all other rules, refer to the Master.

---

## Page-Specific Rules

### Layout Overrides

- **Max Width:** 1024px (mobile-first design starting at 375px with sticky bottom navigation on mobile and clean top header on desktop)
- **Layout:** Mobile-first single column on phones (`375px`), 2-column menu + sticky cart/bill summary on tablet/desktop (`>= 1024px`)

### Spacing Overrides

- **Content Density:** Comfortable (5/10) -- touch-friendly controls with minimum `44px x 44px` tap targets for QR scanning, quantity steppers, and checkout CTA.

### Typography Overrides

- Use `Alexandria` for portal headings, live ticking session timer (`HH:MM:SS` with `tabular-nums`), and EGP prices; use `Readex Pro` for menu items, status messages, and buttons.

### Color Overrides

- Follow Master Light & Dark tokens. Highlight active session status card and primary Checkout / Place Order CTAs with high-contrast Monochrome Obsidian Primary (`#18181B` light / `#FAFAFA` dark) or Refined Amber Gold Accent (`#B45309` light / `#F59E0B` dark).

### Component Overrides

- Avoid: Desktop-first layouts that cause horizontal overflow on `375px` viewports.
- Avoid: Announcing bare numbers in screen-reader live regions (use atomic messages like `"3 items in cart"`).
- Avoid: Allowing order cancellation UI once order status transitions past `Pending` (BR-08).

---

## Page-Specific Components

- **QR Table Scanner & Manual Code Fallback:** Camera-based QR scanner (`html5-qrcode`) plus manual table QR code input fallback (handles camera permission denial gracefully) and direct `/scan/[qrCode]` URL entry.
- **Live Session Status Banner:** Displays table number, status (`Pending Approval`, `Active`, `Rejected` with reason + retry option per BR-27 & BR-30), live proportional timer, and current running session cost in EGP.
- **Menu Catalog & Cart Drawer:** Available products filterable by search, quantity controls, instant cart subtotal, and Place Order action (enabled only during an `Active` session per BR-10).
- **Order Tracker List:** Shows independent orders with live status pipeline (`Pending` -> `Preparing` -> `Ready` -> `Delivered` / `Cancelled`) and Cancel button visible strictly while `Pending`.
- **Live Bill & Checkout Panel:** Transparent itemized breakdown (`Session Cost = Hourly Rate x (Minutes / 60)`, non-cancelled `Orders Cost`, `Total Bill EGP`), clear blocking notice when `Pending` / `Preparing` / `Ready` orders exist during Checkout Request (BR-19), and Cash Payment waiting confirmation status.

---

## Recommendations

- Responsive: Mobile-first (`375px`, `768px`, `1024px`, `1440px`), proper viewport meta, bottom padding to clear sticky navigation bars.
- Accessibility: Focusable error summaries on auth/checkout forms, semantic status announcements, reduced-motion support.
- Strict Zero-Emoji Rule: Use Phosphor Icons (`@phosphor-icons/react`) exclusively across all navigation, status indicators, and menu badges.
