//reads the hints sdl uses to decide which controllers a game gets, so the controller support can follow them too (see src/preload/util/sdlPadFilter.js)

//chromium's gamepad api reads every controller directly, so under steam input each press would arrive twice: from the physical controller, and from the virtual one steam input makes for it
//steam tells games which controllers to use through these env vars, which sdl reads:
//SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: use steam's virtual pads (28de:11ff), there's one for each controller steam input manages
//SDL_GAMECONTROLLER_IGNORE_DEVICES: vendor/product pairs to skip, like "0x28de/0x1205,0x045e/0x0b13" (or "@/path/to/file" to read the list from a file)
//SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT: when set, skip every controller that isn't listed here

const fs = require('fs')

function readControllerHints(env = process.env) {
    return {
        allowSteamVirtual: hintEnabled(env.SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD),
        allowed: loadVidPidList(env.SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT),
        ignored: loadVidPidList(env.SDL_GAMECONTROLLER_IGNORE_DEVICES)
    };
}

//a line for the log, like "virtual pads on, 2 ignored, 0 allowed"
function describeHints(hints) {
    return `virtual pads ${hints.allowSteamVirtual ? 'on' : 'off'}, ${hints.ignored.length} ignored, ${hints.allowed.length} allowed`;
}

//sdl's hint booleans: unset or empty is the default (false here), a value starting with 0 or "false" is false, anything else is true
function hintEnabled(value) {
    return !!value && !value.startsWith('0') && value.toLowerCase() !== 'false';
}

function loadVidPidList(value) {
    if (!value) return [];
    if (!value.startsWith('@')) return parseVidPidList(value);

    try {
        return parseVidPidList(fs.readFileSync(value.slice(1), 'utf-8'));
    } catch {
        return []; //sdl goes without the list too when the file can't be read
    }
}

//parsed the way sdl does it: each "0x" starts a hex number that runs until the first non-hex character, and the numbers pair up as vendor then product
//entries are packed the way sdl packs them too, (vendor << 16) | product, with each id cut to 16 bits
function parseVidPidList(text) {
    const numbers = [ ...text.matchAll(/0x([0-9a-fA-F]*)/g) ].map(match => parseInt(match[1].slice(-4) || '0', 16))

    const entries = []
    for (let i = 0; i + 1 < numbers.length; i += 2) {
        entries.push(((numbers[i] << 16) | numbers[i + 1]) >>> 0)
    }

    return entries;
}

module.exports = {
    readControllerHints,
    describeHints,
    hintEnabled,
    loadVidPidList,
    parseVidPidList
}
