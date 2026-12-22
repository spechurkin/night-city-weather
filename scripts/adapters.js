import {CALENDARIA_ZONE_ID, CONDITION_META, INTEGRATION_IDS, SETTING_KEYS} from "./constants.js";
import {buildCalendariaSeasonOverrides, buildMiniCalendarNightCityBiome, formatTemperature} from "./weather-engine.js";

/**
 * Check if a Foundry module is installed and active.
 * @param {string} id
 * @returns {boolean}
 */
export function isModuleActive(id) {
    return Boolean(game?.modules?.get(id)?.active);
}

/**
 * Return list of active supported calendar/weather module IDs.
 * @returns {string[]}
 */
export function getActiveIntegrations() {
    return [
        INTEGRATION_IDS.CALENDARIA,
        INTEGRATION_IDS.MINI_CALENDAR,
        INTEGRATION_IDS.SIMPLE_TIMEKEEPING,
        INTEGRATION_IDS.SEASONS_AND_STARS,
        INTEGRATION_IDS.SIMPLE_CALENDAR_REBORN,
        INTEGRATION_IDS.SIMPLE_CALENDAR
    ].filter(isModuleActive);
}

/**
 * Pick the first available Foundry CONFIG.weatherEffects key for a condition.
 * Returns "" when no effect should be displayed (e.g. clear sky).
 * @param {object} meta
 * @returns {string}
 */
export function resolveSceneEffect(meta) {
    const registry = globalThis.CONFIG?.weatherEffects ?? {};
    for (const effectId of meta?.sceneEffects ?? []) {
        if (registry[effectId]) return effectId;
    }
    return "";
}

/**
 * Read the current in-game date (1-based month, 1-based day, year) from the first
 * active calendar module, falling back to Foundry core time + fallbackMonth setting.
 * @param {number} fallbackMonth - 1..12 fallback month
 * @returns {{ year: number, month: number, day: number, dayKey: string, source: string }}
 */
export function getCurrentDateInfo(fallbackMonth = 1) {
    // 1. Calendaria public API (1-based month/day via CALENDARIA.api.getCurrentDateTime)
    if (isModuleActive(INTEGRATION_IDS.CALENDARIA) && globalThis.CALENDARIA?.api?.getCurrentDateTime) {
        try {
            const dt = globalThis.CALENDARIA.api.getCurrentDateTime();
            if (dt && typeof dt.month === "number") {
                const year = dt.year ?? 2045;
                const month = clampMonth(dt.month);
                const day = dt.day ?? 1;
                return {year, month, day, dayKey: `${year}-${month}-${day}`, source: INTEGRATION_IDS.CALENDARIA};
            }
        } catch (err) {
            console.warn("night-city-weather | Failed to read Calendaria date:", err);
        }
    }

    // 2. Seasons & Stars API (1-based month/day)
    if (isModuleActive(INTEGRATION_IDS.SEASONS_AND_STARS) && globalThis.game?.seasonsStars?.api?.getCurrentDate) {
        try {
            const dt = globalThis.game.seasonsStars.api.getCurrentDate();
            if (dt && typeof dt.month === "number") {
                const year = dt.year ?? 2045;
                const month = clampMonth(dt.month);
                const day = dt.day ?? 1;
                return {year, month, day, dayKey: `${year}-${month}-${day}`, source: INTEGRATION_IDS.SEASONS_AND_STARS};
            }
        } catch (err) {
            console.warn("night-city-weather | Failed to read Seasons & Stars date:", err);
        }
    }

    // 3. Simple Calendar / Simple Calendar Reborn / Compatibility Bridge (0-based month/day)
    if (globalThis.SimpleCalendar?.api) {
        try {
            const scApi = globalThis.SimpleCalendar.api;
            const dt = scApi.currentDateTime?.() ?? (scApi.timestamp && scApi.timestampToDate ? scApi.timestampToDate(scApi.timestamp()) : null);
            if (dt && typeof dt.month === "number") {
                const year = dt.year ?? 2045;
                const month = clampMonth(dt.month + 1);
                const day = (dt.day ?? 0) + 1;
                const source = isModuleActive(INTEGRATION_IDS.SIMPLE_CALENDAR_REBORN)
                    ? INTEGRATION_IDS.SIMPLE_CALENDAR_REBORN
                    : INTEGRATION_IDS.SIMPLE_CALENDAR;
                return {year, month, day, dayKey: `${year}-${month}-${day}`, source};
            }
        } catch (err) {
            console.warn("night-city-weather | Failed to read Simple Calendar date:", err);
        }
    }

    // 4. Foundry V13 core calendar / Mini Calendar (0-based month, 0-based dayOfMonth)
    try {
        const calendar = game?.time?.calendar;
        if (calendar?.timeToComponents) {
            const comps = calendar.timeToComponents(game.time.worldTime ?? 0);
            if (comps && typeof comps.month === "number") {
                const year = comps.year ?? 2045;
                const month = clampMonth(comps.month + 1);
                const day = (comps.dayOfMonth ?? comps.day ?? 0) + 1;
                return {year, month, day, dayKey: `${year}-${month}-${day}`, source: "core-calendar"};
            }
        }
    } catch (err) {
        console.warn("night-city-weather | Failed to read core calendar date:", err);
    }

    // 5. Standalone worldTime day index fallback (86400s/day)
    const worldDay = Math.floor((game?.time?.worldTime ?? 0) / 86400);
    const month = clampMonth(fallbackMonth);
    return {year: 2045, month, day: worldDay + 1, dayKey: `wt-${worldDay}`, source: "world-time"};
}

