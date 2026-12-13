const assert = require('node:assert/strict')
const Module = require('node:module')
const test = require('node:test')

const { readControllerHints } = require('../src/sdl-controller-hints.js')

//how chromium names them on a steam deck with a bluetooth controller, under steam input
const ids = {
    deckBuiltIn: 'Steam Deck (Vendor: 28de Product: 1205)',
    bluetoothPad: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
    steamVirtual0: 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)',
    steamVirtual1: 'Microsoft X-Box 360 pad 1 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)'
}

//what steam sets for a game when steam input manages both controllers
const steamEnv = {
    SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
    SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x28de/0x1205,0x045e/0x0b13'
}

const buttonA = 32768;

function pad(index, id) {
    return {
        index,
        id,
        connected: true,
        axes: [ 0, 0, 0, 0 ],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false }))
    };
}

//loads a fresh controller.js against fake gamepads, with its polling and timers stepped by hand
function loadController(t, env) {
    const originalLoad = Module._load
    Module._load = function (request, ...rest) {
        if (request === 'electron') {
            return {
                ipcRenderer: {
                    on() {},
                    sendSync(channel) {
                        assert.equal(channel, 'get-controller-hints')
                        return readControllerHints(env);
                    }
                }
            };
        }

        return originalLoad.call(this, request, ...rest);
    }

    let frame = null;
    const originalRequestAnimationFrame = global.requestAnimationFrame;
    global.requestAnimationFrame = (callback) => { frame = callback }

    const gamepads = [ null, null, null, null ]
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => gamepads }, configurable: true })

    t.mock.timers.enable({ apis: [ 'setTimeout', 'setInterval' ] })

    t.after(() => {
        Module._load = originalLoad
        global.requestAnimationFrame = originalRequestAnimationFrame;

        if (originalNavigator) {
            Object.defineProperty(globalThis, 'navigator', originalNavigator)
        } else {
            delete globalThis.navigator;
        }
    })

    const modulePath = require.resolve('../src/preload/util/controller.js')
    delete require.cache[modulePath]
    const controller = require(modulePath)

    const events = []
    controller.on('down', (e) => events.push(`down ${e.code}`))
    controller.on('up', (e) => events.push(`up ${e.code}`))

    return { gamepads, events, poll: () => frame(), controller };
}

//presses and lets go of A on each pad in turn, and returns the ones whose presses came through
function padsThatAreRead(gamepads, events, poll) {
    return gamepads.filter(gamepad => gamepad).filter((gamepad) => {
        events.length = 0;

        gamepad.buttons[0].pressed = true;
        poll()
        gamepad.buttons[0].pressed = false;
        poll()

        return events.length > 0;
    }).map(gamepad => gamepad.id);
}

test('under steam input, every virtual pad is read, and not the controllers behind them', (t) => {
    const { gamepads, events, poll } = loadController(t, steamEnv)
    gamepads[0] = pad(0, ids.deckBuiltIn)
    gamepads[1] = pad(1, ids.bluetoothPad)
    gamepads[2] = pad(2, ids.steamVirtual0)
    gamepads[3] = pad(3, ids.steamVirtual1)

    assert.deepEqual(padsThatAreRead(gamepads, events, poll), [ ids.steamVirtual0, ids.steamVirtual1 ])
})

test('under steam input, a press shows up once even though the controller and its virtual pad both see it', (t) => {
    const { gamepads, events, poll } = loadController(t, steamEnv)
    gamepads[0] = pad(0, ids.bluetoothPad)
    gamepads[1] = pad(1, ids.steamVirtual0)

    gamepads[0].buttons[0].pressed = true;
    gamepads[1].buttons[0].pressed = true;
    poll()
    gamepads[0].buttons[0].pressed = false;
    gamepads[1].buttons[0].pressed = false;
    poll()

    assert.deepEqual(events, [ `down ${buttonA}`, `up ${buttonA}` ])
})

test('without steam, the physical controllers are read and steam virtual pads are not', (t) => {
    const { gamepads, events, poll } = loadController(t, {})
    gamepads[0] = pad(0, ids.deckBuiltIn)
    gamepads[1] = pad(1, ids.bluetoothPad)
    gamepads[2] = pad(2, ids.steamVirtual0)

    assert.deepEqual(padsThatAreRead(gamepads, events, poll), [ ids.deckBuiltIn, ids.bluetoothPad ])
})

test('a held button is let go when its controller disconnects', (t) => {
    const { gamepads, events, poll } = loadController(t, steamEnv)
    gamepads[0] = pad(0, ids.steamVirtual0)
    gamepads[0].buttons[0].pressed = true;
    poll()

    gamepads[0] = null;
    poll()
    t.mock.timers.tick(2000) //long enough for button repeat to kick in, if it were still running

    assert.deepEqual(events, [ `down ${buttonA}`, `up ${buttonA}` ])
})

test('a held button is let go when its slot is taken by a controller that is skipped', (t) => {
    const { gamepads, events, poll } = loadController(t, steamEnv)
    gamepads[0] = pad(0, ids.steamVirtual0)
    gamepads[0].buttons[0].pressed = true;
    poll()

    gamepads[0] = pad(0, ids.bluetoothPad) //between two frames, the virtual pad went away and a skipped controller got its slot
    poll()
    t.mock.timers.tick(2000)

    assert.deepEqual(events, [ `down ${buttonA}`, `up ${buttonA}` ])
})

test('reports every controller and whether it is read, for the about page', (t) => {
    const { gamepads, poll, controller } = loadController(t, steamEnv)
    gamepads[0] = pad(0, ids.deckBuiltIn)
    gamepads[2] = pad(2, ids.steamVirtual0)
    poll()

    assert.deepEqual(controller.controllers().pads, [
        { slot: 0, name: 'Steam Deck', vidPid: 0x28de1205, skipped: 'ignored' },
        { slot: 2, name: 'Microsoft X-Box 360 pad 0', vidPid: 0x28de11ff, skipped: null }
    ])
    assert.equal(controller.controllers().hints.allowSteamVirtual, true)
})

test('says when the controllers change, and only then', (t) => {
    const { gamepads, poll, controller } = loadController(t, steamEnv)
    poll() //the first frame is the starting point

    let changes = 0;
    controller.on('controllers-changed', () => changes++)

    gamepads[1] = pad(1, ids.bluetoothPad)
    poll()
    poll()
    gamepads[1] = null;
    poll()

    assert.equal(changes, 2) //connected, then disconnected
})
