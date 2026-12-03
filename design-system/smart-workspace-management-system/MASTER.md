# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Smart Workspace Management System
**Generated:** 2026-12-03 14:41:22
**Category:** SaaS (General)
**Design Dials:** Variance 4/10 (Balanced / Modern) | Motion 3/10 (Subtle) | Density 7/10 (Standard)

---

## Global Rules

### Color Palette (Light & Dark Mode Parity)

#### Light Mode Tokens (Default)
| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#2563EB` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#1D4ED8` | `--color-secondary` |
| On Secondary | `#FFFFFF` | `--color-on-secondary` |
| Accent/CTA | `#C2410C` | `--color-accent` |
| On Accent/CTA | `#FFFFFF` | `--color-on-accent` |
| Background | `#F8FAFC` | `--color-background` |
| Foreground | `#0F172A` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#0F172A` | `--color-card-foreground` |
| Muted | `#EEF2F6` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#E2E8F0` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#2563EB` | `--color-ring` |

#### Dark Mode Tokens (`class="dark"`)
| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#3B82F6` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#60A5FA` | `--color-secondary` |
| On Secondary | `#0F172A` | `--color-on-secondary` |
| Accent/CTA | `#F97316` | `--color-accent` |
| On Accent/CTA | `#0F172A` | `--color-on-accent` |
| Background | `#0B1120` | `--color-background` |
| Foreground | `#F8FAFC` | `--color-foreground` |
| Card | `#111827` | `--color-card` |
| Card Foreground | `#F8FAFC` | `--color-card-foreground` |
| Muted | `#1E293B` | `--color-muted` |
| Muted Foreground | `#94A3B8` | `--color-muted-foreground` |
| Border | `#334155` | `--color-border` |
| Destructive | `#EF4444` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#60A5FA` | `--color-ring` |

#### Semantic Status Tokens (Never rely on color alone; always pair with text label + Phosphor icon)
| Domain Status | Light Bg / Text | Dark Bg / Text |
|---------------|-----------------|----------------|
| Available / Active / Delivered / Confirmed | `#ECFDF5` / `#065F46` | `#064E3B` / `#6EE7B7` |
| Pending / Preparing | `#FFFBEB` / `#92400E` | `#78350F` / `#FCD34D` |
| Ready (Order) / Occupied (Table) | `#EFF6FF` / `#1E40AF` | `#1E3A8A` / `#93C5FD` |
| Rejected / Cancelled | `#FEF2F2` / `#991B1B` | `#7F1D1D` / `#FCA5A5` |

**Color Notes:** Trust blue (`#2563EB`) + warm copper-orange CTA (`#C2410C` light / `#F97316` dark) tuned for WCAG AA >= 4.5:1 text contrast in both themes.

### Typography (Arabic RTL-First)

- **Display / Heading Font:** Cairo (Weights 500, 600, 700, 800 -- Arabic + Latin)
- **UI & Body Font:** IBM Plex Sans Arabic (Weights 300-700 -- crisp Arabic dashboard & portal readability)
- **Numbers & Timers Font:** Cairo (`font-variant-numeric: tabular-nums` with `dir="ltr"` for timers and QR codes -- clean geometric numerals without slashed zeros)
- **Direction:** Full RTL (`lang="ar" dir="rtl"`) across all layouts, sidebars, drawers, tables, and modals.

### Iconography (Strict Zero-Emoji Rule)

- **Mandatory Library:** Phosphor Icons (`@phosphor-icons/react`), consistent `regular` stroke weight (1.5px-2px), `fill` only for active nav states.
- **Icon Size Tokens:** `icon-sm = 16px`, `icon-md = 20px`, `icon-lg = 24px`.
- **Accessibility:** Decorative icons beside text MUST include `aria-hidden="true"`. Icon-only buttons MUST have descriptive `aria-label`.
- **ZERO EMOJIS:** No Unicode emojis anywhere in UI text, buttons, badges, notifications, documentation, or code comments.

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Calistoga:ital@0;1&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
```

### Spacing Variables

*Density: 7/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #EA580C;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #2563EB;
  border: 2px solid #2563EB;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #F8FAFC;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #2563EB;
  outline: none;
  box-shadow: 0 0 0 3px #2563EB20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Glassmorphism

**Keywords:** Frosted glass, transparent, blurred background, layered, vibrant background, light source, depth, multi-layer

**Best For:** Modern SaaS, financial dashboards, high-end corporate, lifestyle apps, modal overlays, navigation

**Key Effects:** Backdrop blur (10-20px), subtle border (1px solid rgba white 0.2), light reflection, Z-depth

### Page Pattern

**Pattern Name:** Hero + Features + CTA

- **Conversion Strategy:** Deep CTA placement. For CTA label text, verify at least 4.5:1 against the button fill; use 7:1 only when the product explicitly targets AAA normal-text contrast. Keep focus and component boundaries independently visible. Disable hero parallax under reduced motion and render its static final state.
- **CTA Placement:** Hero (sticky) + Bottom
- **Section Order:** Hero with headline/image > Value prop > Key features (3-5) > CTA section > Footer

---

## Motion

**Scroll Reveal** (Subtle) — Trigger: scroll (viewport enter) | Duration: 300-400ms | Easing: `power1.out`

```js
gsap.from(el, { opacity: 0, y: 12, duration: 0.35, ease: 'power1.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
```

**Framework notes:** Requires the ScrollTrigger plugin registered once via gsap.registerPlugin(ScrollTrigger); Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- [DO] Keep the y offset small (8-16px) so it reads as a fade, not a slide
- [DO NOT] Reveal below-the-fold content needed for SEO/crawlers as invisible-by-default without a no-JS fallback
- [NOTE] `toggleActions: 'play none none reverse'` avoids re-triggering on every scroll direction change

---

## Anti-Patterns (Do NOT Use)

- [FORBIDDEN] Excessive animation
- [FORBIDDEN] Dark mode by default (default to Light mode with user-controlled Light/Dark toggle)

### Additional Forbidden Patterns

- [FORBIDDEN] **Emojis anywhere** -- Never use emojis as icons, bullets, alerts, or copy; use Phosphor Icons (`@phosphor-icons/react`) exclusively
- [FORBIDDEN] **Missing cursor:pointer** -- All clickable elements must have `cursor:pointer`
- [FORBIDDEN] **Layout-shifting hovers** -- Avoid scale transforms that shift layout
- [FORBIDDEN] **Low contrast text** -- Maintain 4.5:1 minimum contrast ratio in both Light and Dark themes
- [FORBIDDEN] **Instant state changes** -- Always use smooth transitions (150-300ms) respecting `prefers-reduced-motion`
- [FORBIDDEN] **Invisible focus states** -- Focus states must be clearly visible for keyboard navigation

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] Zero emojis anywhere in UI, code, docs, or notifications
- [ ] All icons come from `@phosphor-icons/react` with consistent stroke weight and sizing tokens
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light and Dark modes both verified for >= 4.5:1 normal text contrast and >= 3:1 non-text UI contrast
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive verified at 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