function clampMonth(month) {
    const n = Math.floor(Number(month));
    if (!Number.isFinite(n) || n < 1) return 1;
    if (n > 12) return ((n - 1) % 12) + 1;
    return n;
}

/**
 * Install Night City custom weather presets and climate zone into Calendaria (idempotent).
 * @returns {Promise<{ ok: boolean, presetsAdded: number, zoneCreated: boolean, reason?: string }>}
 */
export async function setupCalendaria() {
    if (!isModuleActive(INTEGRATION_IDS.CALENDARIA) || !globalThis.CALENDARIA?.api) {
        return {ok: false, presetsAdded: 0, zoneCreated: false, reason: "unavailable"};
    }

    const api = globalThis.CALENDARIA.api;
    let presetsAdded = 0;

    for (const meta of Object.values(CONDITION_META)) {
        if (!meta.calendariaId.startsWith("ncw-")) continue;
        if (api.getPreset?.(meta.calendariaId)) continue;

        const added = await api.addWeatherPreset({
            id: meta.calendariaId,
            label: `NCW.Conditions.${meta.id}.name`,
            description: `NCW.Conditions.${meta.id}.rule`,
            icon: meta.icon.replace(/^fas\s+/, ""),
            color: meta.color,
            wind: {speed: meta.windSpeed, direction: null},
            precipitation: meta.precipitation,
            hudEffect: meta.hudEffect,
            darknessPenalty: meta.darknessPenalty,
            inertiaWeight: meta.isStrange ? 0 : 1
        });
        if (added) presetsAdded += 1;
    }

    let zoneCreated = false;
    const existingZones = api.getCalendarZones?.() ?? [];
    const hasZone = existingZones.some((zone) => zone.id === CALENDARIA_ZONE_ID);

    if (!hasZone && api.createClimateZone) {
        const uniquePresetIds = [...new Set(Object.values(CONDITION_META).map((m) => m.calendariaId))];
        const zone = await api.createClimateZone({
            id: CALENDARIA_ZONE_ID,
            name: game.i18n.localize("NCW.Calendaria.ZoneName"),
            description: game.i18n.localize("NCW.Calendaria.ZoneDescription"),
            temperatures: {
                Winter: {min: 2, max: 15},
                Spring: {min: 4, max: 21},
                Summer: {min: 15, max: 32},
                Autumn: {min: 4, max: 27},
                Fall: {min: 4, max: 27},
                _default: {min: 4, max: 25}
            },
            presets: uniquePresetIds.map((id) => ({id, enabled: true})),
            seasonOverrides: buildCalendariaSeasonOverrides(CONDITION_META)
        });
        zoneCreated = Boolean(zone);
    }

    return {ok: true, presetsAdded, zoneCreated};
}

/**
 * Install the Night City custom 19-hex biome into Mini Calendar (wgtgm-mini-calendar).
 * @returns {Promise<{ ok: boolean, reason?: string }>}
 */
export async function setupMiniCalendar() {
    if (!isModuleActive(INTEGRATION_IDS.MINI_CALENDAR)) {
        return {ok: false, reason: "unavailable"};
    }

    const {hexMap, biomeConfig} = buildMiniCalendarNightCityBiome();
    const existingConfig = game.settings.get(INTEGRATION_IDS.MINI_CALENDAR, "customBiomeConfig") ?? {};
    const mergedConfig = foundry.utils.mergeObject(existingConfig, {
        custom: biomeConfig,
        profile: "custom"
    }, {inplace: false});

    await game.settings.set(INTEGRATION_IDS.MINI_CALENDAR, "customBiomeMap", hexMap);
    await game.settings.set(INTEGRATION_IDS.MINI_CALENDAR, "customBiomeConfig", mergedConfig);
    return {ok: true};
}

