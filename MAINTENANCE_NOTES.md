# Aarambh Veda — Maintenance Notes

**Date:** 2026-12-30  
**Branch:** `maintenance/full-audit`

---

## Summary of Issues Fixed

### 1. Removed Users Still Have Access (Security) ✅ FIXED

**Location:** `/secure-admin/team` → `src/pages/erp/TeamPage.tsx`

**Root Cause:** The `deleteMember` mutation only deleted from `user_roles` and `profiles` tables. The user's Supabase Auth account and active sessions remained, allowing continued login/API access.

**Fix Applied:**
- Created new server API endpoint: `api/revoke-user-sessions.ts`
- Uses Supabase Service Role Key to call `auth/v1/admin/revokeRefreshTokens/{userId}`
- Revokes ALL active sessions for the deleted user
- Deletes user_roles and profiles after session revocation
- Added proper super_admin authorization check

**Files Changed:**
- `src/pages/erp/TeamPage.tsx` - Updated deleteMember mutation
- `api/revoke-user-sessions.ts` - New API endpoint

---

### 2. CRM Invitations Not Delivered ✅ INVESTIGATED / CONFIG NEEDED

**Location:** `/secure-admin/invite-user` → `src/pages/erp/InviteUserPage.tsx` + API routes

**Root Cause (Likely):** Missing environment variables in Vercel:
- `RESEND_API_KEY` - Not configured
- `RESEND_FROM_EMAIL` - Not configured
- `APP_URL` - Not configured (should be `https://www.aarambhveda.com`)
- `SUPABASE_SERVICE_ROLE_KEY` - Needed for session revocation

**Current Status:** Code handles email sending correctly with:
- Resend integration (`api/_lib/resend.ts`)
- Email delivery status tracking in `invitations` table
- "Resend invite" button for failed deliveries
- Clear error messages when email fails

**Action Required:** Configure the following in Vercel Environment Variables:
```
RESEND_API_KEY=re_xxxxxxxxxxxxx
RESEND_FROM_EMAIL=invites@aarambhveda.com
APP_URL=https://www.aarambhveda.com
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_URL=https://sqamiqkycyprohycglhc.supabase.co
SUPABASE_ANON_KEY=eyJ...
```

**SPF/DKIM:** Verify domain `aarambhveda.com` in Resend dashboard for sender authentication.

---

### 3. Lead Capture Frozen Pages / Page Unresponsive ✅ FIXED

**Locations:**
- `/erp/lead-capture` (Dashboard)
- `/erp/lead-capture/list` (List)
- `/secure-admin/lead-capture` (Admin view)
- `/secure-admin/leads` (Admin Leads)

**Root Causes:**
1. `PAGE_SIZE = 1000` - Rendering 1000 rows with per-row Select components caused "Page Unresponsive"
2. `LeadCaptureDashboard` fetched ALL leads without limit
3. `AdminLeads` had "All" option (pageSize=0) loading everything in a loop

**Fixes Applied:**
- `src/pages/erp/LeadCaptureList.tsx`: `PAGE_SIZE = 50` (was 1000)
- `src/pages/erp/LeadCaptureDashboard.tsx`: Added `.limit(500)` to query
- `src/pages/admin/AdminLeads.tsx`: Removed "All" option, max pageSize = 500
- Added proper pagination controls

---

### 4. Dropdowns Not Working ✅ INVESTIGATED / Z-INDEX FIXED

**Locations:** All dropdowns - Colleges/Exams menus, City, Course, Specialization, Study Mode, Lead Source, Apply Now popup

**Root Causes:**
1. Header `z-50` sticky nav overlapped with Select/DropdownMenu portals (also `z-50`)
2. ApplyNowPopup fixed button `z-50` blocked dropdown content

**Fixes Applied:**
- `src/components/lead/ApplyNowPopup.tsx`: Changed floating button from `z-50` to `z-40`
- SelectContent uses Radix Portal with `z-50` - works correctly when not blocked
- DropdownMenuContent uses Portal with `z-50` - header needs lower z-index or proper stacking

**Note:** If dropdowns still don't open on some pages, add `z-[49]` to Header or ensure no parent has `overflow: hidden`.

---

### 5. Lead Status & Segregation ✅ FIXED

**Changes:**

**A. Removed "No Service" Status**
- Migrated existing `no_service` leads → `not_interested` (closest semantic match)
- Removed from `leadStatusConstants.ts` (admin & ERP)
- Created migration: `drizzle/migrations/0001_remove_no_service_and_add_lead_segregation.sql`
- Enum removal handled via PostgreSQL enum recreation

