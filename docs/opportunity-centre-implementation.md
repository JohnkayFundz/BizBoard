# BizBoard Opportunity Centre — implementation design

Status: design-only branch. No production code, database schema, RLS policy, environment variable, or deployment has been changed.

## 1. Existing system verified

- Repository: `JohnkayFundz/BizBoard`; default branch: `main`.
- Current production app source is a React 19 + Vite + TypeScript project with a JavaScript application entry at `src/App.jsx`.
- The current app uses Supabase JS directly from the application and currently loads `crm_leads`, lead activity, intelligence reports and proposals.
- The existing CRM data model uses `owner_id uuid not null default auth.uid()` on its CRM tables.
- `crm_leads` has an integer identity key (`bigint)); linked activity, intelligence and proposals reference it.
- Existing CRM tables have RLS enabled. The observed lead policies scope SELECT/INSERT/UPDATE/DELETE to `auth.uid() = owner_id`. Activity, intelligence and proposal policies also scope records to their owner; linked intelligence/proposal inserts verify the linked lead belongs to the same owner.
- The verified lead table contains 39 records under one owner. This design does not update, migrate, copy, or delete any of them.
- Existing package scripts include tests, typecheck, lint and Vite build. The README is stale and still describes an older ERP.

## 2. Product boundary

Add one private **Opportunities** workspace section inside the existing authenticated Client Engine. Do not create a public route or public data endpoint as part of this MVP.

The six categories are:
1. Paying clients — leads that could become paid work.
2. Jobs & contracts — employment, freelance roles and contract opportunities.
3. Collaborators — delivery, referral and technical partners.
4. Sponsors & strategic partners — sponsorship and strategic relationships.
5. Grants & programmes — grants, accelerators and business programmes.
6. Loans & financing — legitimate financing options, with repayment and cost details recorded before any decision.

Keep the existing `crm_leads` pipeline as the sales CRM. An opportunity can optionally link to one lead through `linked_lead_id`; opportunities are not automatically converted into leads and no existing lead is reclassified.

## 3. Proposed data model

The draft SQL in `supabase/drafts/20261226000000_create_crm_opportunities.sql` creates one `public.crm_opportunities` table.

Core fields:
- Identity and ownership: `id`, `owner_id`.
- Classification: `category`, `title`, `organisation`, `status`.
- Value and timing: `estimated_value`, ISO-4217-style three-letter `currency`, `deadline`.
- Work queue: `next_action`, `next_action_at`.
- Relationships and provenance: nullable `linked_lead_id`, `source_url`.
- Category-specific fields: `details jsonb` object, plus general `notes`.
- Audit timestamps: `created_at`, `updated_at`.

Use `details` for category-specific structured attributes without creating six sparse tables:
- Jobs/contracts: role, employment type, location, remote status, application URL, requirements.
- Grants/programmes: eligibility, geography, sector, funding range, required documents, application window.
- Collaborators/partners: contribution, expertise, proposed arrangement, contact channel.
- Loans: principal range, interest/fees, term, repayment frequency, collateral/guarantees, lender verification and affordability notes.

Keep status values broad and consistent across categories. Add category-specific status workflows only if real usage later proves they are needed.

## 4. Access control and future team readiness

MVP access is private and single-owner:
- `owner_id` defaults to `auth.uid()` and is the workspace/tenant boundary.
- RLS is enabled on the new table.
- SELECT, INSERT, UPDATE and DELETE policies require the authenticated user to own the row.
- INSERT and UPDATE additionally verify that a linked CRM lead belongs to the same owner.
- Anonymous access is revoked; authenticated CRUD is granted and remains constrained by RLS.

Future multi-user expansion:
- Keep `owner_id` as the workspace owner/tenant identifier; do not reinterpret it as the individual editor.
- Later add workspace membership and role tables, and a `created_by` audit field if team collaboration is activated.
- Replace the single-user policies with membership/role-aware policies only in a separately reviewed migration.
- Do not expose private opportunity rows on the future public JohnKay Fundz profile.

## 5. UI and app integration

The current application is composed in `src/App.jsx` with feature components under `src/components/`, rather than a confirmed route-based router. Implement the first version as a new authenticated section/view using the existing shell and visual conventions.

Suggested component boundaries:
- `OpportunityCentre.tsx`: section shell, filters, list and category totals.
- `OpportunityForm.tsx`: create/edit form with common fields and category-specific details.
- `OpportunityDetail.tsx`: status, notes, source, deadline and next-action history.
- `opportunities.ts`: typed database model, category/status constants and safe mapping/validation.

MVP interactions:
- Create, edit, search and filter opportunities.
- Filter by category, status and due date.
- Set deadline and next action; highlight overdue and upcoming actions.
- Optionally link to an existing CRM lead.
- Dashboard totals by category and status.
- Export a filtered list to CSV.
- No auto-submission, mass outreach, loan application, or external account changes.

## 6. Migration and rollback review

- The SQL migration and rollback are draft artifacts only; they have not been run.
- The migration creates only the new table, its indexes, grants and RLS policies. It does not alter existing tables, auth configuration, functions, cron jobs or existing RLS.
- Rollback drops only `crm_opportunities` and its dependent objects. It is destructive to opportunity rows created after rollout and should only be used intentionally.
- Before any production migration: verify the SQL in a disposable/dev Supabase branch, inspect generated SQL and RLS behavior as an authenticated owner and a second non-owner, run project security/health checks, then request explicit approval.

## 7. Current branch implementation\n\nThe first authenticated Opportunity Centre UI has now been added on this feature branch. It includes category and status filters, search, create/edit/delete, deadline and next-action fields, optional CRM lead linking, NGN-only value totals (to avoid mixing currencies), CSV export, loading/empty/error states and responsive layout. The app sidebar links to the new section. The component reads and writes only `crm_opportunities`; it does not modify existing leads. Category-specific supporting context can be captured in notes in this first pass; structured `details` fields can be added as a follow-on once the actual category requirements are agreed.\n\n## 8. Test plan

1. Migration applies cleanly in an isolated development database.
2. Authenticated owner can create/read/update/delete their own opportunity.
3. Another authenticated user cannot read or mutate the owner's opportunity.
4. Anonymous role cannot access the table.
5. An opportunity cannot be linked to a lead owned by another user.
6. Null `linked_lead_id` is allowed.
7. Category/status/currency/value/details constraints reject invalid input.
8. Existing lead count and existing activity/intelligence/proposal counts remain unchanged.
9. UI validation, loading, empty, error and success states are tested.
10. Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` before preview deployment.

## 9. Known existing security observations (not changed)

The Supabase security checks currently report leaked-password protection disabled and mutable search_path warnings for two existing functions (`public.sync_crm_lead_sequence_status` and `sandbox.fn_trigger_lead_webhook`). These are pre-existing and outside this feature's migration. Review them separately; do not bundle unrelated auth/function changes into the Opportunity Centre rollout.

## 10. Next implementation gate

The UI and data-access layer are now present on this feature branch. Next, run tests and publish a preview for review. The database migration remains unapplied. Only after preview acceptance should a separately approved database migration and production rollout be considered.
