/**
 * Pure Night City Weather rules engine (Night City Weather DLC, Cyberpunk RED).
 * Zero Foundry VTT globals required so it can be unit-tested directly under Node.
 */

export const SEASON_TABLES = {
    winter: {
        id: "winter",
        months: [12, 1, 2],
        calendariaSeasons: ["Winter"],
        temperatures: [
            {band: "cold", tempF: 35, tempC: 2},
            {band: "cold", tempF: 40, tempC: 4},
            {band: "cold", tempF: 40, tempC: 4},
            {band: "cool", tempF: 50, tempC: 10},
            {band: "cool", tempF: 50, tempC: 10},
            {band: "cool", tempF: 60, tempC: 15}
        ],
        conditions: ["clear", "lightRainSleet", "overcast", "overcast", "heavyRainSleet", "strange"]
    },
    spring: {
        id: "spring",
        months: [3, 4, 5],
        calendariaSeasons: ["Spring"],
        temperatures: [
            {band: "cold", tempF: 40, tempC: 4},
            {band: "cool", tempF: 50, tempC: 10},
            {band: "cool", tempF: 50, tempC: 10},
            {band: "cool", tempF: 50, tempC: 10},
            {band: "warm", tempF: 60, tempC: 15},
            {band: "warm", tempF: 70, tempC: 21}
        ],
        conditions: ["clear", "lightRain", "overcast", "lightRain", "heavyRain", "strange"]
    },
    summer: {
        id: "summer",
        months: [6, 7, 8],
        calendariaSeasons: ["Summer"],
        temperatures: [
            {band: "warm", tempF: 60, tempC: 15},
            {band: "warm", tempF: 70, tempC: 21},
            {band: "warm", tempF: 70, tempC: 21},
            {band: "hot", tempF: 80, tempC: 27},
            {band: "hot", tempF: 80, tempC: 27},
            {band: "hot", tempF: 90, tempC: 32}
        ],
        conditions: ["lightRain", "clear", "overcast", "overcast", "clear", "strange"]
    },
    autumn: {
        id: "autumn",
        months: [9, 10, 11],
        calendariaSeasons: ["Autumn", "Fall"],
        temperatures: [
            {band: "cool", tempF: 40, tempC: 4},
            {band: "warm", tempF: 60, tempC: 15},
            {band: "warm", tempF: 60, tempC: 15},
            {band: "warm", tempF: 60, tempC: 15},
            {band: "warm", tempF: 70, tempC: 21},
            {band: "hot", tempF: 80, tempC: 27}
        ],
        conditions: ["lightRainSleet", "clear", "overcast", "overcast", "clear", "strange"]
    }
};

export const STRANGE_TABLE = [
    {id: "radioactiveWindstorm", durationUnit: "minutes", durationMultiplier: 10},
    {id: "ashStorm", durationUnit: "minutes", durationMultiplier: 10},
    {id: "flooding", durationUnit: "days", durationMultiplier: 1},
    {id: "bloodRain", durationUnit: "hours", durationMultiplier: 1},
    {id: "acidRain", durationUnit: "hours", durationMultiplier: 1},
    {id: "deadlyThunderstorm", durationUnit: "minutes", durationMultiplier: 10},
    {id: "inversionSmog", durationUnit: "days", durationMultiplier: 1},
    {id: "coldSnapOrHeatWave", durationUnit: "days", durationMultiplier: 1},
    {id: "dustStorm", durationUnit: "minutes", durationMultiplier: 10},
    {id: "blackout", durationUnit: "days", durationMultiplier: 1}
];

const TEMP_OVERRIDES = {
    coldSnap: {band: "cold", tempF: 23, tempC: -5},
    heatWave: {band: "hot", tempF: 108, tempC: 42}
};

/**
 * Roll 1..sides using an injectable RNG returning [0, 1).
 * @param {number} sides
 * @param {() => number} rng
 * @returns {number}
 */
export function rollDie(sides, rng = Math.random) {
    return Math.floor(rng() * sides) + 1;
}

/**
 * Convert Celsius to Fahrenheit (rounded).
 * @param {number} tempC
 * @returns {number}
 */
export function cToF(tempC) {
    return Math.round((tempC * 9) / 5 + 32);
}

/**
 * Convert Fahrenheit to Celsius (rounded).
 * @param {number} tempF
 * @returns {number}
 */
export function fToC(tempF) {
    return Math.round(((tempF - 32) * 5) / 9);
}

/**
 * Format temperature in the requested unit.
 * @param {number} tempC
 * @param {number} tempF
 * @param {"celsius"|"fahrenheit"|"both"} unit
 * @returns {string}
 */
export function formatTemperature(tempC, tempF, unit = "celsius") {
    if (unit === "fahrenheit") return `${tempF}°F`;
    if (unit === "both") return `${tempC}°C / ${tempF}°F`;
    return `${tempC}°C`;
}

