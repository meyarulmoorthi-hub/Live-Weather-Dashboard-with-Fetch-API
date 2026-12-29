/**
 * js/app.js
 * Coordinates user events, application state, localStorage persistence,
 * validation, async API calls, and UI rendering.
 */

import {
  WeatherError,
  fetchWeather,
  searchCities,
  startNewRequestCycle,
} from "./api.js";
import {
  announce,
  initStaticIcons,
  renderCityChoices,
  renderError,
  renderLoading,
  renderWelcome,
  renderWeather,
  setSearchInputInvalid,
  setSearchInputValue,
  updateUnitToggle,
} from "./ui.js";
import { validateCityInput } from "./validation.js";

const STORAGE_KEYS = {
  LAST_CITY: "weather_dashboard_last_city",
  UNIT: "weather_dashboard_unit",
};

// Central in-memory app state so unit toggles and retries never lose context.
const state = {
  unit: readSavedUnit(),
  currentCity: null,
  weatherData: null,
  lastRetryAction: null,
};

const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const unitCButton = document.getElementById("unit-c");
const unitFButton = document.getElementById("unit-f");
const quickChips = document.querySelectorAll(".quick-chip");

/**
 * Safely read the saved temperature unit from localStorage.
 * Wrapped in try/catch because private browsing or disabled storage can throw.
 *
 * @returns {"C" | "F"}
 */
function readSavedUnit() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.UNIT);
    return saved === "F" ? "F" : "C";
  } catch {
    return "C";
  }
}

/**
 * Save temperature unit preference.
 *
 * @param {"C" | "F"} unit
 */
function saveUnit(unit) {
  try {
    localStorage.setItem(STORAGE_KEYS.UNIT, unit);
  } catch {
    // Ignore storage errors so the app continues working.
  }
}

/**
 * Save the last successfully loaded city to localStorage.
 *
 * @param {{ name: string, admin1: string, country: string, latitude: number, longitude: number }} city
 */
