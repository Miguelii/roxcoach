begin;

-- Outdoor rides (Zepp type 9, cycling FIT/TCX/GPX files) become their own category. The new value is
-- not used in this transaction: Postgres refuses a freshly added enum value until it commits.
alter type roxcoach.activity_category add value if not exists 'ride';

insert into roxcoach.schema_migrations (filename) values ('0029_ride_category.sql');
commit;