/**
 * Resolve 1-based month number (1..12) to Night City season ID.
 * Falls back to "spring" if out of range.
 * @param {number} month
 * @returns {"winter"|"spring"|"summer"|"autumn"}
 */
export function getSeasonForMonth(month) {
    const m = Number(month);
    if (m === 12 || m === 1 || m === 2) return "winter";
    if (m >= 3 && m <= 5) return "spring";
    if (m >= 6 && m <= 8) return "summer";
    if (m >= 9 && m <= 11) return "autumn";
    return "spring";
}

/**
 * Roll a single Strange Weather entry from the 1d10 table.
 * @param {object} [options]
 * @param {"cold"|"cool"|"warm"|"hot"} [options.tempBand="warm"]
 * @param {() => number} [options.rng=Math.random]
 * @param {number} [options.forcedRoll] - Optional 1..10 override
 * @returns {object}
 */
export function rollStrangeWeather({tempBand = "warm", rng = Math.random, forcedRoll} = {}) {
    const strangeRoll = forcedRoll >= 1 && forcedRoll <= 10 ? forcedRoll : rollDie(10, rng);
    const entry = STRANGE_TABLE[strangeRoll - 1];
    const durationDie = rollDie(6, rng);
    const durationValue = durationDie * entry.durationMultiplier;

    let conditionId = entry.id;
    let temperatureOverride = null;
    if (entry.id === "coldSnapOrHeatWave") {
        const isCold = tempBand === "cold" || tempBand === "cool";
        conditionId = isCold ? "coldSnap" : "heatWave";
        temperatureOverride = TEMP_OVERRIDES[conditionId];
    }

    const extras = {};
    if (conditionId === "bloodRain") {
        const bloodRoll = rollDie(6, rng);
        extras.bloodRainRoll = bloodRoll;
        extras.bloodRainMode = bloodRoll <= 3 ? "acid" : "biotoxin";
    } else if (conditionId === "radioactiveWindstorm") {
        extras.burstRounds = rollDie(6, rng);
    } else if (conditionId === "blackout") {
        extras.blocks = rollDie(10, rng);
    }

    return {
        conditionId,
        strangeRoll,
        durationDie,
        durationValue,
        durationUnit: entry.durationUnit,
        temperatureOverride,
        extras
    };
}

/**
 * Roll a secondary non-strange condition (optional DLC sidebox rule).
 * @param {string} seasonId
 * @param {() => number} [rng=Math.random]
 * @returns {string}
 */
export function rollSecondaryCondition(seasonId, rng = Math.random) {
    const table = SEASON_TABLES[seasonId] ?? SEASON_TABLES.spring;
    const r = rollDie(5, rng);
    return table.conditions[r - 1];
}

/**
 * Generate a complete Night City weather record for the given month or season.
 * @param {object} [options]
 * @param {number} [options.month] - 1-based month (1..12)
 * @param {"winter"|"spring"|"summer"|"autumn"} [options.season]
 * @param {boolean} [options.rollSecondary=false] - Roll a secondary normal condition during strange weather
 * @param {boolean} [options.forceStrange=false] - Force condition roll = 6
 * @param {number} [options.forcedStrangeRoll] - Force specific 1..10 strange weather roll
 * @param {() => number} [options.rng=Math.random]
 * @param {number} [options.timestamp=Date.now()]
 * @returns {object}
 */
export function rollWeather({
                                month,
                                season,
                                rollSecondary = false,
                                forceStrange = false,
                                forcedStrangeRoll,
                                rng = Math.random,
                                timestamp = Date.now()
                            } = {}) {
    const seasonId = SEASON_TABLES[season] ? season : getSeasonForMonth(month ?? 1);
    const table = SEASON_TABLES[seasonId];

    const tempRoll = rollDie(6, rng);
    const baseTemp = table.temperatures[tempRoll - 1];
    const conditionRoll = forceStrange || forcedStrangeRoll ? 6 : rollDie(6, rng);
    const rolledCondition = table.conditions[conditionRoll - 1];

    let conditionId = rolledCondition;
    let temp = {...baseTemp};
    let isStrange = false;
    let strangeRoll = null;
    let duration = null;
    let extras = {};
    let secondaryConditionId = null;

    if (rolledCondition === "strange") {
        isStrange = true;
        const strange = rollStrangeWeather({
            tempBand: baseTemp.band,
            rng,
            forcedRoll: forcedStrangeRoll
        });
        conditionId = strange.conditionId;
        strangeRoll = strange.strangeRoll;
        duration = {
            die: strange.durationDie,
            value: strange.durationValue,
            unit: strange.durationUnit
        };
        extras = strange.extras;
        if (strange.temperatureOverride) {
            temp = {...strange.temperatureOverride};
        }
        if (rollSecondary) {
            secondaryConditionId = rollSecondaryCondition(seasonId, rng);
        }
    }

    return {
        seasonId,
        month: month ?? table.months[0],
        conditionId,
        isStrange,
        tempBand: temp.band,
        tempC: temp.tempC,
        tempF: temp.tempF,
        tempOverridden: Boolean(isStrange && (conditionId === "coldSnap" || conditionId === "heatWave")),
        rolls: {
            temp: tempRoll,
            condition: conditionRoll,
            strange: strangeRoll
        },
        duration,
        extras,
        secondaryConditionId,
        timestamp
    };
}

