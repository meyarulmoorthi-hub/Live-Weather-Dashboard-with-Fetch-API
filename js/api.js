/**
 * js/api.js
 * All network requests to Open-Meteo live in this module.
 *
 * Key async JavaScript patterns demonstrated here:
 * 1. async/await with try/catch/finally
 * 2. Checking response.ok before parsing JSON
 * 3. AbortController to cancel BOTH stale user searches AND slow (>10s) requests
 * 4. Custom typed errors (WeatherError) so the UI can show the right message
 */

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Custom error class that tags every failure with a machine-readable `code`,
 * a beginner-friendly `userMessage`, and whether showing a Retry button makes sense.
 */
export class WeatherError extends Error {
  /**
   * @param {"NOT_FOUND" | "OFFLINE" | "TIMEOUT" | "API_ERROR" | "ABORTED"} code
   * @param {string} userMessage
   * @param {{ retryable?: boolean, cause?: unknown }} [options]
   */
  constructor(code, userMessage, { retryable = false, cause } = {}) {
    super(userMessage);
    this.name = "WeatherError";
    this.code = code;
    this.userMessage = userMessage;
    this.retryable = retryable;
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

// Tracks the AbortController for the most recent request started by the user.
// When the user submits a new search before the old one finishes, we abort the
// old controller so stale responses can never overwrite newer results.
let activeRequestController = null;

/**
 * Cancel any in-flight request (for example when a new search starts)
 * and return a fresh AbortSignal for the new operation.
 *
 * @returns {AbortSignal}
 */
export function startNewRequestCycle() {
  cancelActiveRequest();
  activeRequestController = new AbortController();
  return activeRequestController.signal;
}

/**
 * Abort the currently running request cycle, if one exists.
 */
export function cancelActiveRequest() {
  if (activeRequestController) {
    activeRequestController.abort();
    activeRequestController = null;
  }
}

/**
 * Fetch JSON from `url` with:
 * - an offline check before sending the request
 * - a 10-second timeout powered by AbortController
 * - forwarding of an optional caller AbortSignal (for stale-request cancellation)
 * - strict `response.ok` validation before reading the JSON body
 *
 * @param {string} url
 * @param {AbortSignal} [externalSignal]
 * @returns {Promise<any>}
 */
async function fetchJsonWithTimeout(url, externalSignal) {
  // Fast-fail if the browser already knows it has no internet connection.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new WeatherError(
      "OFFLINE",
      "You appear to be offline. Check your internet connection and try again.",
      { retryable: true }
    );
  }

  // Create a dedicated AbortController for this single fetch call.
  const fetchController = new AbortController();
  let timedOut = false;
  let cancelledByCaller = false;

  // Start a 10-second timer. If it fires, we abort the fetch and remember why.
  const timeoutId = setTimeout(() => {
    timedOut = true;
    fetchController.abort();
  }, REQUEST_TIMEOUT_MS);

  // If the caller aborts (because the user started a newer search), mirror that abort.
  const handleExternalAbort = () => {
    cancelledByCaller = true;
    fetchController.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new WeatherError("ABORTED", "Request was cancelled.");
    }
    externalSignal.addEventListener("abort", handleExternalAbort, { once: true });
  }

  try {
    // Pass `signal` to fetch() so aborting stops the network request immediately.
    const response = await fetch(url, { signal: fetchController.signal });

    // fetch() only rejects on network failures, NOT on HTTP 404 or 500 errors.
    // Checking response.ok ensures we catch server/API errors explicitly.
    if (!response.ok) {
      throw new WeatherError(
        "API_ERROR",
        `The weather service responded with an error (HTTP ${response.status}). Please try again.`,
        { retryable: true }
      );
    }

    // Parse the response body as JSON (also wrapped inside try/catch in case it's malformed).
    try {
      return await response.json();
    } catch (parseError) {
      throw new WeatherError(
        "API_ERROR",
        "Received unexpected data from the weather service. Please try again.",
        { retryable: true, cause: parseError }
      );
    }
  } catch (error) {
    // If we already constructed a WeatherError above, rethrow it untouched.
    if (error instanceof WeatherError) {
      throw error;
    }

    // When fetch() is aborted, it rejects with an AbortError (DOMException).
    if (error?.name === "AbortError") {
      if (cancelledByCaller) {
        throw new WeatherError("ABORTED", "Request was cancelled by a newer search.");
      }
      if (timedOut) {
        throw new WeatherError(
          "TIMEOUT",
          "The request timed out after 10 seconds. The service may be slow—please try again.",
          { retryable: true, cause: error }
        );
      }
    }

    // Network loss during an active request also rejects fetch() with a TypeError.
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new WeatherError(
        "OFFLINE",
        "Connection lost while contacting the weather service. Please check your internet and try again.",
        { retryable: true, cause: error }
      );
    }

    // Any other failure (DNS error, blocked request, server unreachable).
    throw new WeatherError(
      "API_ERROR",
      "Could not reach the weather service right now. Please try again in a moment.",
      { retryable: true, cause: error }
    );
  } finally {
    // Always clean up timers and listeners so we never leak memory.
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", handleExternalAbort);
    }
  }
}

/**
 * Look up up to 5 matching cities using Open-Meteo's geocoding API.
 *
 * @param {string} cityName
 * @param {AbortSignal} [signal]
 * @returns {Promise<Array<{
 *   id: number,
 *   name: string,
 *   country: string,
 *   admin1: string,
 *   admin2: string,
 *   latitude: number,
 *   longitude: number
 * }>>}
 */
export async function searchCities(cityName, signal) {
  const params = new URLSearchParams({
    name: cityName,
    count: "5",
  });

  const data = await fetchJsonWithTimeout(`${GEOCODING_URL}?${params.toString()}`, signal);

  if (!data || !Array.isArray(data.results) || data.results.length === 0) {
    throw new WeatherError(
      "NOT_FOUND",
      `We couldn't find a city named "${cityName}". Check the spelling or try a nearby city.`,
      { retryable: false }
    );
  }

  return data.results.map((item) => ({
    id: item.id,
    name: String(item.name ?? cityName),
    country: String(item.country ?? ""),
    admin1: String(item.admin1 ?? ""),
    admin2: String(item.admin2 ?? ""),
    latitude: Number(item.latitude),
    longitude: Number(item.longitude),
  }));
}

/**
 * Fetch current weather and a 6-day daily forecast (today + next 5 days)
 * for a given latitude and longitude.
 *
 * @param {{ latitude: number, longitude: number }} coords
 * @param {AbortSignal} [signal]
 * @returns {Promise<any>}
 */
export async function fetchWeather(coords, signal) {
  const params = new URLSearchParams({
    latitude: String(coords.latitude),
    longitude: String(coords.longitude),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "6",
  });

  const data = await fetchJsonWithTimeout(`${FORECAST_URL}?${params.toString()}`, signal);

  // Sanity-check that the JSON contains the sections our UI depends on.
  if (
    !data ||
    typeof data.current !== "object" ||
    !data.daily ||
    !Array.isArray(data.daily.time) ||
    data.daily.time.length < 6
  ) {
    throw new WeatherError(
      "API_ERROR",
      "The weather service returned incomplete forecast data. Please try again.",
      { retryable: true }
    );
  }

  return data;
}
