export const SQFT_PER_SQYD = 9

export const roundArea = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100
export const sqydToSqft = (sqyd: number) => roundArea(sqyd * SQFT_PER_SQYD)
export const sqftToSqyd = (sqft: number) => roundArea(sqft / SQFT_PER_SQYD)

export const pairedAreaStrings = (field: "sqyd" | "sqft", rawValue: string) => {
  if (rawValue === "") return { sqyd: "", sqft: "" }
  const value = Number(rawValue)
  if (!Number.isFinite(value)) return field === "sqyd" ? { sqyd: rawValue, sqft: "" } : { sqyd: "", sqft: rawValue }
  return field === "sqyd"
    ? { sqyd: rawValue, sqft: String(sqydToSqft(value)) }
    : { sqyd: String(sqftToSqyd(value)), sqft: rawValue }
}
