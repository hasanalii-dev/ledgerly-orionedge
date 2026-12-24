# Capient Changelog

All notable changes to this project will be documented in this file.

## [v0.25.0] - 2026-11-14

### Added / Changed
- **One UI 9.5 Liquid Glass Design System & Theme Integration:**
  - Applied high-definition physical refraction, specular edge highlights, fluid blur, and squircle physics across landing pages, dashboard cards, and navigation.
  - Refined mobile bottom dock into translucent dark liquid glass (`backdrop-filter: blur(40px) saturate(200%) brightness(1.08)`), specular top glare hairline, and active pill capsule indicator.
  - Upgraded sidebar planner registry item to a One UI 9.5 stadium glass capsule with emerald gradient fill, specular top highlight line, and vibrant checkmark.
  - Removed nested scrollbar from the planner list in the sidebar for a unified, clean scroll experience.
  - Applied One UI 9.5 liquid glass squircle cards across About page features and narrative blocks.
- **Fast Native iOS Navigation & Tab Transitions:**
  - Implemented preloading (`defaultPreload: 'intent'`) across TanStack Router and navigation links.
  - Eliminated delayed wait gaps and added an ultra-fast 160ms hardware-accelerated blur fade transition, ensuring snappy, instantaneous tab navigation without GPU bottlenecking.
- **Executive Dashboard Quick Actions & KPI Cards:**
  - Refined the 4 top quick action cards (`Income`, `Expense`, `Accounts`, `Reports`) to sleek dark obsidian `#131516` glass with subtle hairline edge lighting and low-opacity upper glass glare.
  - Tuned down mobile KPI card red and green ambient corner blooms for a balanced, sophisticated appearance on small screens.
- **Landing Page Liquid Waves & Clean Depth:**
  - Restored smooth Gaussian blur liquid wave gradients with luminous bottom white/mint wave layers.
  - Fixed top wave clipping with an upward alpha mask (`maskImage: linear-gradient(to top, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)`) for seamless dissolution into the card background.
  - Made watermark SVG background icons clearly visible on the bottom-right of use-case cards.
- **App Version Tag:** Updated application version tag to `v0.25.0`.

---

### Added / Changed
- **Mobile Executive Dashboard & Native Feel:**
  - Redesigned Mobile Dashboard top greeting with enlarged typography and expanded profile avatar (`h-16 w-16`).
  - Positioned animated notification bell directly on top-right curve of profile avatar with live indicator badge.
  - Restored 4 quick action cards (`Income`, `Expense`, `Accounts`, `Reports`) to modern monochrome dark cards with clean neutral iconography.
- **Mobile Bottom Dock Overhaul:**
  - Added rich 36px Gaussian glass blur (`backdrop-filter: blur(36px) saturate(200%)`).
  - Removed opaque wrapper background to ensure rich, translucent blur across all scrolling content.
  - Added intuitive mobile gesture minimization (hold dock or swipe down to minimize, tap ChevronUp to restore).
  - Integrated mobile haptics engine and optimized drawer performance with zero lag.
  - Dismissible minimize hint with persistent storage in local storage.
- **Sidebar & App Version Tag:** Updated sidebar version tag to `v0.24`.

---

## [v0.23.0] - 2026-09-04

### Added / Changed
- **Expenses & Income Month Filtering & Monthly Tracking Import:**
  - Added full-year dynamic Month Filter dropdown across both Expenses and Income main registries with real-time monthly totals.
  - Added Month Selector inside the "Import from Monthly Tracking" dialog with live filtered & selected totals.
  - Added "Select All Filtered" quick toggle and memory-level safe allocation filtering.
- **Add Investment / Crypto Asset Modal Redesign:**
  - Streamlined into a compact, responsive multi-column grid layout reducing vertical height by ~40%.
  - Added Capient dashboard card curvature (`rounded-[32px]`), glowing emerald top-right gradient border, and ambient radial glow.
  - Added compact single-line horizontal presets pill bar (`+ BTC`, `+ ETH`, `+ SOL`, etc.).
- **macOS / iOS Dark Frosted Glass Toast Notifications:**
  - Replaced colored solid toast backgrounds with translucent dark glass (`rgba(14, 18, 16, 0.85)`), specular top highlights, and colored status icons only.
- **Aesthetic Frosted Glass Scrollbars:**
  - Clean neutral grey & white frosted glass floating scrollbars with 100% transparent tracks across tables and sidebar.
- **Sidebar & App Version Tag:** Updated sidebar version tag to `v0.23`.

---

## [v0.22.0] - 2026-08-27