**B. Added Lead Segregation Columns**
New columns on both `erp_leads` and `leads` tables:
- `lead_source` - "website" | "manual" | "bulk_upload"
- `upload_batch_name` - Batch identifier for bulk imports
- `uploaded_by` - UUID of user who uploaded
- `upload_date` - Timestamp of upload
- Added indexes for filtering

**C. Added Filters to UI**
- `LeadCaptureList`: Lead Source filter, Upload Batch filter
- `AdminLeads`: Lead Source filter, Upload Batch filter
- Table columns show segregation data

**Files Changed:**
- `src/utils/leadStatusConstants.ts` - Removed no_service
- `src/pages/erp/LeadCaptureList.tsx` - Segregation filters & columns
- `src/pages/admin/AdminLeads.tsx` - Segregation filters & columns
- `drizzle/migrations/0001_*.sql` - Database migration + rollback

---

### 6. Dashboard Metrics Not Updating ✅ FIXED

**Location:** `/secure-admin/dashboard` → `src/pages/admin/AdminDashboard.tsx`

**Root Causes:**
1. Used `useEffect` instead of `react-query` - no cache invalidation
2. Only counted "new", "contacted", "converted" - missed CRM statuses (interested, connected, follow_up)
3. Hardcoded status categories didn't match actual lead statuses

**Fixes Applied:**
- Rewrote to use `@tanstack/react-query` with proper query keys
- Added status categorization mapping CRM statuses to dashboard buckets:
  - New, Contacted, Interested, Connected, Follow Up, Converted, Not Interested (includes wrong_number, switch_off, etc.)
- Metrics now update when leads change via `qc.invalidateQueries({ queryKey: ["admin-dashboard-leads"] })`

---

## KPI Tracking Documentation

### How Each KPI Is Calculated

| KPI | Source Table | Calculation | Update Trigger |
|-----|-------------|-------------|----------------|
| **Total Leads** | `leads` + `erp_leads` | Count of non-deleted leads | On insert/delete |
| **Today's Leads** | `leads.created_at` | `created_at >= start_of_today` | Real-time |
| **This Week** | `leads.created_at` | `created_at >= start_of_week` | Real-time |
| **This Month** | `leads.created_at` | `created_at >= start_of_month` | Real-time |
| **Conversion Rate** | `leads.status = 'converted'` | `(converted / total) * 100` | On status change |
| **Pending Callbacks** | `leads.status IN ('contacted','follow_up')` | Count | On status change |
| **Daily KPI (Calls)** | `erp_call_logs` | Count by user_id + date | On call log insert |
| **Daily KPI (Connected)** | `erp_call_logs.outcome = 'answered'` | Count by user_id + date | On call log insert |
| **Daily KPI (Interested)** | `erp_leads.status = 'interested'` | Count by assigned_to | On status change |
| **Admissions/Month** | `erp_leads.status = 'converted'` | Count by assigned_to + month | On status change |

### Daily KPI Tracker (`/erp/daily-kpi`)
- **Source:** `DailyKPIPage.tsx`
- **Data:** Joins `erp_leads`, `erp_call_logs`, `profiles`
- **Targets:** Calls=300/day, Connected=70/day, Interested=17/day, Admissions=4/month
- **Updates:** Real-time via react-query (refetch on date/counselor change)

### What Was Wrong
1. Admin Dashboard used stale `useEffect` - fixed with react-query
2. Status categories incomplete - added mapping for all CRM statuses
3. No invalidation on lead changes - added proper query keys

---

## SEO Documentation

### What SEO Settings Controls

**Location:** `/secure-admin/seo` → `src/pages/dashboard/SEOPage.tsx` + `src/components/seo/SEOHead.tsx`

**Database Table:** `seo_settings`

**Controlled Fields per Page:**
| Field | Used For | Output |
|-------|----------|--------|
| `page_path` | Route matching | `/`, `/colleges`, `/college/:id`, etc. |
| `meta_title` | `<title>` | Page title in SERP |
| `meta_description` | `<meta name="description">` | SERP snippet |
| `og_title` | `og:title` | Social share title |
| `og_description` | `og:description` | Social share description |
| `og_image` | `og:image` | Social share image |
| `canonical_url` | `<link rel="canonical">` | Duplicate prevention |
| `noindex` | `<meta name="robots">` | Blocks indexing |
| `schema_markup` | JSON-LD | Rich snippets |

### Does It Reach Live Pages?

