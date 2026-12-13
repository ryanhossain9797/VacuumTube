/*
decides which gamepads to read the same way sdl does, so we see what a game launched by steam would see

chromium's gamepad api reads every controller directly, so under steam input each press would arrive twice (the physical pad, and steam's virtual copy of it)
steam tells sdl which pads to skip through these env vars:
SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: read steam's virtual pads (28de:11ff), there's one per controller steam input manages
SDL_GAMECONTROLLER_IGNORE_DEVICES: vid/pid pairs to skip, like "0x28de/0x1205,0x045e/0x028e" (or "@/path/to/file" to read the list from a file)
SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT: when set, skip every pad that isn't listed here
*/

const fs = require('fs')

const steamVirtualGamepad = '28de:11ff'

//sdl's hint booleans: unset/empty is the default (false here), "0..." and "false" are false, anything else is true
function hintEnabled(value) {
    return !!value && !value.startsWith('0') && value.toLowerCase() !== 'false';
}

//like sdl: every "0x" starts a hex number, numbers are taken in vendor/product pairs and cut to 16 bits
function parseVidPidList(text) {
    const numbers = text.split('0x').slice(1).map(rest => {
        const digits = rest.match(/^[0-9a-fA-F]*/)[0]
        return digits ? parseInt(digits, 16) & 0xffff : 0
    })

    const pads = new Set()
    for (let i = 0; i + 1 < numbers.length; i += 2) {
        pads.add(padKey(numbers[i], numbers[i + 1]))
    }

    return pads;
}

function loadVidPidList(value) {
    if (!value) return new Set();

    if (value.startsWith('@')) {
        try {
            return parseVidPidList(fs.readFileSync(value.slice(1), 'utf8'))
        } catch {
            return new Set();
        }
    }

    return parseVidPidList(value)
}

function padKey(vendor, product) {
    return vendor.toString(16).padStart(4, '0') + ':' + product.toString(16).padStart(4, '0');
}

//chromium puts the ids in gamepad.id, like "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)"
function gamepadKey(id) {
    const match = id.match(/Vendor: ([0-9a-f]{1,4}) Product: ([0-9a-f]{1,4})/i)
    if (!match) return null;

    return padKey(parseInt(match[1], 16), parseInt(match[2], 16))
}

function createPadFilter(env) {
    const allowSteamVirtual = hintEnabled(env.SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD)
    const allowed = loadVidPidList(env.SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT)
    const ignored = loadVidPidList(env.SDL_GAMECONTROLLER_IGNORE_DEVICES)

    return function shouldIgnore(gamepad) {
        const key = gamepadKey(gamepad.id)
        if (!key) return false; //no ids to go by (e.g. xinput on windows), sdl's lists can't apply

        if (key === steamVirtualGamepad) return !allowSteamVirtual;
        if (allowed.size > 0) return !allowed.has(key);
        return ignored.has(key);
    }
}

module.exports = { createPadFilter, parseVidPidList, loadVidPidList, gamepadKey, hintEnabled }