/**
 * Push a Night City weather record to all enabled active integrations.
 * @param {object} weather - Weather record produced by weather-engine
 * @param {object} options
 * @param {string} options.moduleId
 * @param {string} options.tempUnit
 * @returns {Promise<string[]>} List of integration IDs successfully updated
 */
export async function syncWeatherToIntegrations(weather, {moduleId, tempUnit}) {
    const updated = [];
    const meta = CONDITION_META[weather.conditionId] ?? CONDITION_META.clear;
    const label = game.i18n.localize(`NCW.Conditions.${meta.id}.name`);
    const description = game.i18n.localize(`NCW.Conditions.${meta.id}.rule`);
    const sceneEffect = resolveSceneEffect(meta);

    // 1. Calendaria
    if (
        isModuleActive(INTEGRATION_IDS.CALENDARIA) &&
        globalThis.CALENDARIA?.api &&
        game.settings.get(moduleId, SETTING_KEYS.SYNC_CALENDARIA)
    ) {
        try {
            const api = globalThis.CALENDARIA.api;
            if (api.getPreset?.(meta.calendariaId)) {
                await api.setWeather(meta.calendariaId, {temperature: weather.tempC, allPeriods: true});
            } else {
                await api.setCustomWeather({
                    label,
                    description,
                    icon: meta.icon.replace(/^fas\s+/, ""),
                    color: meta.color,
                    temperature: weather.tempC,
                    wind: {speed: meta.windSpeed, direction: null},
                    precipitation: meta.precipitation,
                    darknessPenalty: meta.darknessPenalty,
                    allPeriods: true
                });
            }
            updated.push(INTEGRATION_IDS.CALENDARIA);
        } catch (err) {
            console.warn("night-city-weather | Calendaria sync failed:", err);
        }
    }

    // 2. Mini Calendar (wgtgm-mini-calendar)
    if (
        isModuleActive(INTEGRATION_IDS.MINI_CALENDAR) &&
        game.settings.get(moduleId, SETTING_KEYS.SYNC_MINI_CALENDAR)
    ) {
        try {
            const miniApi = game.modules.get(INTEGRATION_IDS.MINI_CALENDAR)?.api;
            if (miniApi?.overrideWeather) {
                let useCelsius = true;
                try {
                    useCelsius = Boolean(game.settings.get(INTEGRATION_IDS.MINI_CALENDAR, "useCelsius"));
                } catch {
                    // Setting key may differ across versions; default to Celsius.
                }
                const tempForMini = useCelsius ? weather.tempC : weather.tempF;
                await miniApi.overrideWeather(meta.miniCalendarId, tempForMini, 0);
                updated.push(INTEGRATION_IDS.MINI_CALENDAR);
            }
        } catch (err) {
            console.warn("night-city-weather | Mini Calendar sync failed:", err);
        }
    }

    // 3. Simple Timekeeping & Calendar
    if (
        isModuleActive(INTEGRATION_IDS.SIMPLE_TIMEKEEPING) &&
        globalThis.ui?.simpleTimekeeping?.setWeatherBadge &&
        game.settings.get(moduleId, SETTING_KEYS.SYNC_SIMPLE_TIMEKEEPING)
    ) {
        try {
            const badgeLabel = `${label} · ${formatTemperature(weather.tempC, weather.tempF, tempUnit)}`;
            await globalThis.ui.simpleTimekeeping.setWeatherBadge(badgeLabel, meta.color, sceneEffect || "none");
            updated.push(INTEGRATION_IDS.SIMPLE_TIMEKEEPING);
        } catch (err) {
            console.warn("night-city-weather | Simple Timekeeping sync failed:", err);
        }
    }

    // 4. Core Foundry Scene Weather FX (also covers SC / SCR / Seasons & Stars)
    if (game.settings.get(moduleId, SETTING_KEYS.SYNC_SCENE_FX) && game.canvas?.scene) {
        try {
            const currentEffect = game.canvas.scene.weather ?? "";
            if (currentEffect !== sceneEffect) {
                await game.canvas.scene.update({weather: sceneEffect});
            }
            updated.push("scene-fx");
        } catch (err) {
            console.warn("night-city-weather | Scene FX sync failed:", err);
        }
    }

    return updated;
}
