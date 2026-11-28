/** Returns an error message when a demo wipe must not run. Null means the wipe may proceed. */
export function refuseDemoWipe(input: {
  databaseUrl: string;
  realUsers: number;
  reset: string | undefined;
  force: string | undefined;
}): string | null {
  if (input.databaseUrl.startsWith("postgres") && input.reset !== "yes") {
    return "Refusing to wipe a Postgres database. Set SEED_RESET=yes to load demo personas. That deletes every row, including real registrations.";
  }
  if (input.realUsers > 0 && input.force !== "yes") {
    return `Refusing to wipe: ${input.realUsers} real registration(s) exist (demoPersona is false). Set SEED_FORCE=yes only when deleting those people is intended.`;
  }
  return null;
}
