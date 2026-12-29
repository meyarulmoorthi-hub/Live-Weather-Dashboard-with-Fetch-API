/**
 * js/validation.js
 * Pure input validation helpers for city search queries.
 *
 * Notice we keep validation in its own module so it is easy to read,
 * test, and reuse without touching the DOM or network code.
 */

// Maximum length we allow before calling the geocoding API.
const MAX_CITY_LENGTH = 80;

// Unicode-aware character whitelist:
// \p{L} = any letter from any language (e.g. ã, é, ü, ł, 日, あ)
// \p{M} = combining diacritical marks (when browsers normalize accented chars)
// Plus spaces, hyphens (-), apostrophes (' and ’), and periods (.).
const ALLOWED_CITY_PATTERN = /^[\p{L}\p{M}\s'’.\-]+$/u;

// Matches any numeric digit in any script (0-9, Arabic-Indic digits, etc.).
const DIGIT_PATTERN = /\p{N}/u;

// Matches any letter in any language so we can ensure the query isn't just punctuation.
const LETTER_PATTERN = /\p{L}/gu;

/**
 * Validate and normalize a user-entered city name.
 *
 * Examples accepted: "São Paulo", "St. John's", "Winston-Salem", "Zürich", "Tokyo"
 * Examples rejected: "", "a", "Paris123", "<script>", "--", "London!"
 *
 * @param {string} rawInput - Raw text from the search input element.
 * @returns {{ valid: true, value: string } | { valid: false, message: string }}
 */
export function validateCityInput(rawInput) {
  // Collapse leading, trailing, and repeated internal whitespace.
  const cleaned = String(rawInput ?? "").trim().replace(/\s+/g, " ");

  if (cleaned.length === 0) {
    return {
      valid: false,
      message: "Please enter a city name before searching.",
    };
  }

  if (cleaned.length < 2) {
    return {
      valid: false,
      message: "Please enter at least 2 characters for the city name.",
    };
  }

  if (cleaned.length > MAX_CITY_LENGTH) {
    return {
      valid: false,
      message: `City names must be ${MAX_CITY_LENGTH} characters or fewer.`,
    };
  }

  if (DIGIT_PATTERN.test(cleaned)) {
    return {
      valid: false,
      message: "City names cannot contain numbers. Try letters only (e.g. Paris or São Paulo).",
    };
  }

  if (!ALLOWED_CITY_PATTERN.test(cleaned)) {
    return {
      valid: false,
      message:
        "City name contains unsupported symbols. Use letters, spaces, hyphens, apostrophes, or periods.",
    };
  }

  // Ensure there are at least 2 actual letters (reject inputs like "--" or ". .").
  const letters = cleaned.match(LETTER_PATTERN) ?? [];
  if (letters.length < 2) {
    return {
      valid: false,
      message: "Please include at least 2 letters in the city name.",
    };
  }

  return {
    valid: true,
    value: cleaned,
  };
}
