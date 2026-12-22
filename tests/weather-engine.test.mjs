import test from "node:test";
import assert from "node:assert/strict";
import {ALL_CONDITION_IDS, CONDITION_META} from "../scripts/constants.js";
import {
    buildCalendariaSeasonOverrides,
    buildManualWeather,
    buildMiniCalendarNightCityBiome,
    cToF,
    formatTemperature,
    fToC,
    getPluralCategory,
    getSeasonForMonth,
    rollStrangeWeather,
    rollWeather,
    SEASON_TABLES,
    STRANGE_TABLE
} from "../scripts/weather-engine.js";

function makeRng(values) {
    let i = 0;
    return () => {
        const val = values[i % values.length];
        i += 1;
        return val;
    };
}

test("getSeasonForMonth maps all 12 months accurately", () => {
    assert.equal(getSeasonForMonth(12), "winter");
    assert.equal(getSeasonForMonth(1), "winter");
    assert.equal(getSeasonForMonth(2), "winter");
    assert.equal(getSeasonForMonth(3), "spring");
    assert.equal(getSeasonForMonth(4), "spring");
    assert.equal(getSeasonForMonth(5), "spring");
    assert.equal(getSeasonForMonth(6), "summer");
    assert.equal(getSeasonForMonth(7), "summer");
    assert.equal(getSeasonForMonth(8), "summer");
    assert.equal(getSeasonForMonth(9), "autumn");
    assert.equal(getSeasonForMonth(10), "autumn");
    assert.equal(getSeasonForMonth(11), "autumn");
});

test("seasonal tables match Night City Weather DLC dimensions and valid IDs", () => {
    for (const table of Object.values(SEASON_TABLES)) {
        assert.equal(table.temperatures.length, 6);
        assert.equal(table.conditions.length, 6);
        assert.equal(table.conditions[5], "strange");
        for (const cond of table.conditions) {
            if (cond !== "strange") {
                assert.ok(CONDITION_META[cond], `Missing CONDITION_META for ${cond}`);
            }
        }
    }
    assert.equal(STRANGE_TABLE.length, 10);
});

test("rollWeather returns exact normal roll deterministically", () => {
    // Winter: temp roll=1 (Cold 35°F/2°C), cond roll=2 (lightRainSleet)
    const rng = makeRng([0.0, 0.2]);
    const weather = rollWeather({month: 1, rng, timestamp: 1000});
    assert.equal(weather.seasonId, "winter");
    assert.equal(weather.tempBand, "cold");
    assert.equal(weather.tempC, 2);
    assert.equal(weather.tempF, 35);
    assert.equal(weather.conditionId, "lightRainSleet");
    assert.equal(weather.isStrange, false);
    assert.equal(weather.duration, null);
    assert.equal(weather.tempOverridden, false);
});

test("rollWeather triggers coldSnap override when base temp is cool/cold", () => {
    // Winter: temp roll=4 (cool), cond roll=6 (strange), strange roll=8 (coldSnapOrHeatWave), duration=3 days
    const rng = makeRng([0.55, 0.99, 0.75, 0.4]);
    const weather = rollWeather({month: 12, rng, timestamp: 2000});
    assert.equal(weather.isStrange, true);
    assert.equal(weather.conditionId, "coldSnap");
    assert.equal(weather.tempOverridden, true);
    assert.equal(weather.tempC, -5);
    assert.deepEqual(weather.duration, {die: 3, value: 3, unit: "days"});
});

test("rollWeather triggers heatWave override when base temp is warm/hot", () => {
    // Summer: temp roll=5 (hot), cond roll=6 (strange), strange roll=8, duration=2 days
    const rng = makeRng([0.75, 0.99, 0.75, 0.2]);
    const weather = rollWeather({month: 7, rng, timestamp: 3000});
    assert.equal(weather.isStrange, true);
    assert.equal(weather.conditionId, "heatWave");
    assert.equal(weather.tempOverridden, true);
    assert.equal(weather.tempC, 42);
    assert.deepEqual(weather.duration, {die: 2, value: 2, unit: "days"});
});

