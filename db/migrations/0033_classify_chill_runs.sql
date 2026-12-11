begin;

-- New default run type rules: no type under 1000 m, long over 7000 m, fast under 300 s/km
-- (DEFAULT_RUN_TYPE_RULES in packages/bff/src/core/constants/weekly-goals.constants.ts).
alter table roxcoach.weekly_goals
    alter column short_run_max_m set default 1000,
    alter column long_run_min_m set default 7000;

-- The default run classification with chill runs and the new default rules. Its twin in TypeScript
-- is packages/bff/src/modules/training/helpers/classify-run.helper.ts: keep both rules identical.
-- Time is the moving time, falling back to the elapsed time.
create or replace function roxcoach.classify_run_default(
    distance_m numeric,
    moving_time_s numeric,
    elapsed_time_s numeric
) returns roxcoach.run_type
language sql
immutable
set search_path = ''
as $$
    select case
        when distance_m is null or distance_m <= 0 or distance_m < 1000 then null
        when coalesce(moving_time_s, elapsed_time_s) is null
            or coalesce(moving_time_s, elapsed_time_s) <= 0 then null
        when distance_m > 7000 then 'long'::roxcoach.run_type
        when coalesce(moving_time_s, elapsed_time_s) / (distance_m / 1000.0) < 300
            then 'fast'::roxcoach.run_type
        else 'chill'::roxcoach.run_type
    end
$$;

-- Every live run typed by the rules is classified again with the athlete's rules, the new defaults
-- for an athlete without a weekly_goals row (as reclassifyRuns does when the rules change). Runs
-- typed by hand keep their type.
update roxcoach.activities a
    set run_type = c.next_type
    from (
        select
            r.id,
            case
                when r.distance_m is null or r.distance_m <= 0
                    or r.distance_m < coalesce(g.short_run_max_m, 1000) then null
                when coalesce(r.moving_time_s, r.elapsed_time_s) is null
                    or coalesce(r.moving_time_s, r.elapsed_time_s) <= 0 then null
                when r.distance_m > coalesce(g.long_run_min_m, 7000) then 'long'::roxcoach.run_type
                when coalesce(r.moving_time_s, r.elapsed_time_s) / (r.distance_m / 1000.0)
                    < coalesce(g.fast_pace_s_per_km, 300) then 'fast'::roxcoach.run_type
                else 'chill'::roxcoach.run_type
            end as next_type
        from roxcoach.activities r
        left join roxcoach.weekly_goals g on g.user_id = r.user_id
        where r.category = 'run' and r.deleted_at is null and r.run_type_manual = false
    ) c
    where a.id = c.id and a.run_type is distinct from c.next_type;

insert into roxcoach.schema_migrations (filename) values ('0033_classify_chill_runs.sql');
commit;
