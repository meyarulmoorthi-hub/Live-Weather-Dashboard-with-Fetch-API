/**
 * js/ui.js
 * All DOM rendering lives here.
 *
 * SECURITY RULE: Every element is built with createElement / createElementNS
 * and populated with textContent. Never assign user or API data to innerHTML.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

// Cache all static container elements once at module load.
const dom = {
  body: document.body,
  brandIcon: document.getElementById("brand-icon"),
  searchIcon: document.getElementById("search-icon"),
  welcomeIcon: document.getElementById("welcome-icon"),
  cityInput: document.getElementById("city-input"),
  searchButton: document.getElementById("search-button"),
  unitC: document.getElementById("unit-c"),
  unitF: document.getElementById("unit-f"),
  statusAnnouncer: document.getElementById("status-announcer"),
  errorContainer: document.getElementById("error-container"),
  choicesContainer: document.getElementById("choices-container"),
  loadingContainer: document.getElementById("loading-container"),
  weatherContainer: document.getElementById("weather-container"),
  welcomeContainer: document.getElementById("welcome-container"),
};

/**
 * Small helper to create an HTML element with optional class and text.
 *
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Small helper to create an SVG element in the proper XML namespace.
 *
 * @param {string} tag
 * @param {Record<string, string | number>} [attrs]
 * @returns {SVGElement}
 */
function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

/**
 * Remove all child nodes safely (no innerHTML = "").
 *
 * @param {Element} container
 */
function clearElement(container) {
  container.replaceChildren();
}

/**
 * Map Open-Meteo WMO weather interpretation codes to human-readable text,
 * an icon family, and a CSS theme category.
 *
 * @param {number} code - WMO weather code from Open-Meteo
 * @returns {{ label: string, icon: string, theme: string }}
 */
export function describeWeatherCode(code) {
  const map = {
    0: { label: "Clear sky", icon: "clear", theme: "clear" },
    1: { label: "Mainly clear", icon: "mostly-clear", theme: "clear" },
    2: { label: "Partly cloudy", icon: "partly-cloudy", theme: "cloudy" },
    3: { label: "Overcast", icon: "overcast", theme: "cloudy" },
    45: { label: "Foggy", icon: "fog", theme: "fog" },
    48: { label: "Rime fog", icon: "fog", theme: "fog" },
    51: { label: "Light drizzle", icon: "drizzle", theme: "rain" },
    53: { label: "Moderate drizzle", icon: "drizzle", theme: "rain" },
    55: { label: "Dense drizzle", icon: "drizzle", theme: "rain" },
    56: { label: "Light freezing drizzle", icon: "sleet", theme: "snow" },
    57: { label: "Dense freezing drizzle", icon: "sleet", theme: "snow" },
    61: { label: "Light rain", icon: "rain", theme: "rain" },
    63: { label: "Moderate rain", icon: "rain", theme: "rain" },
    65: { label: "Heavy rain", icon: "heavy-rain", theme: "rain" },
    66: { label: "Light freezing rain", icon: "sleet", theme: "snow" },
    67: { label: "Heavy freezing rain", icon: "sleet", theme: "snow" },
    71: { label: "Light snow", icon: "snow", theme: "snow" },
    73: { label: "Moderate snow", icon: "snow", theme: "snow" },
    75: { label: "Heavy snow", icon: "snow", theme: "snow" },
    77: { label: "Snow grains", icon: "snow", theme: "snow" },
    80: { label: "Light rain showers", icon: "rain", theme: "rain" },
    81: { label: "Moderate rain showers", icon: "rain", theme: "rain" },
    82: { label: "Violent rain showers", icon: "heavy-rain", theme: "rain" },
    85: { label: "Light snow showers", icon: "snow", theme: "snow" },
    86: { label: "Heavy snow showers", icon: "snow", theme: "snow" },
    95: { label: "Thunderstorm", icon: "storm", theme: "storm" },
    96: { label: "Thunderstorm with hail", icon: "storm", theme: "storm" },
    99: { label: "Severe thunderstorm with hail", icon: "storm", theme: "storm" },
  };

  return map[code] ?? { label: "Unknown conditions", icon: "overcast", theme: "cloudy" };
}

