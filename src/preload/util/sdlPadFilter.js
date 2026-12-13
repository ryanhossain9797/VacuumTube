/*
decides which gamepads to read, the same way sdl decides which controllers a game gets
the hints are read by the main process (src/sdl-controller-hints.js), with vendor/product pairs packed the way sdl packs them: (vendor << 16) | product
*/

const steamVirtualGamepad = 0x28de11ff; //vendor 28de (valve), product 11ff

//chromium ends gamepad.id with the vendor and product, like "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)"
function gamepadVidPid(id) {
    const match = id.match(/Vendor: ([0-9a-f]{4}) Product: ([0-9a-f]{4})\)$/i)
    if (!match) return null;

    return ((parseInt(match[1], 16) << 16) | parseInt(match[2], 16)) >>> 0;
}

//the controller's own name, without what chromium adds to the end of gamepad.id
function gamepadName(id) {
    return id.replace(/\s*\((?:STANDARD GAMEPAD )?Vendor: [0-9a-f]{4} Product: [0-9a-f]{4}\)$|\s*\(XInput STANDARD GAMEPAD\)$/i, '') || id;
}

function formatVidPid(vidPid) {
    return (vidPid >>> 16).toString(16).padStart(4, '0') + ':' + (vidPid & 0xffff).toString(16).padStart(4, '0');
}

//returns why sdl would skip a gamepad ('steam_virtual', 'not_allowed' or 'ignored'), or null when it's read
function createPadFilter(hints) {
    const allowed = new Set(hints.allowed)
    const ignored = new Set(hints.ignored)

    return function skipReason(gamepad) {
        const vidPid = gamepadVidPid(gamepad.id)
        if (vidPid === null) return null; //no ids to go by (e.g. xinput on windows), so sdl's lists can't apply

        if (vidPid === steamVirtualGamepad) return hints.allowSteamVirtual ? null : 'steam_virtual';
        if (allowed.size > 0) return allowed.has(vidPid) ? null : 'not_allowed';
        return ignored.has(vidPid) ? 'ignored' : null;
    }
}

module.exports = {
    createPadFilter,
    gamepadVidPid,
    gamepadName,
    formatVidPid
}
