import {CONDITION_META, MODULE_ID, SETTING_KEYS} from "./constants.js";
import {
    getActiveIntegrations,
    getCurrentDateInfo,
    setupCalendaria,
    setupMiniCalendar,
    syncWeatherToIntegrations
} from "./adapters.js";
import {
    buildManualWeather,
    formatTemperature,
    getPluralCategory,
    rollWeather,
    SEASON_TABLES,
    STRANGE_TABLE
} from "./weather-engine.js";
import {NightCityWeatherApp} from "./weather-app.js";

const escapeHtml = (value) => {
    const str = String(value ?? "");
    return foundry?.utils?.escapeHTML
        ? foundry.utils.escapeHTML(str)
        : str.replace(/[&<>"']/g, (ch) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[ch]);
};

let panelApp = null;
let lastHandledDayKey = null;

/**
 * Format a numeric count with locale-aware CLDR plural keys (no language branching).
 * @param {number} count
 * @param {"minutes"|"hours"|"days"|"rounds"|"blocks"} unit
 * @returns {string}
 */
function formatUnit(count, unit) {
    const lang = game.i18n.lang || "en";
    const category = getPluralCategory(count, lang);
    const specificKey = `NCW.Units.${unit}.${category}`;
    const fallbackKey = `NCW.Units.${unit}.other`;
    const key = game.i18n.has(specificKey) ? specificKey : fallbackKey;
    return game.i18n.format(key, {count});
}

/**
 * Build localized extra mechanics lines for special Strange Weather outcomes.
 * @param {object} weather
 * @returns {string[]}
 */
function buildExtrasLines(weather) {
    const lines = [];
    const extras = weather?.extras ?? {};
    if (weather.conditionId === "bloodRain" && extras.bloodRainMode) {
        const key = extras.bloodRainMode === "acid" ? "NCW.Chat.BloodRainAcid" : "NCW.Chat.BloodRainBiotoxin";
        lines.push(game.i18n.format(key, {roll: extras.bloodRainRoll}));
    } else if (weather.conditionId === "radioactiveWindstorm" && extras.burstRounds) {
        lines.push(
            game.i18n.format("NCW.Chat.RadioactiveBursts", {
                rounds: formatUnit(extras.burstRounds, "rounds")
            })
        );
    } else if (weather.conditionId === "blackout" && extras.blocks) {
        lines.push(
            game.i18n.format("NCW.Chat.BlackoutBlocks", {
                blocks: formatUnit(extras.blocks, "blocks")
            })
        );
    }
    return lines;
}

function getCurrentWeather() {
    return game.settings.get(MODULE_ID, SETTING_KEYS.CURRENT_WEATHER) ?? null;
}

async function syncCurrent(weather) {
    if (!game.user.isGM) return [];
    const tempUnit = game.settings.get(MODULE_ID, SETTING_KEYS.TEMP_UNIT);
    return syncWeatherToIntegrations(weather, {moduleId: MODULE_ID, tempUnit});
}

async function postWeatherChatCard(weather) {
    if (!game.user.isGM) return;
    const meta = CONDITION_META[weather.conditionId] ?? CONDITION_META.clear;
    const tempUnit = game.settings.get(MODULE_ID, SETTING_KEYS.TEMP_UNIT);
    const seasonName = game.i18n.localize(`NCW.Seasons.${weather.seasonId}`);
    const condName = game.i18n.localize(`NCW.Conditions.${weather.conditionId}.name`);
    const condRule = game.i18n.localize(`NCW.Conditions.${weather.conditionId}.rule`);
    const tempBandName = game.i18n.localize(`NCW.TempBands.${weather.tempBand}.name`);
    const tempBandRule = game.i18n.localize(`NCW.TempBands.${weather.tempBand}.rule`);
    const tempText = formatTemperature(weather.tempC, weather.tempF, tempUnit);

    const parts = [
        `<div class="ncw-chat-card" style="--ncw-accent: ${escapeHtml(meta.color)};">`,
        `<div class="ncw-chat-header">`,
        `<i class="${escapeHtml(meta.icon)}" style="color: ${escapeHtml(meta.color)};"></i>`,
        `<div>`,
        `<div class="ncw-chat-title">${escapeHtml(condName)}${weather.isStrange ? ` <span class="ncw-badge">${escapeHtml(game.i18n.localize("NCW.Chat.StrangeBadge"))}</span>` : ""}</div>`,
        `<div class="ncw-chat-sub">${escapeHtml(game.i18n.format("NCW.Chat.Subheader", {season: seasonName}))}</div>`,
        `</div>`,
        `</div>`,
        `<p><strong>${escapeHtml(game.i18n.localize("NCW.Chat.TempLabel"))}:</strong> ${escapeHtml(tempText)} (${escapeHtml(tempBandName)})${weather.tempOverridden ? ` — <em>${escapeHtml(game.i18n.localize("NCW.Chat.TempOverridden"))}</em>` : ""}</p>`
    ];

    if (weather.duration) {
        parts.push(
            `<p><strong>${escapeHtml(game.i18n.localize("NCW.Chat.DurationLabel"))}:</strong> ${escapeHtml(formatUnit(weather.duration.value, weather.duration.unit))}</p>`
        );
    }
    if (weather.secondaryConditionId) {
        const secondary = game.i18n.localize(`NCW.Conditions.${weather.secondaryConditionId}.name`);
        parts.push(
            `<p><strong>${escapeHtml(game.i18n.localize("NCW.Chat.SecondaryLabel"))}:</strong> ${escapeHtml(secondary)}</p>`
        );
    }

    parts.push(`<p><strong>${escapeHtml(game.i18n.localize("NCW.Chat.RuleLabel"))}:</strong> ${escapeHtml(condRule)}</p>`);
    for (const line of buildExtrasLines(weather)) {
        parts.push(`<p>${escapeHtml(line)}</p>`);
    }
    parts.push(`<p><em>${escapeHtml(tempBandRule)}</em></p>`);

    if (["acidRain", "bloodRain", "coldSnap", "heatWave"].includes(weather.conditionId) || weather.tempBand === "cold" || weather.tempBand === "hot") {
        parts.push(
            `<p><strong>${escapeHtml(game.i18n.localize("NCW.Chat.GearLabel"))}:</strong> ${escapeHtml(game.i18n.localize("NCW.Chat.GearText"))}</p>`
        );
    }
    parts.push(`</div>`);

    const whisperGm = game.settings.get(MODULE_ID, SETTING_KEYS.WHISPER_GM);
    await ChatMessage.create({
        content: parts.join(""),
        whisper: whisperGm ? ChatMessage.getWhisperRecipients("GM").map((u) => u.id) : []
    });
}

async function applyWeather(weather, {sync = true, postChat, dayKey} = {}) {
    if (!game.user.isGM) {
        ui.notifications.warn(game.i18n.localize("NCW.Notifications.GmOnly"));
        return null;
    }

    await game.settings.set(MODULE_ID, SETTING_KEYS.CURRENT_WEATHER, weather);
    if (dayKey) {
        lastHandledDayKey = dayKey;
        await game.settings.set(MODULE_ID, SETTING_KEYS.LAST_DAY_KEY, dayKey);
    }

    if (sync) await syncCurrent(weather);
    const shouldPost = postChat ?? game.settings.get(MODULE_ID, SETTING_KEYS.POST_TO_CHAT);
    if (shouldPost) await postWeatherChatCard(weather);

    Hooks.callAll("night-city-weather:weatherChanged", weather);
    panelApp?.render();
    return weather;
}

async function rollAndApply({
                                month,
                                season,
                                forceStrange = false,
                                forcedStrangeRoll,
                                rollSecondary,
                                sync = true,
                                postChat,
                                dayKey
                            } = {}) {
    const fallbackMonth = game.settings.get(MODULE_ID, SETTING_KEYS.FALLBACK_MONTH);
    const dateInfo = getCurrentDateInfo(fallbackMonth);
    const useSecondary = rollSecondary ?? game.settings.get(MODULE_ID, SETTING_KEYS.ROLL_SECONDARY_ON_STRANGE);

    const weather = rollWeather({
        month: month ?? dateInfo.month,
        season,
        forceStrange,
        forcedStrangeRoll,
        rollSecondary: useSecondary
    });

    return applyWeather(weather, {sync, postChat, dayKey: dayKey ?? dateInfo.dayKey});
}

async function setCondition(conditionId, {tempC, month, season, sync = true, postChat} = {}) {
    if (!CONDITION_META[conditionId]) {
        throw new Error(`night-city-weather | Unknown condition ID: ${conditionId}`);
    }
    const fallbackMonth = game.settings.get(MODULE_ID, SETTING_KEYS.FALLBACK_MONTH);
    const dateInfo = getCurrentDateInfo(fallbackMonth);
    const weather = buildManualWeather(conditionId, {
        month: month ?? dateInfo.month,
        season,
        tempC
    });
    const result = await applyWeather(weather, {sync, postChat});
    if (result) {
        const tempUnit = game.settings.get(MODULE_ID, SETTING_KEYS.TEMP_UNIT);
        ui.notifications.info(
            game.i18n.format("NCW.Notifications.Applied", {
                condition: game.i18n.localize(`NCW.Conditions.${conditionId}.name`),
                temp: formatTemperature(result.tempC, result.tempF, tempUnit)
            })
        );
    }
    return result;
}

async function installCalendaria({notify = false} = {}) {
    if (!game.user.isGM) return {ok: false, reason: "gm-only"};
    const result = await setupCalendaria();
    if (notify) {
        if (!result.ok) {
            ui.notifications.warn(game.i18n.localize("NCW.Notifications.CalendariaUnavailable"));
        } else if (result.zoneCreated) {
            ui.notifications.info(
                game.i18n.format("NCW.Notifications.CalendariaInstalled", {
                    presets: result.presetsAdded,
                    zone: game.i18n.localize("NCW.Calendaria.ZoneName")
                })
            );
        } else {
            ui.notifications.info(
                game.i18n.format("NCW.Notifications.CalendariaZoneExists", {
                    presets: result.presetsAdded,
                    zone: game.i18n.localize("NCW.Calendaria.ZoneName")
                })
            );
        }
    }
    return result;
}

async function installMiniCalendar({notify = false} = {}) {
    if (!game.user.isGM) return {ok: false, reason: "gm-only"};
    const result = await setupMiniCalendar();
    if (notify) {
        if (!result.ok) {
            ui.notifications.warn(game.i18n.localize("NCW.Notifications.MiniCalendarUnavailable"));
        } else {
            ui.notifications.info(game.i18n.localize("NCW.Notifications.MiniCalendarInstalled"));
        }
    }
    return result;
}

async function handlePotentialDayChange() {
    if (!game.user.isGM) return;
    if (!game.settings.get(MODULE_ID, SETTING_KEYS.AUTO_ROLL)) return;

    const fallbackMonth = game.settings.get(MODULE_ID, SETTING_KEYS.FALLBACK_MONTH);
    const dateInfo = getCurrentDateInfo(fallbackMonth);
    const storedKey = game.settings.get(MODULE_ID, SETTING_KEYS.LAST_DAY_KEY);

    // Deduplicate when multiple calendar hooks + updateWorldTime fire for one advance.
    if (dateInfo.dayKey === lastHandledDayKey || dateInfo.dayKey === storedKey) return;

    lastHandledDayKey = dateInfo.dayKey;
    await rollAndApply({month: dateInfo.month, dayKey: dateInfo.dayKey});
}

const controller = {
    getCurrentWeather,
    formatUnit,
    buildExtrasLines,
    rollAndApply,
    setCondition,
    syncCurrent,
    installCalendaria,
    installMiniCalendar
};

function openPanel() {
    if (!panelApp) {
        panelApp = new NightCityWeatherApp(controller);
    }
    panelApp.render(true);
}

class OpenPanelSettingsMenu extends foundry.applications.api.ApplicationV2 {
    render() {
        openPanel();
        return this;
    }
}

function registerSettings() {
    game.settings.registerMenu(MODULE_ID, "openPanel", {
        name: "NCW.Settings.OpenPanel.Name",
        label: "NCW.Settings.OpenPanel.Label",
        hint: "NCW.Settings.OpenPanel.Hint",
        icon: "fas fa-cloud-rain",
        type: OpenPanelSettingsMenu,
        restricted: false
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.CURRENT_WEATHER, {
        scope: "world",
        config: false,
        type: Object,
        default: null,
        onChange: () => panelApp?.rendered && panelApp.render()
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.LAST_DAY_KEY, {
        scope: "world",
        config: false,
        type: String,
        default: ""
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.AUTO_ROLL, {
        name: "NCW.Settings.AutoRoll.Name",
        hint: "NCW.Settings.AutoRoll.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.POST_TO_CHAT, {
        name: "NCW.Settings.PostToChat.Name",
        hint: "NCW.Settings.PostToChat.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.WHISPER_GM, {
        name: "NCW.Settings.WhisperGm.Name",
        hint: "NCW.Settings.WhisperGm.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: false
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.ROLL_SECONDARY_ON_STRANGE, {
        name: "NCW.Settings.RollSecondaryOnStrange.Name",
        hint: "NCW.Settings.RollSecondaryOnStrange.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: false
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.SYNC_SCENE_FX, {
        name: "NCW.Settings.SyncSceneFx.Name",
        hint: "NCW.Settings.SyncSceneFx.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.SYNC_CALENDARIA, {
        name: "NCW.Settings.SyncCalendaria.Name",
        hint: "NCW.Settings.SyncCalendaria.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.AUTO_SETUP_CALENDARIA, {
        name: "NCW.Settings.AutoSetupCalendaria.Name",
        hint: "NCW.Settings.AutoSetupCalendaria.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.SYNC_MINI_CALENDAR, {
        name: "NCW.Settings.SyncMiniCalendar.Name",
        hint: "NCW.Settings.SyncMiniCalendar.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.SYNC_SIMPLE_TIMEKEEPING, {
        name: "NCW.Settings.SyncSimpleTimekeeping.Name",
        hint: "NCW.Settings.SyncSimpleTimekeeping.Hint",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.TEMP_UNIT, {
        name: "NCW.Settings.TempUnit.Name",
        hint: "NCW.Settings.TempUnit.Hint",
        scope: "client",
        config: true,
        type: String,
        choices: {
            celsius: "NCW.Settings.TempUnit.Celsius",
            fahrenheit: "NCW.Settings.TempUnit.Fahrenheit",
            both: "NCW.Settings.TempUnit.Both"
        },
        default: "celsius",
        onChange: () => panelApp?.rendered && panelApp.render()
    });

    game.settings.register(MODULE_ID, SETTING_KEYS.FALLBACK_MONTH, {
        name: "NCW.Settings.FallbackMonth.Name",
        hint: "NCW.Settings.FallbackMonth.Hint",
        scope: "world",
        config: true,
        type: Number,
        range: {min: 1, max: 12, step: 1},
        default: 6
    });
}

Hooks.once("init", () => {
    registerSettings();

    const mod = game.modules.get(MODULE_ID);
    if (mod) {
        mod.api = {
            rollWeather: rollAndApply,
            setWeather: setCondition,
            getCurrentWeather,
            getTables: () => ({seasons: SEASON_TABLES, strange: STRANGE_TABLE}),
            getIntegrations: getActiveIntegrations,
            setupCalendaria: installCalendaria,
            setupMiniCalendar: installMiniCalendar,
            openPanel
        };
    }
    // Register before `ready` so we never miss Simple Timekeeping's ready-time hook.
    Hooks.on("initSimpleTimekeeping", async () => {
        const current = getCurrentWeather();
        if (game.user?.isGM && current) await syncCurrent(current);
    });
});

Hooks.once("ready", async () => {
    lastHandledDayKey = game.settings.get(MODULE_ID, SETTING_KEYS.LAST_DAY_KEY) || null;

    if (game.user.isGM && game.settings.get(MODULE_ID, SETTING_KEYS.AUTO_SETUP_CALENDARIA)) {
        await installCalendaria({notify: false});
    }

    // Listen across all supported calendar date-change hooks + core world clock.
    Hooks.on("calendaria.dayChange", () => void handlePotentialDayChange());
    Hooks.on("seasons-stars:dateChanged", () => void handlePotentialDayChange());
    Hooks.on("simple-calendar-date-time-change", () => void handlePotentialDayChange());
    Hooks.on("updateWorldTime", () => void handlePotentialDayChange());
});

// Support both Foundry V12 (Array) and V13 (Record) getSceneControlButtons structures.
Hooks.on("getSceneControlButtons", (controls) => {
    const tool = {
        name: "night-city-weather",
        title: "NCW.Controls.ToolTitle",
        icon: "fas fa-cloud-rain",
        button: true,
        visible: true,
        onClick: () => openPanel(),
        onChange: () => openPanel()
    };

    if (Array.isArray(controls)) {
        const tokenControl = controls.find((c) => c.name === "token");
        if (tokenControl?.tools && !tokenControl.tools.some((t) => t.name === tool.name)) {
            tokenControl.tools.push(tool);
        }
    } else if (controls?.tokens?.tools) {
        controls.tokens.tools[tool.name] = {...tool, order: 99};
    }
});