/**
 * Create a clean weather icon SVG using pure SVG DOM nodes.
 * Supports day and night variants for clear, mostly-clear, and partly-cloudy skies.
 *
 * @param {string} iconName
 * @param {boolean} isDay
 * @returns {SVGElement}
 */
function createWeatherSvg(iconName, isDay) {
  const svg = svgEl("svg", {
    viewBox: "0 0 64 64",
    fill: "none",
    "aria-hidden": "true",
    focusable: "false",
  });

  const addSun = (cx, cy, r) => {
    svg.append(
      svgEl("circle", { cx, cy, r, fill: "#fbbf24" })
    );
    const rayCount = 8;
    for (let i = 0; i < rayCount; i++) {
      const angle = (Math.PI * 2 * i) / rayCount;
      const x1 = cx + Math.cos(angle) * (r + 5);
      const y1 = cy + Math.sin(angle) * (r + 5);
      const x2 = cx + Math.cos(angle) * (r + 10);
      const y2 = cy + Math.sin(angle) * (r + 10);
      svg.append(
        svgEl("line", {
          x1: x1.toFixed(1),
          y1: y1.toFixed(1),
          x2: x2.toFixed(1),
          y2: y2.toFixed(1),
          stroke: "#fde047",
          "stroke-width": 3,
          "stroke-linecap": "round",
        })
      );
    }
  };

  const addMoon = (offsetX = 0, offsetY = 0, scale = 1) => {
    const g = svgEl("g", {
      transform: `translate(${offsetX}, ${offsetY}) scale(${scale})`,
    });
    g.append(
      svgEl("path", {
        d: "M40 16a16 16 0 1 0 10 28 14 14 0 1 1-10-28Z",
        fill: "#e0e7ff",
      }),
      svgEl("circle", { cx: 48, cy: 19, r: 2, fill: "#fde68a" }),
      svgEl("circle", { cx: 44, cy: 13, r: 1.4, fill: "#c7d2fe" })
    );
    svg.append(g);
  };

  const addCloud = (fill = "#f1f5f9", yShift = 0) => {
    svg.append(
      svgEl("path", {
        d: `M18 ${44 + yShift}h28a10 10 0 0 0 1-19.9A13 13 0 0 0 22 21a10 10 0 0 0-4 23Z`,
        fill,
      })
    );
  };

  const addRainDrops = (count, strokeColor = "#7dd3fc") => {
    const xs = count === 4 ? [20, 28, 36, 44] : [22, 32, 42];
    xs.forEach((x, idx) => {
      const yOffset = idx % 2 === 0 ? 0 : 4;
      svg.append(
        svgEl("line", {
          x1: x,
          y1: 47 + yOffset,
          x2: x - 3,
          y2: 55 + yOffset,
          stroke: strokeColor,
          "stroke-width": 3,
          "stroke-linecap": "round",
        })
      );
    });
  };

  switch (iconName) {
    case "clear":
      if (isDay) {
        addSun(32, 32, 13);
      } else {
        addMoon(0, 2, 1);
      }
      break;

    case "mostly-clear":
      if (isDay) {
        addSun(36, 24, 10);
      } else {
        addMoon(12, -2, 0.8);
      }
      addCloud("#f1f5f9", 4);
      break;

    case "partly-cloudy":
      if (isDay) {
        addSun(41, 22, 9);
      } else {
        addMoon(14, -2, 0.72);
      }
      addCloud("#e2e8f0", 3);
      break;

    case "overcast":
      addCloud("#cbd5e1", -4);
      addCloud("#f1f5f9", 3);
      break;

    case "fog":
      addCloud("#cbd5e1", -4);
      [46, 52, 58].forEach((y, i) => {
        svg.append(
          svgEl("line", {
            x1: i === 1 ? 16 : 12,
            y1: y,
            x2: i === 1 ? 48 : 52,
            y2: y,
            stroke: "#e2e8f0",
            "stroke-width": 3,
            "stroke-linecap": "round",
            opacity: i === 2 ? 0.65 : 0.9,
          })
        );
      });
      break;

    case "drizzle":
      addCloud("#cbd5e1", -2);
      [23, 33, 43].forEach((x) => {
        svg.append(
          svgEl("circle", { cx: x, cy: 50, r: 2.3, fill: "#7dd3fc" })
        );
      });
      break;

    case "rain":
      addCloud("#cbd5e1", -3);
      addRainDrops(3, "#7dd3fc");
      break;

    case "heavy-rain":
      addCloud("#94a3b8", -4);
      addRainDrops(4, "#38bdf8");
      break;

    case "sleet":
      addCloud("#cbd5e1", -3);
      svg.append(
        svgEl("line", {
          x1: 22,
          y1: 47,
          x2: 19,
          y2: 54,
          stroke: "#7dd3fc",
          "stroke-width": 3,
          "stroke-linecap": "round",
        }),
        svgEl("circle", { cx: 32, cy: 51, r: 3, fill: "#f8fafc" }),
        svgEl("line", {
          x1: 42,
          y1: 47,
          x2: 39,
          y2: 54,
          stroke: "#7dd3fc",
          "stroke-width": 3,
          "stroke-linecap": "round",
        })
      );
      break;

    case "snow":
      addCloud("#e2e8f0", -3);
      [
        [22, 49],
        [32, 54],
        [42, 49],
      ].forEach(([cx, cy]) => {
        svg.append(svgEl("circle", { cx, cy, r: 3.1, fill: "#f8fafc" }));
      });
      break;

    case "storm":
      addCloud("#94a3b8", -5);
      svg.append(
        svgEl("path", {
          d: "M34 40 24 52h8l-3 10 12-13h-8l3-9Z",
          fill: "#fde047",
          stroke: "#f59e0b",
          "stroke-width": 1,
          "stroke-linejoin": "round",
        })
      );
      break;

    default:
      addCloud("#e2e8f0", 0);
      break;
  }

  return svg;
}

