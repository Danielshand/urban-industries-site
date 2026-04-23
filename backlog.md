# UrbanIndustries - Product Backlog

> **Product Owner:** PO Agent
> **Created:** 2026-04-17
> **Last Updated:** 2026-04-17
> **Sprint:** 0 (Pre-Planning)

---

## Epics

### Epic 1: ICP Landing Pages + Form Engine

**Description:** 7 Google Ads landing pages targeting 4 ICPs, unified form handler via Resend, GTM analytics
**Priority:** Must-Have

#### User Stories

**US-001: Landing pages integrated**
> As a marketing lead, I want ICP-specific landing pages in the site, so that Google Ads traffic converts.

**Status:** Done (commits 03c8c15, d7a06f8, 7a93fec)

---

**US-002: Form handler deployed**
> As a sales rep, I want form submissions routed to the right inbox by product, so that leads get fast responses.

**Status:** Done (commit 81f9a9f) — requires Resend env vars in CF Pages dashboard to activate

---

**US-003: GTM + GA4 + Clarity installed**
> As a marketing lead, I want analytics on all pages, so that I can measure LP performance and diagnose weak pages.

**Status:** In Progress
- [x] GTM container snippet installed across all 18 HTML files (placeholder GTM-XXXXXXX)
- [ ] Replace GTM-XXXXXXX with real container ID
- [ ] Create GA4 tag inside GTM (Measurement ID from GA4 property)
- [ ] Create Microsoft Clarity tag inside GTM (Custom HTML tag, Clarity project ID placeholder: CLARITY-XXXXXXX — create project at clarity.microsoft.com first)
- [ ] Create Google Ads conversion tag inside GTM (trigger: form_submit event)

---

**US-004: Homepage rewrite for ICP routing**
> As a visitor, I want the homepage to clearly direct me to the right product for my role, so that I find what I need fast.

**Status:** Todo

---

**US-005: Unify accent color (pink to amber)**
> As a brand owner, I want consistent amber (#EA580C) accent across all pages, replacing legacy pink (#F81F43).

**Status:** Todo

---

### Epic 2: Resend DNS + Form Go-Live

**Description:** Verify Resend domain, set env vars, test form end-to-end on preview deploy
**Priority:** Must-Have

**US-006: Resend domain verification + env vars**
> As a site admin, I want Resend DNS verified and env vars set, so that the contact form actually sends email.

**Status:** Todo — requires Cloudflare dashboard access
- [ ] Sign up at resend.com with info@urbanindustries.com
- [ ] Add urbanindustries.com domain, get SPF/DKIM records
- [ ] Add DNS records in Cloudflare
- [ ] Set RESEND_API_KEY + FROM_EMAIL in CF Pages env vars
- [ ] Test form on preview deploy

---

### Epic 3: Deferred / Phase 2

**US-007: Google Ads conversion ID**
> Replace AW-XXXXXXXXX/AAAAA_BBBBBBB placeholder across all 8 form pages once Ads account access is granted.

**Status:** Blocked — waiting on Ads account access

---

**US-008: Blog route**
> Add /blog/* route once WriteYourBrand tester access is available.

**Status:** Blocked — waiting on WriteYourBrand

---

**US-009: Real photography**
> Replace [Photo placeholder] cards across all 7 LPs with commissioned installation shots.

**Status:** Blocked — waiting on photo shoot

---

## Sprint Plan

### Sprint 1 (current)
| ID | Story | Points | Status |
|----|-------|--------|--------|
| US-001 | LP integration | 3 | Done |
| US-002 | Form handler | 2 | Done |
| US-003 | GTM + GA4 + Clarity | 2 | In Progress |
| US-004 | Homepage rewrite | 3 | Todo |
| US-005 | Accent color unify | 1 | Todo |
| US-006 | Resend go-live | 2 | Todo |

### Sprint 2
| ID | Story | Points | Status |
|----|-------|--------|--------|
| US-007 | Ads conversion ID | 1 | Blocked |
| US-008 | Blog route | 3 | Blocked |
| US-009 | Photography | 2 | Blocked |

---

## Metadata

```yaml
project: "UrbanIndustries"
type: "web app"
scope: "mvp"
audience: "b2b|consumer"
primary_task: "browsing|creating"
tech_preference: "Cloudflare Pages, static HTML/CSS/JS, Resend, GTM"
constraints: "no build step, no framework, static HTML"
data_sensitivity: "public"
```
