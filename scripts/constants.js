export const MODULE_ID = "night-city-weather";

export const SETTING_KEYS = {
    CURRENT_WEATHER: "currentWeather",
    LAST_DAY_KEY: "lastDayKey",
    AUTO_ROLL: "autoRoll",
    POST_TO_CHAT: "postToChat",
    WHISPER_GM: "whisperGm",
    SYNC_SCENE_FX: "syncSceneFx",
    SYNC_CALENDARIA: "syncCalendaria",
    SYNC_MINI_CALENDAR: "syncMiniCalendar",
    SYNC_SIMPLE_TIMEKEEPING: "syncSimpleTimekeeping",
    ROLL_SECONDARY_ON_STRANGE: "rollSecondaryOnStrange",
    AUTO_SETUP_CALENDARIA: "autoSetupCalendaria",
    FALLBACK_MONTH: "fallbackMonth",
    TEMP_UNIT: "tempUnit"
};

export const INTEGRATION_IDS = {
    CALENDARIA: "calendaria",
    MINI_CALENDAR: "wgtgm-mini-calendar",
    SIMPLE_TIMEKEEPING: "simple-timekeeping",
    SEASONS_AND_STARS: "seasons-and-stars",
    SIMPLE_CALENDAR_REBORN: "foundryvtt-simple-calendar-reborn",
    SIMPLE_CALENDAR: "foundryvtt-simple-calendar"
};

export const CALENDARIA_ZONE_ID = "night-city";

/**
 * Metadata for each Night City weather condition mapped to icons, badge colors,
 * Calendaria preset IDs, Mini Calendar weather IDs, and Foundry/scene FX keys.
 */