/**
 * Create a small UI icon (search glass or alert symbol).
 *
 * @param {"search" | "alert" | "info"} kind
 * @returns {SVGElement}
 */
function createUiIcon(kind) {
  const svg = svgEl("svg", {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 2,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    focusable: "false",
  });

  if (kind === "search") {
    svg.append(
      svgEl("circle", { cx: 11, cy: 11, r: 7 }),
      svgEl("line", { x1: 20, y1: 20, x2: 16.2, y2: 16.2 })
    );
  } else if (kind === "alert") {
    svg.append(
      svgEl("circle", { cx: 12, cy: 12, r: 9 }),
      svgEl("line", { x1: 12, y1: 8, x2: 12, y2: 12 }),
      svgEl("circle", { cx: 12, cy: 16, r: 0.9, fill: "currentColor", stroke: "none" })
    );
  } else {
    svg.append(
      svgEl("circle", { cx: 12, cy: 12, r: 9 }),
      svgEl("line", { x1: 12, y1: 11, x2: 12, y2: 16 }),
      svgEl("circle", { cx: 12, cy: 7.8, r: 0.9, fill: "currentColor", stroke: "none" })
    );
  }

  return svg;
}

/**
 * Inject static SVG icons into header, search bar, and welcome card.
 */
export function initStaticIcons() {
  dom.brandIcon.replaceChildren(createWeatherSvg("partly-cloudy", true));
  dom.searchIcon.replaceChildren(createUiIcon("search"));
  dom.welcomeIcon.replaceChildren(createWeatherSvg("partly-cloudy", true));
}

/**
 * Update the page background theme based on the WMO code and day/night flag.
 *
 * @param {number | null} weatherCode
 * @param {boolean} isDay
 */
export function applyTheme(weatherCode, isDay) {
  if (weatherCode === null || weatherCode === undefined) {
    dom.body.dataset.theme = "default";
    return;
  }
  const { theme } = describeWeatherCode(weatherCode);
  dom.body.dataset.theme = `${theme}-${isDay ? "day" : "night"}`;
}

/**
 * Update aria-pressed state on the °C / °F toggle buttons.
 *
 * @param {"C" | "F"} unit
 */
export function updateUnitToggle(unit) {
  dom.unitC.setAttribute("aria-pressed", String(unit === "C"));
  dom.unitF.setAttribute("aria-pressed", String(unit === "F"));
}

/**
 * Set the search input text (used when restoring the last saved city).
 *
 * @param {string} value
 */
export function setSearchInputValue(value) {
  dom.cityInput.value = value;
}

/**
 * Update aria-invalid state on the search input.
 *
 * @param {boolean} isInvalid
 */
export function setSearchInputInvalid(isInvalid) {
  dom.cityInput.setAttribute("aria-invalid", String(isInvalid));
}

