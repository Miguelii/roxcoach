begin;

-- Triathlon, duathlon and Ironman races. Like `other`, they carry a goal time but no distance and no
-- division. The new values are not used in this transaction: Postgres refuses a freshly added enum
-- value until it commits.
alter type roxcoach.race_type add value if not exists 'triathlon';
alter type roxcoach.race_type add value if not exists 'duathlon';
alter type roxcoach.race_type add value if not exists 'ironman';

insert into roxcoach.schema_migrations (filename) values ('0031_multisport_race_types.sql');
commit;