export const CONDITION_META = {
    clear: {
        id: "clear",
        icon: "fas fa-sun",
        color: "#f2c14e",
        isStrange: false,
        calendariaId: "clear",
        miniCalendarId: "none",
        sceneEffects: [],
        hudEffect: "clear",
        windSpeed: 1,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0
    },
    overcast: {
        id: "overcast",
        icon: "fas fa-cloud",
        color: "#8c96a4",
        isStrange: false,
        calendariaId: "overcast",
        miniCalendarId: "clouds",
        sceneEffects: ["clouds"],
        hudEffect: "clouds-overcast",
        windSpeed: 1,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.05
    },
    lightRain: {
        id: "lightRain",
        icon: "fas fa-cloud-rain",
        color: "#6ba3c7",
        isStrange: false,
        calendariaId: "ncw-light-rain",
        miniCalendarId: "lightRain",
        sceneEffects: ["lightRain", "rain"],
        hudEffect: "rain",
        windSpeed: 1,
        precipitation: {type: "rain", intensity: 0.3},
        darknessPenalty: 0.05
    },
    lightRainSleet: {
        id: "lightRainSleet",
        icon: "fas fa-cloud-meatball",
        color: "#7db2cc",
        isStrange: false,
        calendariaId: "ncw-light-rain-sleet",
        miniCalendarId: "lightRain",
        sceneEffects: ["lightRain", "rain"],
        hudEffect: "sleet",
        windSpeed: 2,
        precipitation: {type: "sleet", intensity: 0.35},
        darknessPenalty: 0.08
    },
    heavyRain: {
        id: "heavyRain",
        icon: "fas fa-cloud-showers-heavy",
        color: "#437ba3",
        isStrange: false,
        calendariaId: "ncw-heavy-rain",
        miniCalendarId: "heavyRain",
        sceneEffects: ["heavyRain", "rainStorm", "rain"],
        hudEffect: "rain-heavy",
        windSpeed: 2,
        precipitation: {type: "rain", intensity: 0.8},
        darknessPenalty: 0.12
    },
    heavyRainSleet: {
        id: "heavyRainSleet",
        icon: "fas fa-cloud-showers-heavy",
        color: "#5589ab",
        isStrange: false,
        calendariaId: "ncw-heavy-rain-sleet",
        miniCalendarId: "heavyRain",
        sceneEffects: ["heavyRain", "rainStorm", "rain"],
        hudEffect: "sleet",
        windSpeed: 3,
        precipitation: {type: "sleet", intensity: 0.85},
        darknessPenalty: 0.15
    },
    radioactiveWindstorm: {
        id: "radioactiveWindstorm",
        icon: "fas fa-radiation",
        color: "#b7e43c",
        isStrange: true,
        calendariaId: "ncw-radioactive-windstorm",
        miniCalendarId: "sandstorm",
        sceneEffects: ["sandstorm", "leaves"],
        hudEffect: "miasma",
        windSpeed: 4,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.2
    },
    ashStorm: {
        id: "ashStorm",
        icon: "fas fa-smog",
        color: "#7a6658",
        isStrange: true,
        calendariaId: "ncw-ash-storm",
        miniCalendarId: "sandstorm",
        sceneEffects: ["sandstorm", "leaves"],
        hudEffect: "ashfall",
        windSpeed: 3,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.25
    },
    flooding: {
        id: "flooding",
        icon: "fas fa-water",
        color: "#2b6f9e",
        isStrange: true,
        calendariaId: "ncw-flooding",
        miniCalendarId: "heavyRain",
        sceneEffects: ["heavyRain", "rain"],
        hudEffect: "rain-heavy",
        windSpeed: 2,
        precipitation: {type: "rain", intensity: 0.9},
        darknessPenalty: 0.1
    },
    bloodRain: {
        id: "bloodRain",
        icon: "fas fa-tint",
        color: "#c1292e",
        isStrange: true,
        calendariaId: "ncw-blood-rain",
        miniCalendarId: "rain",
        sceneEffects: ["rain", "rainStorm"],
        hudEffect: "rain-blood",
        windSpeed: 2,
        precipitation: {type: "rain", intensity: 0.7},
        darknessPenalty: 0.15
    },
    acidRain: {
        id: "acidRain",
        icon: "fas fa-flask",
        color: "#6ad13a",
        isStrange: true,
        calendariaId: "ncw-acid-rain",
        miniCalendarId: "rain",
        sceneEffects: ["rain", "rainStorm"],
        hudEffect: "rain-acid",
        windSpeed: 2,
        precipitation: {type: "rain", intensity: 0.7},
        darknessPenalty: 0.12
    },
    deadlyThunderstorm: {
        id: "deadlyThunderstorm",
        icon: "fas fa-bolt",
        color: "#ffd166",
        isStrange: true,
        calendariaId: "ncw-deadly-thunderstorm",
        miniCalendarId: "rainStorm",
        sceneEffects: ["rainStorm", "heavyRain", "rain"],
        hudEffect: "lightning",
        windSpeed: 4,
        precipitation: {type: "rain", intensity: 0.95},
        darknessPenalty: 0.25
    },
    inversionSmog: {
        id: "inversionSmog",
        icon: "fas fa-biohazard",
        color: "#a89f4e",
        isStrange: true,
        calendariaId: "ncw-inversion-smog",
        miniCalendarId: "fog",
        sceneEffects: ["fog", "clouds"],
        hudEffect: "smoke",
        windSpeed: 0,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.3
    },
    coldSnap: {
        id: "coldSnap",
        icon: "fas fa-icicles",
        color: "#7dd3fc",
        isStrange: true,
        calendariaId: "ncw-cold-snap",
        miniCalendarId: "lightSnow",
        sceneEffects: ["snow"],
        hudEffect: "ice",
        windSpeed: 2,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.08
    },
    heatWave: {
        id: "heatWave",
        icon: "fas fa-temperature-high",
        color: "#ff5a36",
        isStrange: true,
        calendariaId: "ncw-heat-wave",
        miniCalendarId: "heatWave",
        sceneEffects: ["heatWave"],
        hudEffect: "haze",
        windSpeed: 1,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: -0.05
    },
    dustStorm: {
        id: "dustStorm",
        icon: "fas fa-wind",
        color: "#c68b59",
        isStrange: true,
        calendariaId: "ncw-dust-storm",
        miniCalendarId: "sandstorm",
        sceneEffects: ["sandstorm", "leaves"],
        hudEffect: "sand",
        windSpeed: 4,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.2
    },
    blackout: {
        id: "blackout",
        icon: "fas fa-power-off",
        color: "#3d405b",
        isStrange: true,
        calendariaId: "ncw-blackout",
        miniCalendarId: "clouds",
        sceneEffects: ["clouds"],
        hudEffect: "nullstatic",
        windSpeed: 1,
        precipitation: {type: null, intensity: 0},
        darknessPenalty: 0.35
    }
};

export const ALL_CONDITION_IDS = Object.keys(CONDITION_META);
export const STANDARD_CONDITION_IDS = ALL_CONDITION_IDS.filter((id) => !CONDITION_META[id].isStrange);
export const STRANGE_CONDITION_IDS = ALL_CONDITION_IDS.filter((id) => CONDITION_META[id].isStrange);