/**
 * Announce a brief status message to screen readers via aria-live="polite".
 *
 * @param {string} message
 */
export function announce(message) {
  dom.statusAnnouncer.textContent = "";
  // Clearing then setting ensures assistive tech re-announces identical messages.
  requestAnimationFrame(() => {
    dom.statusAnnouncer.textContent = message;
  });
}

/**
 * Disable/enable the search button and show a spinner while loading.
 *
 * @param {boolean} isLoading
 */
export function setLoadingButtonState(isLoading) {
  dom.searchButton.disabled = isLoading;
  dom.searchButton.setAttribute("aria-busy", String(isLoading));
  clearElement(dom.searchButton);

  if (isLoading) {
    dom.searchButton.append(
      el("span", "button-spinner"),
      el("span", "button-label", "Loading...")
    );
  } else {
    dom.searchButton.append(el("span", "button-label", "Search"));
  }
}

/**
 * Helper to show only the requested primary panel(s).
 *
 * @param {{ error?: boolean, choices?: boolean, loading?: boolean, weather?: boolean, welcome?: boolean }} flags
 */
function setVisiblePanels({
  error = false,
  choices = false,
  loading = false,
  weather = false,
  welcome = false,
}) {
  dom.errorContainer.hidden = !error;
  dom.choicesContainer.hidden = !choices;
  dom.loadingContainer.hidden = !loading;
  dom.weatherContainer.hidden = !weather;
  dom.welcomeContainer.hidden = !welcome;

  // Keep hidden transient containers empty so assistive tech and DOM stay tidy.
  if (!choices) clearElement(dom.choicesContainer);
  if (!loading) clearElement(dom.loadingContainer);
}

/**
 * Render the shimmer loading skeleton while fetching data.
 */
export function renderLoading() {
  setLoadingButtonState(true);
  clearElement(dom.loadingContainer);

  const currentSkeleton = el("div", "skeleton-card");
  const topRow = el("div", "skeleton-row");

  const titleGroup = el("div");
  titleGroup.append(
    el("div", "skeleton-block skeleton-title"),
    el("div", "skeleton-block skeleton-subtitle")
  );
  topRow.append(titleGroup, el("div", "skeleton-block skeleton-hero"));

  const metricsRow = el("div", "skeleton-metrics");
  for (let i = 0; i < 3; i++) {
    metricsRow.append(el("div", "skeleton-block skeleton-metric"));
  }
  currentSkeleton.append(topRow, metricsRow);

  const forecastSkeleton = el("div", "skeleton-card");
  forecastSkeleton.append(el("div", "skeleton-block skeleton-subtitle"));
  const forecastGrid = el("div", "skeleton-forecast-grid");
  for (let i = 0; i < 5; i++) {
    forecastGrid.append(el("div", "skeleton-block skeleton-forecast-item"));
  }
  forecastSkeleton.append(forecastGrid);

  dom.loadingContainer.append(currentSkeleton, forecastSkeleton);
  setVisiblePanels({ loading: true });
  announce("Loading weather data...");
}

/**
 * Show the initial welcome state.
 */
export function renderWelcome() {
  setLoadingButtonState(false);
  applyTheme(null, true);
  setVisiblePanels({ welcome: true });
}

/**
 * Render a distinct error banner with an optional Retry button.
 *
 * @param {{ kind: string, title: string, message: string, onRetry?: (() => void) | null }} options
 */
export function renderError({ kind, title, message, onRetry = null }) {
  setLoadingButtonState(false);
  clearElement(dom.errorContainer);

  const card = el("div", "error-card");
  card.dataset.kind = kind;
  card.setAttribute("role", "alert");

  const header = el("div", "error-header");
  const iconWrap = el("span", "error-icon");
  const iconKind = kind === "invalid_input" || kind === "not_found" ? "info" : "alert";
  iconWrap.append(createUiIcon(iconKind));

  const textWrap = el("div");
  textWrap.append(el("h2", "error-title", title), el("p", "error-message", message));
  header.append(iconWrap, textWrap);
  card.append(header);

  if (typeof onRetry === "function") {
    const retryBtn = el("button", "retry-button", "Retry");
    retryBtn.type = "button";
    retryBtn.addEventListener("click", onRetry);
    card.append(retryBtn);
  }

  dom.errorContainer.append(card);

  // Keep existing weather visible if the user made a minor typo; hide it for loading/choices.
  setVisiblePanels({ error: true, weather: dom.weatherContainer.children.length > 0 && kind === "invalid_input" });
}

