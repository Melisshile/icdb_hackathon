/** Standard 3.2.3: one active training method per person. Ended placements release the key. */
export function activeLearnerKey(learnerId: string, status: string): string | null {
  return status === "ACTIVE" ? learnerId : null;
}
