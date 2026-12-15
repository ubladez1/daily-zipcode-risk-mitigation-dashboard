// @ts-check
/**
 * Migration bookkeeping shared by the two appliers — `scripts/migrate.mjs`
 * (deploy, `readdir`) and `src/lib/db.ts` (PGLite preview, `import.meta.glob`).
 *
 * Applied files are keyed by BASENAME, so the same file applies once no matter
 * which directory it is globbed from. That is what makes the auth schema safe to
 * copy from `migrations/auth/` into `migrations/` when an app turns sign-in on:
 * a database that already has `0001_auth.sql` will not re-run it.
 *
 * Neither applier descends into subdirectories, so `migrations/auth/*.sql` is
 * out of scope for both until it is copied up.
 *
 * Two files share the name `0001_auth.sql`. They are one schema, not two
 * migrations, and neither copy is removed:
 *   - `migrations/auth/0001_auth.sql` is canonical. It is the Better Auth
 *     schema source and is never applied from that directory.
 *   - `migrations/0001_auth.sql` is the applied copy. Appliers only read
 *     top-level `migrations/*.sql`, and `_migrations` records the basename
 *     `0001_auth.sql`. Existing databases already have that row, so the file
 *     must keep this name and these statements. Deleting it would leave fresh
 *     databases without the auth tables while existing ones keep them.
 *     Deleting the source would drop the template the auth setup copies from.
 * The two files stay byte-identical (see migration-plan.test.mjs). `0002_*`
 * still runs after `0001_auth.sql`.
 */

/**
 * The `_migrations` key for a migration path (or bare filename).
 * @param {string} path
 * @returns {string}
 */
export function migrationName(path) {
  return path.split("/").pop() ?? path;
}

/**
 * @param {string} path
 * @returns {boolean}
 */
export function isMigrationFile(path) {
  return path.endsWith(".sql");
}

/**
 * Migrations in `paths` that are not yet in `applied`, in apply order.
 * Non-`.sql` entries (a `readdir` also yields `migrations/auth/`) are dropped.
 * @param {Iterable<string>} paths
 * @param {Iterable<string>} applied
 * @returns {Array<{ name: string, path: string }>}
 */
export function pendingMigrations(paths, applied) {
  const done = new Set(applied);
  return [...paths]
    .filter(isMigrationFile)
    .map((path) => ({ name: migrationName(path), path }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter(({ name }) => !done.has(name));
}
