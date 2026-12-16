begin;

alter table roxcoach.athlete_profiles
    alter column resting_hr set default 60;

insert into roxcoach.schema_migrations (filename) values ('0037_default_resting_hr.sql');
commit;
