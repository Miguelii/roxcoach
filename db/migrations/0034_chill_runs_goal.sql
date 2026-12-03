begin;

-- A weekly goal of chill runs, like the long and fast runs goals (null = no goal).
alter table roxcoach.weekly_goals
    add column chill_runs_per_week smallint check (chill_runs_per_week between 1 and 7);

insert into roxcoach.schema_migrations (filename) values ('0034_chill_runs_goal.sql');
commit;
