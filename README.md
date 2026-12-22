# Night City Weather

[![Foundry-12]][Foundry URL] [![Foundry-13]][Foundry URL] [![Foundry-14]][Foundry URL] ![Version]
<!--- Downloads @ Latest Badge -->
![Latest Release Download Count](https://img.shields.io/github/downloads/spechurkin/night-city-weather/latest/night-city-weather.zip)

A lightweight sub-module providing **Night City-specific weather** for **Cyberpunk RED - Core**
based on the *Night City Weather: The Sky Is Crying Blood* DLC (seasonal `1d6` temperature & condition tables, `1d10`
Strange Weather table with durations, mechanical rules, and gear notes).

Localized in **English (`en`)** and **Russian (`ru`)**.

## Supported Integrations

- **Foundry VTT:** `12` (minimum) – `14` (verified).
- **Game System:** Cyberpunk RED - Core `v0.89`–`v0.92.4` on Foundry V12, `v0.93.0`–`v0.93.2` on Foundry V13.

All calendar/weather modules below are optional and auto-detected at runtime:

| Integration                       | Module ID                           | Foundry VTT |
|-----------------------------------|-------------------------------------|-------------|
| **Simple Calendar**               | `foundryvtt-simple-calendar`        | **V12**     |
| **Simple Calendar Reborn**        | `foundryvtt-simple-calendar-reborn` | **V13–V14** |
| **Calendaria**                    | `calendaria`                        | **V13–V14** |
| **Mini Calendar**                 | `wgtgm-mini-calendar`               | **V13–V14** |
| **Simple Timekeeping & Calendar** | `simple-timekeeping`                | **V13–V14** |
| **Seasons & Stars**               | `seasons-and-stars`                 | **V13**     |
| **Standalone**                    | —                                   | **V12–V14** |

> **Foundry V12 note:** Use **Simple Calendar** or **Standalone** mode.

## Features

- Exact seasonal tables (`winter`, `spring`, `summer`, `autumn`) and `1d10` Strange Weather table:
    - Radioactive Windstorm (`1d6 × 10` min, `1d6` round bursts)
    - Ash Storm (`1d6 × 10` min)
    - Flooding (`1d6` days)
    - Blood Rain (`1d6` hours, `1d6`: 1–3 Acid / 4–6 Biotoxin)
    - Acid Rain (`1d6` hours)
    - Deadly Thunderstorm (`1d6 × 10` min)
    - Inversion Smog (`1d6` days)
    - Cold Snap / Heat Wave (`1d6` days, overrides rolled temperature)
    - Dust Storm (`1d6 × 10` min)
    - Blackout (`1d6` days, `1d10` blocks/zones)
- Optional background (secondary) condition roll during Strange Weather.
- Compact GM control panel accessible from the Token scene controls
  and module settings.
- Public API (available from `init`):

```js
const api = game.modules.get("night-city-weather")?.api;
```

```ts
type SeasonId = "winter" | "spring" | "summer" | "autumn";

type ConditionId =
    | "clear" | "overcast" | "lightRain" | "lightRainSleet" | "heavyRain" | "heavyRainSleet"
    | "radioactiveWindstorm" | "ashStorm" | "flooding" | "bloodRain" | "acidRain"
    | "deadlyThunderstorm" | "inversionSmog" | "coldSnap" | "heatWave" | "dustStorm" | "blackout";

interface WeatherRecord {
    seasonId: SeasonId;
    month: number;
    conditionId: ConditionId;
    isStrange: boolean;
    tempBand: "cold" | "cool" | "warm" | "hot";
    tempC: number;
    tempF: number;
    tempOverridden: boolean;
    rolls: { temp: number | null; condition: number | null; strange: number | null };
    duration: { die: number; value: number; unit: "minutes" | "hours" | "days" } | null;
    extras: { bloodRainRoll?: number; bloodRainMode?: "acid" | "biotoxin"; burstRounds?: number; blocks?: number };
    secondaryConditionId: ConditionId | null;
    timestamp: number;
    manual?: true; // set by setWeather()
}

interface NightCityWeatherAPI {
    // GM only (non-GM: warns & returns null). Updates currentWeather + lastDayKey.
    rollWeather(options?: {
        month?: number;             // 1..12 (default: calendar / fallbackMonth)
        season?: SeasonId;          // overrides month
        forceStrange?: boolean;     // default: false
        forcedStrangeRoll?: number; // 1..10 (also forces strange)
        rollSecondary?: boolean;    // default: rollSecondaryOnStrange setting
        sync?: boolean;             // default: true
        postChat?: boolean;         // default: postToChat setting
        dayKey?: string;            // overrides deduplication key in lastDayKey
    }): Promise<WeatherRecord | null>;

    // GM only (non-GM: warns & returns null). Throws on unknown conditionId.
    // Does not update lastDayKey. tempC is rounded; recomputes tempF & tempBand.
    setWeather(conditionId: ConditionId, options?: {
        tempC?: number;
        month?: number;
        season?: SeasonId;
        sync?: boolean;             // default: true
        postChat?: boolean;         // default: postToChat setting
    }): Promise<WeatherRecord | null>;

    getCurrentWeather(): WeatherRecord | null;

    getTables(): { seasons: typeof SEASON_TABLES; strange: typeof STRANGE_TABLE };

    getIntegrations(): string[]; // active supported module IDs

    // GM only. Idempotent Calendaria presets/zone setup.
    setupCalendaria(options?: { notify?: boolean }): Promise<{
        ok: boolean;
        presetsAdded?: number;
        zoneCreated?: boolean;
        reason?: "gm-only" | "unavailable";
    }>;

    // GM only. Writes 19-hex custom biome to wgtgm-mini-calendar (profile: "custom").
    setupMiniCalendar(options?: { notify?: boolean }): Promise<{
        ok: boolean;
        reason?: "gm-only" | "unavailable";
    }>;

    openPanel(): void;
}
```

```js
// Roll Strange Weather (5 = Acid Rain) without chat card
const weather = await api.rollWeather({forcedStrangeRoll: 5, postChat: false});

// Set Blood Rain manually at 22°C
await api.setWeather("bloodRain", {tempC: 22, sync: true, postChat: true});

// Read state, tables, and active integrations
const current = api.getCurrentWeather();
const {seasons, strange} = api.getTables();
const active = api.getIntegrations();

// One-time calendar setup & control panel
await api.setupCalendaria({notify: true});
await api.setupMiniCalendar({notify: true});
api.openPanel();

// Hook emitted on every rollWeather() / setWeather()
Hooks.on("night-city-weather:weatherChanged", (w) => {
    console.log("NCW:", w.conditionId, `${w.tempC}°C`, w.duration, w.extras);
});
```

[Foundry-12]: https://img.shields.io/badge/Foundry-12.343-orange?logo=foundryvirtualtabletop&logosize=auto
[Foundry-13]: https://img.shields.io/badge/Foundry-13.351-orange?logo=foundryvirtualtabletop&logosize=auto
[Foundry-14]: https://img.shields.io/badge/Foundry-14.371-orange?logo=foundryvirtualtabletop&logosize=auto
[Foundry URL]: https://foundryvtt.com

[Version]: https://img.shields.io/badge/Version-1.0.0-informational