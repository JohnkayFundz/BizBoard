-- DRAFT ONLY — destructive rollback for the draft Opportunity Centre migration.
-- Run only if the Opportunity Centre table is no longer needed.
-- This drops every opportunity row stored in this table.

begin;
drop table if exists public.crm_opportunities cascade;
commit;