/**
 * Build a weather record for a manually selected condition.
 * @param {string} conditionId
 * @param {object} [options]
 * @param {number} [options.month]
 * @param {"winter"|"spring"|"summer"|"autumn"} [options.season]
 * @param {number} [options.tempC]
 * @param {() => number} [options.rng=Math.random]
 * @param {number} [options.timestamp=Date.now()]
 * @returns {object}
 */
export function buildManualWeather(conditionId, {
    month,
    season,
    tempC,
    rng = Math.random,
    timestamp = Date.now()
} = {}) {
    const seasonId = SEASON_TABLES[season] ? season : getSeasonForMonth(month ?? 1);
    const table = SEASON_TABLES[seasonId];
    const tempRoll = rollDie(6, rng);
    let temp = {...table.temperatures[tempRoll - 1]};

    if (conditionId === "coldSnap") {
        temp = {...TEMP_OVERRIDES.coldSnap};
    } else if (conditionId === "heatWave") {
        temp = {...TEMP_OVERRIDES.heatWave};
    }

    if (typeof tempC === "number" && Number.isFinite(tempC)) {
        const roundedC = Math.round(tempC);
        temp = {
            band: roundedC <= 4 ? "cold" : roundedC <= 12 ? "cool" : roundedC <= 24 ? "warm" : "hot",
            tempC: roundedC,
            tempF: cToF(roundedC)
        };
    }

    const strangeEntry = STRANGE_TABLE.find((entry) => entry.id === conditionId);
    const isStrange = Boolean(strangeEntry || conditionId === "coldSnap" || conditionId === "heatWave");
    let duration = null;
    const extras = {};

    if (isStrange) {
        const entry = strangeEntry ?? STRANGE_TABLE.find((item) => item.id === "coldSnapOrHeatWave");
        const die = rollDie(6, rng);
        duration = {die, value: die * entry.durationMultiplier, unit: entry.durationUnit};
        if (conditionId === "bloodRain") {
            const bloodRoll = rollDie(6, rng);
            extras.bloodRainRoll = bloodRoll;
            extras.bloodRainMode = bloodRoll <= 3 ? "acid" : "biotoxin";
        } else if (conditionId === "radioactiveWindstorm") {
            extras.burstRounds = rollDie(6, rng);
        } else if (conditionId === "blackout") {
            extras.blocks = rollDie(10, rng);
        }
    }

    return {
        seasonId,
        month: month ?? table.months[0],
        conditionId,
        isStrange,
        tempBand: temp.band,
        tempC: temp.tempC,
        tempF: temp.tempF,
        tempOverridden: conditionId === "coldSnap" || conditionId === "heatWave",
        rolls: {temp: null, condition: null, strange: null},
        duration,
        extras,
        secondaryConditionId: null,
        manual: true,
        timestamp
    };
}

/**
 * Compute per-season Calendaria probability weights matching the exact 1d6/1d10 tables.
 * Each normal condition has weight 10 per 1d6 face (total 50), and Strange slot (10)
 * is distributed 1 each across the 10 Strange Weather outcomes (coldSnap/heatWave split by season).
 * @param {object} conditionMeta - CONDITION_META map
 * @returns {object} Map of seasonName -> { temperatures: { min, max }, presets: { [id]: { id, chance } } }
 */
export function buildCalendariaSeasonOverrides(conditionMeta) {
    const overrides = {};

    for (const table of Object.values(SEASON_TABLES)) {
        const weights = {};
        const addWeight = (condId, amount) => {
            const key = conditionMeta[condId]?.calendariaId;
            if (!key) return;
            weights[key] = (weights[key] ?? 0) + amount;
        };

        for (const cond of table.conditions) {
            if (cond !== "strange") {
                addWeight(cond, 10);
            } else {
                for (const strange of STRANGE_TABLE) {
                    if (strange.id === "coldSnapOrHeatWave") {
                        const coldCount = table.temperatures.filter((t) => t.band === "cold" || t.band === "cool").length;
                        const warmCount = table.temperatures.length - coldCount;
                        if (coldCount > 0) addWeight("coldSnap", Math.round((coldCount / 6) * 100) / 100);
                        if (warmCount > 0) addWeight("heatWave", Math.round((warmCount / 6) * 100) / 100);
                    } else {
                        addWeight(strange.id, 1);
                    }
                }
            }
        }

        const temps = table.temperatures.map((t) => t.tempC);
        const min = Math.min(...temps);
        const max = Math.max(...temps);
        const presets = {};
        for (const [id, chance] of Object.entries(weights)) {
            presets[id] = {id, chance};
        }

        for (const seasonName of table.calendariaSeasons) {
            overrides[seasonName] = {
                temperatures: {min, max},
                presets
            };
        }
    }

    return overrides;
}

