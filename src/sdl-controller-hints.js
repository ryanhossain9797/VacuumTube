//reads the env vars steam uses to tell sdl games which controllers to use, so the controller support can do the same

const fs = require('fs')

function readControllerHints(env = process.env) {
    return {
        allowSteamVirtual: hintEnabled(env.SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD),
        allowed: loadVidPidList(env.SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT),
        ignored: loadVidPidList(env.SDL_GAMECONTROLLER_IGNORE_DEVICES)
    };
}

function describeHints(hints) {
    return `virtual pads ${hints.allowSteamVirtual ? 'on' : 'off'}, ${hints.ignored.length} ignored, ${hints.allowed.length} allowed`;
}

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

//same as sdl: every "0x" starts a number, they pair up as vendor then product, and each is cut to 16 bits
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
