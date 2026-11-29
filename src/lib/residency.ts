/** Where learner rows are stored. af-south-1, cpt1, or ZA means South Africa. Anything else is the current United States host. */
export function dataRegion(): "ZA" | "US" {
  const value = (process.env.DATA_REGION ?? "").trim().toLowerCase();
  if (value === "af-south-1" || value === "cpt1" || value === "za") return "ZA";
  return "US";
}

/** POPIA s72(1)(b): a person must agree before a row is written outside South Africa. */
export function crossBorderConsentRequired(): boolean {
  return dataRegion() !== "ZA";
}