/**
 * Build a readable region subtitle (e.g. "Worcestershire, England, United Kingdom"
 * or "Illinois, United States") without repeating duplicate names.
 *
 * @param {{ admin2?: string, admin1?: string, country?: string }} city
 * @param {boolean} includeAdmin2
 * @returns {string}
 */
function formatCityRegion(city, includeAdmin2 = false) {
  const rawParts = includeAdmin2
    ? [city.admin2, city.admin1, city.country]
    : [city.admin1, city.country];
  const seen = new Set();
  const unique = [];
  for (const part of rawParts) {
    const trimmed = String(part ?? "").trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  return unique.join(", ");
}

/**
 * Render the city disambiguation list when Open-Meteo returns multiple matches.
 *
 * @param {string} query
 * @param {Array<{ name: string, admin1: string, admin2?: string, country: string, latitude: number, longitude: number }>} cities
 * @param {(city: any) => void} onSelect
 */
export function renderCityChoices(query, cities, onSelect) {
  setLoadingButtonState(false);
  clearElement(dom.choicesContainer);

  const card = el("div", "choices-card");
  card.append(
    el("h2", "choices-title", `Multiple matches for "${query}"`),
    el("p", "choices-subtitle", "Choose the city you meant:")
  );

  const list = el("ul", "choices-list");

  cities.forEach((city) => {
    const li = el("li");
    const btn = el("button", "choice-button");
    btn.type = "button";

    const main = el("span", "choice-main");
    main.append(el("span", "choice-city", city.name));

    const metaText = formatCityRegion(city, true) || "Unknown region";
    main.append(el("span", "choice-meta", metaText));

    btn.append(main, el("span", "choice-arrow", "View →"));
    btn.addEventListener("click", () => onSelect(city));

    li.append(btn);
    list.append(li);
  });

  card.append(list);
  dom.choicesContainer.append(card);
  setVisiblePanels({ choices: true });
  announce(`Found ${cities.length} matching cities for ${query}. Please choose one.`);

  // Move focus to the first option for smooth keyboard navigation.
  const firstButton = list.querySelector("button");
  if (firstButton) {
    firstButton.focus();
  }
}

/**
 * Format temperature from °C to the active display unit.
 *
 * @param {number} celsius
 * @param {"C" | "F"} unit
 * @returns {string}
 */
function formatTemp(celsius, unit) {
  const value = unit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°${unit}`;
}

/**
 * Format wind speed from km/h (Open-Meteo default) to km/h or mph.
 *
 * @param {number} kmh
 * @param {"C" | "F"} unit
 * @returns {string}
 */
function formatWind(kmh, unit) {
  if (unit === "F") {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

/**
 * Format the city's current local date and time using its IANA timezone.
 *
 * @param {string | undefined} timeZone
 * @param {string | undefined} fallbackIso
 * @returns {string}
 */
function formatLocalDateTime(timeZone, fallbackIso) {
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone,
      }).format(new Date());
    } catch {
      // Fall through to the API timestamp string if the timezone isn't supported.
    }
  }
  return fallbackIso ? `Local time: ${fallbackIso.replace("T", " ")}` : "Local time unavailable";
}

/**
 * Format a YYYY-MM-DD date string into weekday + short month/day without timezone drift.
 *
 * @param {string} dateStr
 * @returns {{ weekday: string, shortDate: string }}
 */
function formatForecastDate(dateStr) {
  // Parsing at UTC noon prevents daylight-saving or local offset shifts.
  const date = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return { weekday: dateStr, shortDate: "" };
  }
  return {
    weekday: new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      timeZone: "UTC",
    }).format(date),
    shortDate: new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(date),
  };
}

/**
 * Render the current weather card and the 5-day forecast (the 5 days after today).
 *
 * @param {{ name: string, admin1: string, country: string }} city
 * @param {any} weatherData - JSON returned by Open-Meteo /v1/forecast
 * @param {"C" | "F"} unit
 */
export function renderWeather(city, weatherData, unit) {
  setLoadingButtonState(false);
  clearElement(dom.weatherContainer);

  const current = weatherData.current;
  const daily = weatherData.daily;
  const isDay = Number(current.is_day) === 1;
  const currentInfo = describeWeatherCode(Number(current.weather_code));

  applyTheme(Number(current.weather_code), isDay);

  // ---- Current weather card ----
  const currentCard = el("article", "current-card");
  currentCard.setAttribute("aria-label", `Current weather in ${city.name}`);

  const top = el("div", "current-top");

  const locationBlock = el("div", "location-block");
  locationBlock.append(el("h2", "location-name", city.name));

  const subParts = [city.admin1, city.country].filter(Boolean);
  if (subParts.length > 0) {
    locationBlock.append(el("p", "location-sub", subParts.join(", ")));
  }

  locationBlock.append(
    el("p", "location-time", formatLocalDateTime(weatherData.timezone, current.time))
  );
  locationBlock.append(el("span", "day-night-pill", isDay ? "Daytime" : "Nighttime"));

  const heroWeather = el("div", "hero-weather");
  const heroIcon = el("div", "hero-icon");
  heroIcon.append(createWeatherSvg(currentInfo.icon, isDay));

  const heroTempWrap = el("div", "hero-temp-wrap");
  heroTempWrap.append(
    el("div", "hero-temp", formatTemp(Number(current.temperature_2m), unit)),
    el("p", "hero-condition", currentInfo.label)
  );
  heroWeather.append(heroIcon, heroTempWrap);

  top.append(locationBlock, heroWeather);

  // Feels-like, humidity, and wind tiles
  const metricsGrid = el("div", "metrics-grid");
  const metrics = [
    { label: "Feels like", value: formatTemp(Number(current.apparent_temperature), unit) },
    { label: "Humidity", value: `${Math.round(Number(current.relative_humidity_2m))}%` },
    { label: "Wind", value: formatWind(Number(current.wind_speed_10m), unit) },
  ];

  metrics.forEach(({ label, value }) => {
    const tile = el("div", "metric-tile");
    tile.append(el("span", "metric-label", label), el("span", "metric-value", value));
    metricsGrid.append(tile);
  });

  currentCard.append(top, metricsGrid);

  // ---- 5-day forecast (indices 1..5 are the 5 days after today) ----
  const forecastCard = el("section", "forecast-card");
  forecastCard.setAttribute("aria-label", "5-day forecast");
  forecastCard.append(el("h3", "forecast-heading", "5-Day Forecast"));

  const list = el("ul", "forecast-list");
  const nextFiveDates = daily.time.slice(1, 6);
  const nextFiveCodes = daily.weather_code.slice(1, 6);
  const nextFiveMax = daily.temperature_2m_max.slice(1, 6);
  const nextFiveMin = daily.temperature_2m_min.slice(1, 6);

  nextFiveDates.forEach((dateStr, index) => {
    const { weekday, shortDate } = formatForecastDate(dateStr);
    const info = describeWeatherCode(Number(nextFiveCodes[index]));
    const high = formatTemp(Number(nextFiveMax[index]), unit);
    const low = formatTemp(Number(nextFiveMin[index]), unit);

    const item = el("li", "forecast-item");

    const dayCol = el("div", "forecast-day");
    dayCol.append(el("span", "forecast-weekday", weekday), el("span", "forecast-date", shortDate));

    const iconCol = el("div", "forecast-icon");
    // Daily forecast icons use daytime variants with an accessible condition title.
    iconCol.setAttribute("role", "img");
    iconCol.setAttribute("aria-label", info.label);
    iconCol.title = info.label;
    iconCol.append(createWeatherSvg(info.icon, true));

    const tempCol = el("div", "forecast-temps");
    const highSpan = el("span", "temp-high", high);
    highSpan.setAttribute("aria-label", `High ${high}`);
    const lowSpan = el("span", "temp-low", low);
    lowSpan.setAttribute("aria-label", `Low ${low}`);
    tempCol.append(highSpan, lowSpan);

    item.append(dayCol, iconCol, tempCol);
    list.append(item);
  });

  forecastCard.append(list);

  dom.weatherContainer.append(currentCard, forecastCard);
  setVisiblePanels({ weather: true });

  announce(
    `Weather for ${city.name}: ${formatTemp(Number(current.temperature_2m), unit)}, ${currentInfo.label}.`
  );
}