function saveLastCity(city) {
  try {
    localStorage.setItem(STORAGE_KEYS.LAST_CITY, JSON.stringify(city));
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Read and lightly verify the last searched city from localStorage.
 *
 * @returns {{ name: string, admin1: string, country: string, latitude: number, longitude: number } | null}
 */
function readLastCity() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LAST_CITY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.name === "string" &&
      Number.isFinite(Number(parsed.latitude)) &&
      Number.isFinite(Number(parsed.longitude))
    ) {
      return {
        name: parsed.name,
        admin1: typeof parsed.admin1 === "string" ? parsed.admin1 : "",
        country: typeof parsed.country === "string" ? parsed.country : "",
        latitude: Number(parsed.latitude),
        longitude: Number(parsed.longitude),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Convert a WeatherError into the title, message, kind, and Retry callback
 * expected by `renderError`.
 *
 * @param {unknown} error
 * @param {() => void} retryAction
 */
function handleFetchError(error, retryAction) {
  // If the user started a newer request, silently ignore the cancelled one
  // so we never flash a bogus error message over the loading skeleton.
  if (error instanceof WeatherError && error.code === "ABORTED") {
    return;
  }

  state.lastRetryAction = retryAction;

  if (error instanceof WeatherError) {
    const meta = {
      NOT_FOUND: { kind: "not_found", title: "City not found" },
      OFFLINE: { kind: "offline", title: "No internet connection" },
      TIMEOUT: { kind: "timeout", title: "Request timed out" },
      API_ERROR: { kind: "api_error", title: "Weather service error" },
    }[error.code] ?? { kind: "api_error", title: "Something went wrong" };

    renderError({
      kind: meta.kind,
      title: meta.title,
      message: error.userMessage,
      onRetry: error.retryable ? retryAction : null,
    });
    return;
  }

  // Fallback for any unexpected runtime exception.
  console.error("Unexpected weather error:", error);
  renderError({
    kind: "api_error",
    title: "Unexpected error",
    message: "Something went wrong while loading the weather. Please try again.",
    onRetry: retryAction,
  });
}

/**
 * Load forecast data for a specific chosen city object.
 *
 * @param {{ name: string, admin1: string, country: string, latitude: number, longitude: number }} city
 */
async function loadWeatherForCity(city) {
  // Cancels any older request and creates a fresh AbortSignal for this fetch.
  const signal = startNewRequestCycle();
  renderLoading();

  try {
    const weatherData = await fetchWeather(city, signal);

    state.currentCity = city;
    state.weatherData = weatherData;
    state.lastRetryAction = null;

    setSearchInputValue(city.name);
    setSearchInputInvalid(false);
    saveLastCity(city);

    renderWeather(city, weatherData, state.unit);
  } catch (error) {
    handleFetchError(error, () => loadWeatherForCity(city));
  }
}

/**
 * Validate input, search Open-Meteo for matching cities, then either:
 * - immediately fetch weather if 1 city matches, or
 * - display the picker if multiple cities match.
 *
 * @param {string} rawQuery
 */
async function handleCitySearch(rawQuery) {
  const validation = validateCityInput(rawQuery);

  if (!validation.valid) {
    setSearchInputInvalid(true);
    renderError({
      kind: "invalid_input",
      title: "Invalid city name",
      message: validation.message,
      onRetry: null,
    });
    cityInput.focus();
    return;
  }

  const query = validation.value;
  setSearchInputInvalid(false);

  // Start a new request cycle so any earlier search or forecast request is aborted.
  const signal = startNewRequestCycle();
  renderLoading();

  try {
    const matches = await searchCities(query, signal);

    if (matches.length === 1) {
      // Reuse the same signal chain by loading weather immediately.
      const weatherData = await fetchWeather(matches[0], signal);

      state.currentCity = matches[0];
      state.weatherData = weatherData;
      state.lastRetryAction = null;

      setSearchInputValue(matches[0].name);
      saveLastCity(matches[0]);
      renderWeather(matches[0], weatherData, state.unit);
      return;
    }

    // Multiple matches: let the user pick the right state/country.
    renderCityChoices(query, matches, (selectedCity) => {
      loadWeatherForCity(selectedCity);
    });
  } catch (error) {
    handleFetchError(error, () => handleCitySearch(query));
  }
}

/**
 * Switch between °C and °F immediately using cached weather data
 * (no extra network call needed).
 *
 * @param {"C" | "F"} nextUnit
 */
function handleUnitChange(nextUnit) {
  if (state.unit === nextUnit) return;

  state.unit = nextUnit;
  saveUnit(nextUnit);
  updateUnitToggle(nextUnit);

  if (state.currentCity && state.weatherData) {
    renderWeather(state.currentCity, state.weatherData, state.unit);
  } else {
    announce(`Temperature unit switched to degrees ${nextUnit === "C" ? "Celsius" : "Fahrenheit"}.`);
  }
}

/**
 * Wire up all event listeners and restore the last searched city if available.
 */
function init() {
  initStaticIcons();
  updateUnitToggle(state.unit);

  // Form submit handles both clicking the Search button and pressing Enter.
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleCitySearch(cityInput.value);
  });

  // Clear invalid outline as soon as the user starts typing again.
  cityInput.addEventListener("input", () => {
    if (cityInput.getAttribute("aria-invalid") === "true") {
      setSearchInputInvalid(false);
    }
  });

  unitCButton.addEventListener("click", () => handleUnitChange("C"));
  unitFButton.addEventListener("click", () => handleUnitChange("F"));

  quickChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const city = chip.dataset.city ?? "";
      setSearchInputValue(city);
      handleCitySearch(city);
    });
  });

  // Inform the user immediately if connectivity changes while the page is open.
  window.addEventListener("offline", () => {
    announce("You are offline. New searches require an internet connection.");
  });

  window.addEventListener("online", () => {
    announce("Back online.");
  });

  // Restore last searched city from localStorage, or show the welcome card.
  const lastCity = readLastCity();
  if (lastCity) {
    setSearchInputValue(lastCity.name);
    loadWeatherForCity(lastCity);
  } else {
    renderWelcome();
  }
}

init();
