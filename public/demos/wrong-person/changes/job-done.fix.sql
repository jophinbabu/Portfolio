-- The company may set the arrival time and nothing more.
alter table repair_jobs add column arrives_at time;

grant update (arrives_at) on repair_jobs to authenticated;
