begin;

alter table roxcoach.athlete_profiles
    drop constraint athlete_profiles_dashboard_mode_check;

update roxcoach.athlete_profiles
    set dashboard_mode = 'triathlon'
    where dashboard_mode in ('run', 'ironman');

alter table roxcoach.athlete_profiles
    alter column dashboard_mode set default 'triathlon';

alter table roxcoach.athlete_profiles
    add constraint athlete_profiles_dashboard_mode_check
        check (dashboard_mode in ('triathlon', 'strength'));

comment on column roxcoach.athlete_profiles.dashboard_mode is
    'Dashboard mode: triathlon or strength.';

alter table roxcoach.activities
    add column best_efforts jsonb;

comment on column roxcoach.activities.best_efforts is
    'Fastest 5K, 10K, half marathon and marathon segments of the run track, versioned ({"v":1,"efforts":{...}}); null = not computed.';

insert into roxcoach.schema_migrations (filename) values ('0035_triathlon_dashboard.sql');
commit;
