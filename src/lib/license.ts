const GOV_API_URL =
  "https://data.gov.il/api/3/action/datastore_search";
const RESOURCE_ID = "a0f56034-88db-4132-8803-854bcdb01ca1";

export interface BrokerInfo {
  valid: boolean;
  name?: string;
  city?: string;
  licenseNumber?: string;
}

/**
 * Verify a broker license against the Israeli Ministry of Justice registry.
 * Returns broker details if found, or { valid: false } if not.
 */
export async function verifyBrokerLicense(
  licenseNumber: string
): Promise<BrokerInfo> {
  try {
    const numericLicense = licenseNumber.replace(/\D/g, "");
    if (!numericLicense) {
      return { valid: false };
    }

    const response = await fetch(GOV_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resource_id: RESOURCE_ID,
        filters: { "מס רשיון": parseInt(numericLicense, 10) },
        limit: 1,
      }),
    });

    if (!response.ok) {
      console.error("Gov API error:", response.status, response.statusText);
      return { valid: false };
    }

    const data = await response.json();
    const records = data?.result?.records;

    if (!records || records.length === 0) {
      return { valid: false };
    }

    const record = records[0];
    return {
      valid: true,
      name: record["שם המתווך"] || undefined,
      city: record["עיר מגורים"] || undefined,
      licenseNumber: String(record["מס רשיון"]),
    };
  } catch (error) {
    console.error("License verification error:", error);
    return { valid: false };
  }
}

/**
 * Normalize a Hebrew name for comparison.
 * Handles name ordering (first last vs last first),
 * removes diacritics, extra spaces, and punctuation.
 */
export function normalizeHebrewName(name: string): string {
  return name
    .replace(/[^\u0590-\u05FF\u0020a-zA-Z]/g, "") // keep Hebrew, Latin, spaces
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Check if two names match, allowing for different word ordering.
 * "כהן דוד" matches "דוד כהן"
 */
export function namesMatch(
  userEnteredName: string,
  govRegisteredName: string
): boolean {
  const userNorm = normalizeHebrewName(userEnteredName);
  const govNorm = normalizeHebrewName(govRegisteredName);

  // Exact match
  if (userNorm === govNorm) return true;

  // Word-set match (handles different ordering)
  const userWords = new Set(userNorm.split(" ").filter(Boolean));
  const govWords = new Set(govNorm.split(" ").filter(Boolean));

  if (userWords.size === 0 || govWords.size === 0) return false;

  // Check if all words from user appear in gov name and vice versa
  const userInGov = [...userWords].every((w) => govWords.has(w));
  const govInUser = [...govWords].every((w) => userWords.has(w));

  return userInGov && govInUser;
}
