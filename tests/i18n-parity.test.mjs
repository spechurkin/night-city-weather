import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function flatten(obj, prefix = "") {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === "object" && !Array.isArray(v)) {
            Object.assign(out, flatten(v, key));
        } else {
            out[key] = String(v);
        }
    }
    return out;
}

function placeholders(str) {
    return [...str.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

test("en.json and ru.json have matching keys (ignoring CLDR plural extras) and matching placeholders", () => {
    const en = flatten(JSON.parse(fs.readFileSync(path.join(root, "lang/en.json"), "utf8")));
    const ru = flatten(JSON.parse(fs.readFileSync(path.join(root, "lang/ru.json"), "utf8")));

    const isPluralExtra = (key) => /^NCW\.Units\.[^.]+\.(few|many|zero|two)$/.test(key);

    const enCoreKeys = Object.keys(en).filter((k) => !isPluralExtra(k)).sort();
    const ruCoreKeys = Object.keys(ru).filter((k) => !isPluralExtra(k)).sort();

    assert.deepEqual(ruCoreKeys, enCoreKeys, "Locale key sets differ between en.json and ru.json");

    for (const key of enCoreKeys) {
        assert.deepEqual(
            placeholders(ru[key]),
            placeholders(en[key]),
            `Placeholder mismatch for key ${key}`
        );
    }

    for (const [key, value] of Object.entries(ru)) {
        if (isPluralExtra(key)) {
            assert.deepEqual(placeholders(value), ["count"], `Plural key ${key} must use {count}`);
        }
    }
});