test("rollStrangeWeather handles bloodRain, radioactiveWindstorm, and blackout extras", () => {
    // Blood rain (roll=4), duration=2h, bloodRainRoll=5 (biotoxin)
    const blood = rollStrangeWeather({forcedRoll: 4, rng: makeRng([0.2, 0.75])});
    assert.equal(blood.conditionId, "bloodRain");
    assert.equal(blood.durationUnit, "hours");
    assert.equal(blood.durationValue, 2);
    assert.equal(blood.extras.bloodRainMode, "biotoxin");

    // Radioactive windstorm (roll=1), duration=3*10=30m, burstRounds=4
    const rad = rollStrangeWeather({forcedRoll: 1, rng: makeRng([0.4, 0.55])});
    assert.equal(rad.conditionId, "radioactiveWindstorm");
    assert.equal(rad.durationUnit, "minutes");
    assert.equal(rad.durationValue, 30);
    assert.equal(rad.extras.burstRounds, 4);

    // Blackout (roll=10), duration=1d, blocks=10
    const blackout = rollStrangeWeather({forcedRoll: 10, rng: makeRng([0.0, 0.95])});
    assert.equal(blackout.conditionId, "blackout");
    assert.equal(blackout.durationUnit, "days");
    assert.equal(blackout.extras.blocks, 10);
});

test("rollWeather optionally rolls secondary non-strange condition during strange weather", () => {
    // Spring: temp=1, cond=6, strange=5 (acidRain), duration=1h, secondary=3 (overcast)
    const weather = rollWeather({month: 4, rollSecondary: true, rng: makeRng([0.0, 0.99, 0.45, 0.0, 0.45])});
    assert.equal(weather.conditionId, "acidRain");
    assert.equal(weather.secondaryConditionId, "overcast");
});

test("buildManualWeather applies custom temperature and strange metadata", () => {
    const weather = buildManualWeather("acidRain", {month: 6, tempC: 30, rng: makeRng([0.5])});
    assert.equal(weather.conditionId, "acidRain");
    assert.equal(weather.isStrange, true);
    assert.equal(weather.tempC, 30);
    assert.equal(weather.tempF, 86);
    assert.equal(weather.duration.unit, "hours");
    assert.equal(weather.manual, true);
});

test("Calendaria season overrides cover every season and total weight equals 60", () => {
    const overrides = buildCalendariaSeasonOverrides(CONDITION_META);
    for (const seasonName of ["Winter", "Spring", "Summer", "Autumn", "Fall"]) {
        const entry = overrides[seasonName];
        assert.ok(entry, `Missing Calendaria override for ${seasonName}`);
        const total = Object.values(entry.presets).reduce((sum, p) => sum + p.chance, 0);
        assert.ok(Math.abs(total - 60) < 0.05, `Expected ~60 total weight for ${seasonName}, got ${total}`);
    }
});

test("Mini Calendar Night City biome has 19 valid hexes with valid neighbor links", () => {
    const {hexMap, biomeConfig} = buildMiniCalendarNightCityBiome();
    assert.equal(Object.keys(hexMap).length, 19);
    for (let i = 0; i < 19; i += 1) {
        const hex = hexMap[i];
        assert.ok(hex, `Missing hex ${i}`);
        assert.equal(hex.neighbors.length, 6);
        for (const n of hex.neighbors) {
            assert.ok(hexMap[n], `Invalid neighbor ${n} in hex ${i}`);
        }
    }
    assert.deepEqual(Object.keys(biomeConfig.seasons), ["Winter", "Spring", "Summer", "Autumn"]);
});

test("temperature conversion, formatting, and CLDR plural categories work", () => {
    assert.equal(cToF(0), 32);
    assert.equal(fToC(32), 0);
    assert.equal(formatTemperature(15, 59, "celsius"), "15°C");
    assert.equal(formatTemperature(15, 59, "fahrenheit"), "59°F");
    assert.equal(formatTemperature(15, 59, "both"), "15°C / 59°F");
    assert.equal(getPluralCategory(1, "ru"), "one");
    assert.equal(getPluralCategory(2, "ru"), "few");
    assert.equal(getPluralCategory(5, "ru"), "many");
    assert.equal(getPluralCategory(1, "en"), "one");
    assert.equal(getPluralCategory(2, "en"), "other");
});

test("CONDITION_META covers all expected conditions", () => {
    assert.equal(ALL_CONDITION_IDS.length, 17);
    for (const id of ALL_CONDITION_IDS) {
        assert.ok(CONDITION_META[id].icon);
        assert.ok(CONDITION_META[id].color);
        assert.ok(CONDITION_META[id].calendariaId);
        assert.ok(CONDITION_META[id].miniCalendarId);
    }
});
