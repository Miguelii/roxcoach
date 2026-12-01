begin;

-- A third dashboard mode: run, ride and strength volume against the weekly goals.
alter table roxcoach.athlete_profiles
    drop constraint athlete_profiles_dashboard_mode_check;
alter table roxcoach.athlete_profiles
    add constraint athlete_profiles_dashboard_mode_check
        check (dashboard_mode in ('run', 'strength', 'ironman'));

comment on column roxcoach.athlete_profiles.dashboard_mode is
    'Dashboard mode: run, strength or ironman.';

alter table roxcoach.weekly_goals
    add column weekly_ride_distance_m int
        check (weekly_ride_distance_m between 1000 and 1000000);

comment on column roxcoach.weekly_goals.weekly_ride_distance_m is
    'Weekly bike distance goal in meters; null = no goal.';

insert into roxcoach.schema_migrations (filename) values ('0030_ironman_dashboard.sql');
commit;
