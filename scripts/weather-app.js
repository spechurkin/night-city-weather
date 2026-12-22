import {ALL_CONDITION_IDS, CONDITION_META, INTEGRATION_IDS, MODULE_ID, SETTING_KEYS} from "./constants.js";
import {getActiveIntegrations} from "./adapters.js";
import {formatTemperature} from "./weather-engine.js";

const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api;

/**
 * Compact GM control panel built on ApplicationV2 (compatible with Foundry V12 and V13).
 */
export class NightCityWeatherApp extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        id: "night-city-weather-panel",
        classes: ["ncw-panel"],
        window: {
            title: "NCW.Title",
            icon: "fas fa-cloud-rain",
            resizable: false
        },
        position: {
            width: 440,
            height: "auto"
        },
        actions: {
            rollDaily: NightCityWeatherApp.#onRollDaily,
            rollStrange: NightCityWeatherApp.#onRollStrange,
            applyManual: NightCityWeatherApp.#onApplyManual,
            syncNow: NightCityWeatherApp.#onSyncNow,
            setupCalendaria: NightCityWeatherApp.#onSetupCalendaria,
            setupMiniCalendar: NightCityWeatherApp.#onSetupMiniCalendar
        }
    };

    static PARTS = {
        body: {
            template: `modules/${MODULE_ID}/templates/weather-panel.hbs`
        }
    };

    constructor(controller, options = {}) {
        super(options);
        this.controller = controller;
    }

    static async #onRollDaily() {
        await this.controller.rollAndApply({postChat: true, sync: true});
        this.render();
    }

    static async #onRollStrange() {
        await this.controller.rollAndApply({forceStrange: true, postChat: true, sync: true});
        this.render();
    }

    static async #onApplyManual() {
        const select = this.element?.querySelector('[name="ncw-condition"]');
        const conditionId = select?.value;
        if (!conditionId) return;
        await this.controller.setCondition(conditionId, {postChat: true, sync: true});
        this.render();
    }

    static async #onSyncNow() {
        const weather = this.controller.getCurrentWeather();
        if (!weather) return;
        await this.controller.syncCurrent(weather);
        ui.notifications.info(game.i18n.localize("NCW.Notifications.Synced"));
    }

    static async #onSetupCalendaria() {
        await this.controller.installCalendaria({notify: true});
    }

    static async #onSetupMiniCalendar() {
        await this.controller.installMiniCalendar({notify: true});
    }

    async _prepareContext() {
        const weather = this.controller.getCurrentWeather();
        const tempUnit = game.settings.get(MODULE_ID, SETTING_KEYS.TEMP_UNIT);
        const activeIds = getActiveIntegrations();

        let formatted = null;
        if (weather) {
            const meta = CONDITION_META[weather.conditionId] ?? CONDITION_META.clear;
            const rollsText =
                weather.rolls?.temp == null
                    ? ""
                    : weather.isStrange && weather.rolls.strange != null
                        ? game.i18n.format("NCW.Panel.RollsStrange", weather.rolls)
                        : game.i18n.format("NCW.Panel.Rolls", weather.rolls);

            formatted = {
                icon: meta.icon,
                color: meta.color,
                name: game.i18n.localize(`NCW.Conditions.${weather.conditionId}.name`),
                rule: game.i18n.localize(`NCW.Conditions.${weather.conditionId}.rule`),
                temp: formatTemperature(weather.tempC, weather.tempF, tempUnit),
                tempBandName: game.i18n.localize(`NCW.TempBands.${weather.tempBand}.name`),
                tempBandRule: game.i18n.localize(`NCW.TempBands.${weather.tempBand}.rule`),
                tempOverridden: weather.tempOverridden,
                seasonName: game.i18n.localize(`NCW.Seasons.${weather.seasonId}`),
                isStrange: weather.isStrange,
                duration: weather.duration
                    ? this.controller.formatUnit(weather.duration.value, weather.duration.unit)
                    : "",
                secondaryName: weather.secondaryConditionId
                    ? game.i18n.localize(`NCW.Conditions.${weather.secondaryConditionId}.name`)
                    : "",
                extrasLines: this.controller.buildExtrasLines(weather),
                rollsText
            };
        }

        const conditions = ALL_CONDITION_IDS.map((id) => ({
            id,
            name: game.i18n.localize(`NCW.Conditions.${id}.name`),
            selected: weather?.conditionId === id
        }));

        return {
            isGM: game.user.isGM,
            weather: formatted,
            conditions,
            hasCalendaria: activeIds.includes(INTEGRATION_IDS.CALENDARIA),
            hasMiniCalendar: activeIds.includes(INTEGRATION_IDS.MINI_CALENDAR),
            integrations: activeIds.map((id) => game.i18n.localize(`NCW.Integrations.${id}`))
        };
    }
}
