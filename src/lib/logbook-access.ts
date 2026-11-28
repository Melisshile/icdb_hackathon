/** Null when the hours may be stored. A message when the contract is not the learner's placement. */
export function placementBlock(projectId: string | null, placedProjectIds: readonly string[]): string | null {
  if (!projectId) return null;
  if (placedProjectIds.includes(projectId)) return null;
  return "You can only log hours on a contract you are placed on.";
}