### Added / Changed
- **Invoice Customization & Obsidian Tech Template:**
  - Added custom business logo upload and real-time live preview across all invoice templates.
  - Added inline editable issuer branding details (`Issued By`, company name, address, tax ID).
  - Introduced the new **Obsidian Tech** invoice template with deep charcoal surfaces, emerald borders, and modern data-density grid.
  - Made the Minimal Grid template table rounded with curved glass borders.
- **Loans & Debts Executive UI Overhaul:**
  - Upgraded top 4 metric cards to `DashboardKpiCard` architecture with top-right corner gradient strokes, ambient radial lights, circular glass icon pills, and an Amortization Progress track.
  - Replaced vibe-coded capsule pills with clean monospace uppercase classification tags (`LIABILITY` / `RECEIVABLE`) and subtle status dots.
  - Added dual view switcher (Cards Grid vs Structured Table) with real-time text search.
  - Added interactive "Edit Facility & Terms" modal for live editing of Principal, Balance, APR %, Monthly Payment, Due Date, and Status.
- **Workspace Notes & Memos Overhaul:**
  - Responsive layout with collapsible 12-column writing canvas on desktop (`PanelLeftClose` / `PanelLeftOpen`).
  - Dedicated unconstrained mobile view (`All Memos` list and full-screen editor with `← All Notes` navigation).
  - Fixed markdown formatting toolbar (Bold, Italic, H1, H2, Checklists, Bullet Lists, Code, Quotes) with cursor selection preservation.
  - Live interactive Markdown preview mode with clickable checkboxes (`- [ ]` ↔ `- [x]`) and real-time auto-saving.
  - Word count, character count, estimated reading time, copy to clipboard, and Markdown (`.md`) export.
  - Eliminated green scrollbar tracks on category filter pills.
- **Sidebar Version Tag:** Updated sidebar version tag to `v0.22`.

---

## [v0.21.0] - 2026-08-27

### Added / Changed
- **Emerald Aurora Wave Gradients:** Implemented multi-layered blurred SVG liquid wave gradients across Security page cards, Security CTA, Pricing CTA, and Landing page "Built for Every Stage" cards.
- **Wave Undulation Animation:** Added organic fluid CSS keyframe wave animations to all aurora wave components.
- **Variable Amplitude & Wavelengths:** Tailored distinct wave frequencies and surge shapes across the "Built for Every Stage" use-case cards (Personal Finance, Freelancers, Businesses).
- **Sidebar Version Tag:** Updated sidebar version tag to `v0.21`.

---

## [v0.20.0] - 2026-08-19

### Changed
- **Invite Modal Card Styling:** Updated the Invite Collaborator modal with the Auth Modal Card gradient border stroke (`bg-gradient-to-tr from-white/5 via-white/5 to-emerald-400/70`), ambient radial glow, and matching emerald gradient action button.
- **Sidebar Version Tag:** Added a clean `v0.20` tag next to "CAPIENT" in the sidebar.

---

## [v0.19.0] - 2026-08-19

### Fixed
- **Critical Auth Infinite Loop:** Fixed a React #185 (Maximum update depth exceeded) crash during sign-in that occurred when a user's `last_planner_id` pointed to a deleted or inaccessible workspace. The Onboarding Wizard now validates the planner exists in the user's active planners list before redirecting.
- **Empty State Freeze:** Fixed a bug where a user with an onboarding record but exactly zero planners would get permanently stuck on the "Loading your workspace..." screen. They are now gracefully routed to the workspace creation UI.

---

## [v0.18.0] - 2026-08-11

### Changed
- **Auth Mail Icon (Reverted):** Reverted the heavily customized auth icon back to its original design.
- **Auth Mail Icon Stroke:** Applied the premium `linear-gradient` stroke overlay from the main Auth Modal Card directly onto the Mail icon container to perfectly match the requested design aesthetic.

---

## [v0.17.0] - 2026-08-11
*(Skipped - User disliked design changes)*

---

## [v0.16.0] - 2026-08-11

### Fixed
- **DNS Configurations:** Successfully verified cPanel DNS configurations (A Record, CNAME, MX/TXT for Resend), allowing Google Search Console to index the sitemap.
- **Email Delivery Issues (cPanel):** Identified that intermittent email drops were caused by cPanel hourly limits and firewall blocking. Recommended switching to Resend SMTP.
- **Supabase SMTP Configuration:** Detailed the steps to properly configure Resend in Supabase to bypass cPanel limits and ensure inbox delivery.

### Changed
- **HTML Email Template:** Re-styled the Supabase HTML confirmation email to use the `Questrial` font. 
- **Email OTP Token Formatting:** Forced the OTP token to render on a single line (`white-space: nowrap`) and changed its color to pure white with a subtle glow effect.

---

## [v0.15.0] - 2026-08-11

### Added
- Started maintaining versioned ZIP builds for all deployments.
