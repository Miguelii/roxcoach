begin;

-- A run between the short and the long thresholds that is not fast is a chill run (it used to be
-- long). The new value is not used in this transaction: Postgres refuses a freshly added enum value
-- until it commits, so 0033 classifies the existing runs.
alter type roxcoach.run_type add value if not exists 'chill';

insert into roxcoach.schema_migrations (filename) values ('0032_chill_run_type.sql');
commit;
