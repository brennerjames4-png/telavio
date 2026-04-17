# TelAvio — Full Platform Roadmap & Monetization Plan

## Context

TelAvio is currently a single-purpose tool for Israeli real estate agents: they sign up (with government license verification), add listings, and get a shareable interactive map page. The product works but has no monetization, no tenant engagement, and no differentiation beyond "pretty map page."

This plan transforms TelAvio into a three-sided platform (agents, tenants, landlords) where agents use it for free, tenants discover trust and convenience, and revenue comes from service providers (mortgage brokers, movers, lawyers, insurance) paying for access to high-intent apartment hunters.

**Constraints:** Solo developer using Claude Code. Bootstrapped. Under $20/month infra. 3-6 months to first paying customer.

---

## Architecture Decision: Multi-User Auth

**Approach:** Hybrid polymorphic. Add a central `users` table for auth (email, passwordHash, type). Keep the existing `agents` table and link it via `userId`. Add `tenants` and `landlords` tables with their own fields, each linked to `users`.

**Why:** Avoids rewriting the entire agents system. NextAuth credentials provider looks up `users` table first, then loads type-specific data. Session includes `user.type` for role-based routing.

**Key files to modify:**
- `src/db/schema.ts` — add users, tenants, landlords, and new feature tables
- `src/auth.ts` — extend credentials provider to check users table, add type to JWT/session
- `src/middleware.ts` — expand route protection for /tenant/*, /landlord/*, /partner/*
- `src/types/next-auth.d.ts` — extend Session and JWT types with `type` field

---

## Phase 1: Agent Traction + Tenant Traffic (Month 1-2)

**Goal:** Get 20 agents using the platform, instrument analytics, make the public pages more shareable and useful for tenants. No auth changes yet.

### Week 1-2: Analytics Infrastructure

**Schema additions:**
```
pageViews: id, agentId, listingId, pageType, source, deviceType, timestamp
interactions: id, agentId, listingId, type (whatsapp_click|phone_click|share|favorite), timestamp
```

**Build:**
- `POST /api/analytics/track` — public endpoint, logs page views and interactions
- Client-side tracking calls on `/[slug]` page (view) and on WhatsApp/phone button clicks (interaction)
- Agent dashboard widget on `/dashboard` showing: views this week, listing clicks, contact taps
- UTM parameter support so agents can track their own promotion links

**Files:** new `src/app/api/analytics/track/route.ts`, edit `src/app/[slug]/page.tsx` (add tracking calls), edit `src/app/dashboard/page.tsx` (add stats widget)

### Week 3: Single-Listing Share Links

**Build:**
- New route: `src/app/[slug]/[listingId]/page.tsx` — standalone listing detail page
- Open Graph meta tags with listing photo, price, address (critical for WhatsApp preview)
- "Share via WhatsApp" button generating pre-formatted message with link
- Verified agent badge displayed prominently (license number + "Verified by Ministry of Justice")
- "View all listings from this agent" link back to full map page

**Files:** new `src/app/[slug]/[listingId]/page.tsx`, new `src/app/[slug]/[listingId]/opengraph-image.tsx` (or metadata export)

### Week 4: Tenant UX Improvements (No Login Required)

**Build:**
- Heart/favorite button on listing cards (localStorage for now, migrated to DB in Phase 2)
- "Saved" view toggle in sidebar showing only favorited listings
- Verified badge component reusable across pages
- Agent dashboard: add "Copy share link" button per listing for easy WhatsApp sharing

**Files:** new `src/components/map/FavoriteButton.tsx`, edit `src/components/map/ListingDetailPanel.tsx`

### Manual Work (Non-Code)
- DM 20 agents in Israeli real estate Facebook groups, offer free setup
- Manually onboard first 10 agents (enter their listings if needed)
- Ask each agent to share their map link once, collect traffic data
- Approach 3 mortgage brokers, show them traffic numbers

### Success Metrics
- 20 agents with live listings
- 500+ unique monthly visitors across all agent pages
- 5%+ WhatsApp button click-through rate
- Traffic data sufficient to pitch service providers

---

## Phase 2: Tenant Accounts + First Revenue (Month 2-3)

**Goal:** Add tenant user type, build engagement features, close first paying service partner.

### Week 1-2: Multi-User Auth + Tenant Signup

**Schema additions:**
```
users: id, email, passwordHash, type (agent|tenant|landlord), emailVerified, createdAt
tenants: id, userId, name, phone, createdAt
savedListings: id, tenantId, listingId, createdAt (unique on tenantId+listingId)
```

**Migration strategy:** Create `users` table. For each existing agent, create a corresponding `users` row with type="agent". Add `userId` column to `agents` table linking back. New signups go through `users` first.

**Build:**
- `POST /api/auth/signup-tenant` — lightweight signup (email + password, no license)
- Tenant login via same NextAuth credentials provider (checks user type)
- `/tenant/saved` page — persistent saved listings dashboard
- Migrate localStorage favorites to DB on tenant login
- Update middleware: `/dashboard/*` requires type=agent, `/tenant/*` requires type=tenant

**Files:** edit `src/db/schema.ts`, edit `src/auth.ts`, edit `src/middleware.ts`, edit `src/types/next-auth.d.ts`, new `src/app/api/auth/signup-tenant/route.ts`, new `src/app/(auth)/signup-tenant/page.tsx`, new `src/app/tenant/saved/page.tsx`, new `src/app/tenant/layout.tsx`

### Week 3: Reviews + Open Houses

**Schema additions:**
```
agentReviews: id, agentId, tenantId, rating (1-5), comment, createdAt
openHouseEvents: id, listingId, scheduledAt, endTime, createdAt
openHouseRsvps: id, eventId, tenantId, status, createdAt
```

**Build:**
- Review form component: tenant can rate agent after viewing their page 3+ times (tracked via interactions table)
- Review display on agent map page: average rating + count badge near agent name
- Agent dashboard: "Add open house" button on listing edit page
- Open house badge on listing cards (date/time shown)
- Tenant RSVP button + agent sees RSVP list

**Files:** new `src/components/ReviewForm.tsx`, edit `src/app/[slug]/page.tsx` (show reviews), new `src/app/api/reviews/route.ts`, edit `src/components/dashboard/ListingForm.tsx` (open house fields), new `src/app/api/open-house/route.ts`

### Week 4: Service Partner Lead Integration (First Revenue)

**Schema additions:**
```
servicePartners: id, companyName, category (mortgage|moving|insurance|lawyer), contactEmail, phone, monthlyFee, active, createdAt
serviceLeads: id, partnerId, listingId, tenantEmail, tenantPhone, category, status (new|contacted|converted), createdAt
```

**Build:**
- "Get mortgage pre-approval" card on listing detail pages (displayed when a partner exists for that category)
- Lead capture form: tenant enters email + phone → routed to partner
- Simple partner dashboard at `/partner/leads` showing leads received
- Admin route (your account) to add/manage service partners manually
- Email notification to partner when new lead arrives

**Files:** new `src/app/api/service-leads/route.ts`, new `src/app/partner/leads/page.tsx`, new `src/components/map/ServicePartnerCard.tsx`, edit `src/components/map/ListingDetailPanel.tsx` (add partner card)

### Monetization Milestone
- Close first mortgage broker: 500-1,000 ILS/month flat fee for lead placement across all listing pages
- Target: 3 partners by end of month 3 = 1,500-3,000 ILS/month

### Success Metrics
- 100+ tenant signups
- 50+ saved listings across tenants
- 20+ agent reviews posted
- 10+ open house RSVPs
- First paying service partner onboarded
- 50+ leads routed to partners per month

---

## Phase 3: Landlords + Transaction Tools + Expand Revenue (Month 3-5)

**Goal:** Add landlord user type, build deal-closing tools, scale service partner revenue.

### Week 1-2: Landlord Accounts

**Schema additions:**
```
landlords: id, userId, name, phone, createdAt
propertyOwnership: id, listingId, landlordId, verifiedAt, createdAt (unique on listingId+landlordId)
```

**Build:**
- Landlord signup flow (email + password, type=landlord)
- Agent can "invite landlord" on a listing → sends email with claim link
- Landlord dashboard at `/landlord/properties`: see their listings, view counts, inquiries
- Landlord can update availability status without going through agent

**Files:** new `src/app/api/auth/signup-landlord/route.ts`, new `src/app/(auth)/signup-landlord/page.tsx`, new `src/app/landlord/layout.tsx`, new `src/app/landlord/properties/page.tsx`, new `src/app/api/landlords/claim/route.ts`

### Week 3: Rental Agreement Generator

**Build:**
- Agreement wizard at `/agreements/new`: pre-fills from listing data (address, price, rooms, agent info)
- Tenant and landlord fill in remaining fields (names, TZ, move-in date, deposit, duration, special terms)
- Standard Israeli rental contract template (bilingual Hebrew/English)
- Export as PDF using a PDF generation library
- All three parties can view the agreement from their respective dashboards

**Files:** new `src/app/agreements/new/page.tsx`, new `src/app/api/agreements/route.ts`, new `src/lib/agreement-template.ts`, schema addition: `rentalAgreements: id, listingId, tenantId, landlordId, data (jsonb), createdAt`

### Week 4-5: Neighborhood Intelligence

**Schema additions:**
```
neighborhoods: id, name, avgRent1Bed, avgRent2Bed, avgRent3Bed, transitScore, arnonaPerSqm, lastUpdated
```

**Build:**
- Seed neighborhood data for Tel Aviv neighborhoods (manual research + public data)
- "Neighborhood Info" card on listing detail pages: average rent comparison, arnona estimate (calculated from listing sqm), transit score
- Build from TelAvio's own listing data over time: "Average asking rent in Florentin: X ILS"
- Price context badge on listings: "Below average" / "Average" / "Above average" for that neighborhood

**Files:** new `src/lib/neighborhood-data.ts`, new `src/components/map/NeighborhoodCard.tsx`, edit `src/components/map/ListingDetailPanel.tsx`, new `src/app/api/neighborhoods/route.ts`

### Week 6: Expand Service Partner Categories

**Build:**
- Moving companies: "Planning a move?" card on listings marked as rented
- Home insurance: "Get renter's insurance" card (legally required in Israel)
- Real estate lawyers: "Need legal help?" card on sale listings
- Each category has its own lead form and partner pool
- Partner management dashboard improvements: lead status tracking, conversion rates

### Monetization Milestone
- 5+ service partners across 3+ categories
- Target: 3,000-5,000 ILS/month from partner fees + leads
- Rental agreement generator generates goodwill (free) — positions for future premium

### Success Metrics
- 30+ landlords with claimed properties
- 50+ rental agreements generated
- Neighborhood data live for 15+ Tel Aviv neighborhoods
- 200+ service leads per month
- 3,000+ ILS monthly revenue

---

## Phase 4: Premium Features + Scale (Month 5-6+)

**Goal:** Add paid agent features, expand geography, build sustainable revenue.

### Agent Analytics Dashboard (Premium — 79 ILS/month)
- Comprehensive metrics: daily/weekly views, listing-level performance, lead sources
- Conversion funnel: views → listing clicks → contact → inquiry
- Neighborhood benchmarks: "Your listings get 30% more views than average in Florentin"
- Weekly email digest with performance summary

### Custom Agent Branding (Premium — 49 ILS/month)
- Custom subdomain: `agentname.telavio.com`
- Remove TelAvio branding from map page
- Custom accent color + logo placement
- Shareable business card link

### Verified Agent Directory
- Public `/agents` page: browse all verified agents by neighborhood, rating, specialty
- SEO-optimized agent profile pages
- Organic traffic driver — tenants discover TelAvio through Google, not just agent links

### WhatsApp Business Catalog Sync
- Agent toggles "Sync to WhatsApp" in dashboard
- Listings auto-publish to their WhatsApp Business catalog
- Updates sync when listings change
- Requires WhatsApp Business API access (may need Meta business verification)

### Geographic Expansion
- Launch in Jerusalem or Haifa (based on where agents express interest)
- Same playbook: recruit 20 agents, build traffic, onboard local service partners
- Neighborhood data for new city
- City selector on landing page and agent directory

### Billing Integration
- Stripe integration for agent subscriptions (ILS pricing)
- Monthly/annual billing with 2-months-free annual discount
- Simple billing page in agent dashboard

### Revenue Target (Month 6)
- Service partners: 5,000-8,000 ILS/month (10+ partners across categories and cities)
- Agent subscriptions: 1,000-2,000 ILS/month (15-20 paying agents)
- **Total: 6,000-10,000 ILS/month (~$1,600-2,700 USD)**

---

## What NOT to Build

- **Don't build a tenant-facing marketplace/search.** TelAvio is not Yad2. Tenants arrive via agent links, not by searching. The agent directory is for discovery, not for replacing Yad2's search.
- **Don't automate utility bill transfers.** The APIs don't exist, the maintenance is brutal, and Mazekal already does it. Link to them instead as a service partner.
- **Don't build a mobile app.** The web app is already mobile-responsive. A native app adds huge maintenance burden for minimal gain.
- **Don't spend money on ads.** The viral loop (agent shares link → tenant sees TelAvio → some become agents) is the growth engine. Keep CAC at zero.
- **Don't build Stripe billing before you have 5+ partners paying manually.** Invoice them by hand first. Build billing infrastructure only when manual invoicing becomes a bottleneck.

---

## Verification & Testing Strategy

**Per phase:**
1. Deploy to staging environment, test all new flows end-to-end
2. Recruit 3-5 beta agents for each phase to test real workflows
3. Monitor analytics for each new feature (are people actually using it?)
4. Track service partner lead quality (are partners getting real inquiries?)

**Key integration tests:**
- Agent signup → listing create → public map page loads → analytics tracked
- Tenant signup → save listing → leave review → RSVP to open house
- Landlord signup → claim property → view analytics
- Service lead creation → partner notification → lead status update
- Rental agreement generation → PDF export
