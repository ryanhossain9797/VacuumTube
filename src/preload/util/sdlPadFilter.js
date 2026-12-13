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

function createPadFilter(hints) {
    const allowed = new Set(hints.allowed)
    const ignored = new Set(hints.ignored)

    return function shouldIgnore(gamepad) {
        const vidPid = gamepadVidPid(gamepad.id)
        if (vidPid === null) return false; //no ids to go by (e.g. xinput on windows), so sdl's lists can't apply

        if (vidPid === steamVirtualGamepad) return !hints.allowSteamVirtual;
        if (allowed.size > 0) return !allowed.has(vidPid);
        return ignored.has(vidPid);
    }
}

module.exports = {
    createPadFilter,
    gamepadVidPid
}