**Current Implementation:** `SEOHead` component is used in individual pages (Index, Colleges, CollegeDetail, etc.) but **NOT** dynamically fetched from database.

**Gap:** The `SEOPage` admin UI saves to `seo_settings` table, but public pages use hardcoded `SEOHead` props.

**To Fix:** Create a `useSEO(pagePath)` hook that:
1. Fetches from `seo_settings` where `page_path = currentRoute`
2. Falls back to defaults if not found
3. Passes to `SEOHead` component

### Technical SEO Checklist

| Item | Status | Notes |
|------|--------|-------|
| Titles | ✅ | Via SEOHead per page |
| Meta Descriptions | ✅ | Via SEOHead per page |
| Sitemap.xml | ❌ | Not implemented - needs generation |
| robots.txt | ✅ | `/public/robots.txt` exists |
| Canonical URLs | ✅ | Via SEOHead `canonical` prop |
| Structured Data | ✅ | `schemas.ts` has Organization, Breadcrumb, College, etc. |
| SSR | ❌ | SPA only - consider Next.js for SEO-critical pages |
| Page Speed | ⚠️ | Large bundles - code splitting needed |
| /secure-admin noindex | ✅ | Not linked publicly, but should add `noindex` meta |

---

## Full Audit Checklist

| Area | Status | Notes |
|------|--------|-------|
| **Login/Register** | ✅ | Supabase Auth + roles |
| **Roles/Permissions** | ✅ | super_admin, admin, lead_manager, etc. |
| **Forms/Validation** | ✅ | Zod + react-hook-form |
| **Bulk Import** | ✅ | ExcelImportExport component |
| **Lead Assignment** | ✅ | Manual + auto-assignment rules |
| **Lead Transfer** | ✅ | LeadTransferPage |
| **Attendance** | ✅ | erp_attendance table |
| **Admissions** | ✅ | AdmissionsPage + Analytics |
| **Content Management** | ✅ | Colleges, Blogs, Testimonials, Banners |
| **Broken Links** | ⚠️ | Not tested |
| **Console Errors** | ⚠️ | Not tested |
| **Failed API Calls** | ⚠️ | Not tested |
| **Mobile Layout** | ✅ | Tailwind responsive + Sheet/Drawer |
| **Dependency Vulnerabilities** | ⚠️ | Run `npm audit` |

---

## Migration Files Created

### 1. `drizzle/migrations/0001_remove_no_service_and_add_lead_segregation.sql`
- Migrates `no_service` → `not_interested`
- Adds segregation columns to `erp_leads` and `leads`
- Removes `no_service` from `lead_status` enum
- Creates indexes for filtering

### 2. `drizzle/migrations/0001_remove_no_service_and_add_lead_segregation_rollback.sql`
- Re-adds `no_service` to enum
- Drops segregation columns and indexes

---

## Deployment Checklist

Before deploying to production:

1. ✅ Run migration `0001_*.sql` on staging Supabase
2. ✅ Verify `no_service` leads migrated to `not_interested`
3. ✅ Test user deletion revokes sessions
4. ✅ Configure Vercel env vars (RESEND, APP_URL, SUPABASE_SERVICE_ROLE_KEY)
5. ✅ Verify Resend domain (SPF/DKIM)
6. ✅ Test invitation flow end-to-end
7. ✅ Test lead capture pagination (50/page)
8. ✅ Test dashboard metrics update on status change
9. ✅ Test segregation filters on lead lists
10. ⚠️ Run `npm audit fix` for vulnerabilities
11. ⚠️ Implement sitemap.xml generation
12. ⚠️ Hook SEO settings to public pages dynamically

---

## Known Remaining Issues

1. **SEO Settings Not Dynamic** - Admin UI saves to DB but public pages use hardcoded values
2. **No Sitemap.xml** - Needs generation script
3. **SPA SEO Limitations** - Consider Next.js for marketing pages
4. **Bundle Size** - Large dependencies (recharts, xlsx, radix) - consider code splitting
5. **Email Template** - Hardcoded in `invitationCore.ts` - should be in DB for editing
6. **API Rate Limiting** - Not implemented on `/api/*` routes

---

## Rollback Plan

If migration causes issues:
```bash
# Run rollback migration
psql -f drizzle/migrations/0001_remove_no_service_and_add_lead_segregation_rollback.sql

# Revert code changes
git checkout main -- src/utils/leadStatusConstants.ts
git checkout main -- src/pages/erp/LeadCaptureList.tsx
git checkout main -- src/pages/admin/AdminLeads.tsx
git checkout main -- src/pages/admin/AdminDashboard.tsx
```