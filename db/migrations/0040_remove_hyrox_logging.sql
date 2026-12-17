begin;

-- Hyrox stays only as a race type. Stored Hyrox sessions become cross training.
alter type roxcoach.activity_category rename to activity_category_with_hyrox;
create type roxcoach.activity_category as enum ('run', 'strength', 'cross', 'other', 'ride');
alter table roxcoach.activities drop constraint activities_run_type_category_check;
alter table roxcoach.activities
    alter column category type roxcoach.activity_category
    using (
        case category::text
            when 'hyrox' then 'cross'
            else category::text
        end
    )::roxcoach.activity_category;
alter table roxcoach.activities
    add constraint activities_run_type_category_check
        check (category = 'run' or (run_type is null and run_type_manual = false));
drop type roxcoach.activity_category_with_hyrox;

drop table roxcoach.station_results;
alter table roxcoach.activity_laps drop column station;
drop type roxcoach.hyrox_station;

alter table roxcoach.athlete_profiles drop column hyrox_division;
alter table roxcoach.races
    drop column hyrox_division,
    add constraint races_hyrox_no_distance_check
        check (race_type <> 'hyrox' or distance_m is null);

insert into roxcoach.schema_migrations (filename) values ('0040_remove_hyrox_logging.sql');
commit;
