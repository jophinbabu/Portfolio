-- Fixes "permission denied" when the company adds a time.
alter table repair_jobs add column arrives_at time;

grant update on repair_jobs to authenticated;
