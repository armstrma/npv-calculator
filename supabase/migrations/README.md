# Supabase migrations

The files in this folder are the source of truth for the production database
schema (Supabase project `uhiazxydcuxdihtgfkxg`). The Supabase GitHub
integration compares them with production's migration history
(`supabase_migrations.schema_migrations`) and reports the result as the
"Supabase Preview" check.

The two lists are matched **by version timestamp** (the leading
`YYYYMMDDHHMMSS` in each filename), not by name. They must contain exactly the
same versions.

## Adding a migration

1. Create the file in this folder with a fresh UTC timestamp, for example with
   `supabase migration new <name>`, which produces
   `supabase/migrations/<timestamp>_<name>.sql`. Commit it on a branch and open
   a PR.
2. Let the merge to `main` apply it. The GitHub integration applies any file
   whose version is not yet in production's history and records it under the
   **same** version as the filename.
3. Do not apply schema changes by running SQL directly (SQL editor, connector
   `apply_migration`, or dashboard). Those record a new timestamp that does not
   match the file in the repo, which is how the history drifted apart in May
   2026. If a change ever has to be applied directly, record it in the repo
   under the exact version production assigned, and check that "Supabase
   Preview" is green afterwards.

## What the check means

- "Remote migration versions not found in local migrations directory":
  production has a version with no matching file here. Rename or add the file
  so it uses production's version.
- A file here whose version is not in production's history is treated as
  pending and **will be run against production** when merged to `main`, even if
  its timestamp is older than migrations already applied. Never merge a file
  like that unless it is meant to run.

## SQL tests

`supabase/tests/` holds SQL checks that run inside a transaction and end with
`ROLLBACK`. Run them only against a local or throwaway database, never against
production.