/**
 * Build a 19-hex Night City custom biome map compatible with Mini Calendar (wgtgm-mini-calendar).
 * Matches Mini Calendar's exact neighbor topology (hex IDs 0..18).
 * @returns {{ hexMap: object, biomeConfig: object }}
 */
export function buildMiniCalendarNightCityBiome() {
    const hexMap = {
        0: {type: "clouds", label: "Overcast", icon: "fas fa-cloud", neighbors: [1, 2, 3, 4, 5, 6]},
        1: {type: "partlyCloudy", label: "Smoggy Haze", icon: "fas fa-smog", neighbors: [7, 8, 2, 0, 6, 18]},
        2: {type: "none", label: "Clear", icon: "fas fa-sun", neighbors: [8, 9, 10, 3, 0, 1]},
        3: {type: "lightRain", label: "Light Rain", icon: "fas fa-cloud-rain", neighbors: [0, 2, 10, 11, 12, 4]},
        4: {
            type: "lightRain",
            label: "Light Rain / Sleet",
            icon: "fas fa-cloud-rain",
            neighbors: [0, 3, 12, 13, 14, 5]
        },
        5: {type: "fog", label: "Inversion Smog", icon: "fas fa-biohazard", neighbors: [6, 0, 4, 14, 15, 16]},
        6: {type: "none", label: "Clear", icon: "fas fa-sun", neighbors: [18, 1, 0, 5, 16, 17]},
        7: {type: "none", label: "Clear", icon: "fas fa-sun", neighbors: [7, 7, 8, 1, 18, 7]},
        8: {type: "heatWave", label: "Heat Wave", icon: "fas fa-temperature-high", neighbors: [7, 8, 9, 2, 1, 7]},
        9: {type: "heatWave", label: "Hot Overcast", icon: "fas fa-sun-haze", neighbors: [8, 9, 10, 10, 2, 8]},
        10: {type: "rain", label: "Acid Rain", icon: "fas fa-flask", neighbors: [9, 9, 10, 11, 3, 2]},
        11: {
            type: "heavyRain",
            label: "Heavy Rain",
            icon: "fas fa-cloud-showers-heavy",
            neighbors: [3, 10, 11, 12, 12, 3]
        },
        12: {type: "rainStorm", label: "Deadly Thunderstorm", icon: "fas fa-bolt", neighbors: [3, 11, 11, 12, 13, 4]},
        13: {type: "heavyRain", label: "Flooding", icon: "fas fa-water", neighbors: [4, 12, 12, 13, 14, 14]},
        14: {type: "rain", label: "Blood Rain", icon: "fas fa-tint", neighbors: [5, 4, 13, 13, 14, 15]},
        15: {type: "sandstorm", label: "Ash Storm", icon: "fas fa-smog", neighbors: [16, 5, 14, 14, 15, 15]},
        16: {type: "sandstorm", label: "Dust Storm", icon: "fas fa-wind", neighbors: [17, 6, 5, 15, 15, 16]},
        17: {
            type: "sandstorm",
            label: "Radioactive Wind",
            icon: "fas fa-radiation",
            neighbors: [18, 18, 6, 16, 16, 17]
        },
        18: {type: "clouds", label: "Blackout", icon: "fas fa-power-off", neighbors: [7, 7, 1, 6, 17, 18]}
    };

    const biomeConfig = {
        tempOffset: 4,
        seasons: {
            Winter: [3, 4, 5, 0, 6, 6],
            Spring: [0, 2, 3, 4, 5, 6],
            Summer: [0, 1, 2, 6, 6, 5],
            Autumn: [0, 2, 3, 5, 6, 6]
        }
    };

    return {hexMap, biomeConfig};
}

/**
 * Resolve plural category using Intl.PluralRules without language-specific branches.
 * @param {number} value
 * @param {string} lang
 * @returns {"zero"|"one"|"two"|"few"|"many"|"other"}
 */
export function getPluralCategory(value, lang = "en") {
    try {
        return new Intl.PluralRules(lang).select(value);
    } catch {
        return value === 1 ? "one" : "other";
    }
}
