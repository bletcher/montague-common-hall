/**
 * Board → Suggestions. The tables are made by 20261216_195434_suggestions_tables, which explains
 * why it runs that early. This migration only keeps the schema snapshot (the .json beside it)
 * that `payload migrate:create` compares the next change with.
 */
export async function up(): Promise<void> {}

export async function down(): Promise<void> {}
