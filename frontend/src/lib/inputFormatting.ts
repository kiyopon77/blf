export function capitalizeWords(value: string) {
  return value.replace(/(^|[\s'-])\p{L}/gu, (match) => match.toLocaleUpperCase())
}

export function formatIndianNumberInput(value: string) {
  const cleaned = value.replace(/,/g, "").replace(/[^\d.]/g, "")
  const [rawWhole = "", ...decimalParts] = cleaned.split(".")
  const whole = rawWhole.replace(/^0+(?=\d)/, "")
  const lastThree = whole.slice(-3)
  const leading = whole.slice(0, -3)
  const groupedLeading = leading.replace(/\B(?=(\d{2})+(?!\d))/g, ",")
  const groupedWhole = leading ? `${groupedLeading},${lastThree}` : lastThree
  return decimalParts.length ? `${groupedWhole}.${decimalParts.join("")}` : groupedWhole
}

export function parseFormattedNumber(value: string) {
  return Number(value.replace(/,/g, ""))
}

export const isValidIndianPan = (value: string) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value)
export const isValidPan = isValidIndianPan

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export function formatPhoneDigits(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 10)
  return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits
}

export const phoneDigits = (value: string) => value.replace(/\D/g, "")

export function formatAadhaar(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 12)
  return digits.replace(/(.{4})/g, "$1 ").trim()
}

export const isValidAadhaar = (value: string) => /^[2-9][0-9]{11}$/.test(value.replace(/\D/g, ""))
