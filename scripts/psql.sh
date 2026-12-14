#!/usr/bin/env bash
# Runs SQL against the LOCAL database only. Usage: scripts/psql.sh -c "select 1", or pipe SQL in.
exec docker exec -i supabase_db_homework-app psql -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"
