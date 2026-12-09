-- A database user for the CMS with only the rights it needs, in place of the `postgres` owner (security plan, Phase 0 step 7).
-- Run it yourself in the Supabase SQL editor. Choose the password yourself: replace CHOOSE_A_LONG_RANDOM_PASSWORD (32+ characters)
-- and never commit it. Then, in Vercel's settings, set PGUSER to cms_app.<your-project-ref> (pooler) or cms_app (direct)
-- and PGPASSWORD to that password, redeploy, and check /api/v1/health while signed in as a Super Admin.
--
-- The app can then read and write its own tables, but cannot create roles, change settings, or drop tables.
-- Keep using the postgres user for `npm run db:update` (table changes) and the clean-up scripts.
-- The CMS tables have Row Level Security on, so cms_app is given BYPASSRLS (it is the app, and checks access itself).

CREATE ROLE cms_app WITH LOGIN PASSWORD 'CHOOSE_A_LONG_RANDOM_PASSWORD' BYPASSRLS NOCREATEDB NOCREATEROLE;
GRANT USAGE ON SCHEMA public TO cms_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO cms_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO cms_app;
-- tables added later by db:update (run as postgres) are open to cms_app too
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO cms_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO cms_app;

-- To undo: REASSIGN OWNED BY cms_app TO postgres; DROP OWNED BY cms_app; DROP ROLE cms_app;
