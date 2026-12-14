const assert = require('node:assert/strict')
const test = require('node:test')

const { readControllerHints } = require('../src/sdl-controller-hints.js')
const { createPadFilter, gamepadVidPid, gamepadName, formatVidPid } = require('../src/preload/util/sdlPadFilter.js')

const steamVirtual = { id: 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)' }
const deckBuiltIn = { id: 'Steam Deck (Vendor: 28de Product: 1205)' }
const xboxPad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)' }
const dualSense = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' }
const xinputPad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)' }

//goes through the main process side too, so both sides agree on how vendor/product pairs are packed
const filterFor = (env) => createPadFilter(readControllerHints(env))

test('reads vendor and product from the end of chromium gamepad ids', () => {
    assert.equal(gamepadVidPid(steamVirtual.id), 0x28de11ff)
    assert.equal(gamepadVidPid(deckBuiltIn.id), 0x28de1205)
    assert.equal(gamepadVidPid(xinputPad.id), null)
    assert.equal(gamepadVidPid('Pad Vendor: 1234 Product: 5678 (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), 0x045e0b13) //a lookalike in the name isn't used
})

test('shows a controller by its own name and ids', () => {
    assert.equal(gamepadName(xboxPad.id), 'Xbox Wireless Controller')
    assert.equal(gamepadName(deckBuiltIn.id), 'Steam Deck')
    assert.equal(gamepadName(xinputPad.id), 'Xbox 360 Controller')
    assert.equal(gamepadName('(STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), '(STANDARD GAMEPAD Vendor: 045e Product: 0b13)') //nothing left, so the whole id
    assert.equal(formatVidPid(0x045e0b13), '045e:0b13')
    assert.equal(formatVidPid(0x8badf00d), '8bad:f00d')
})

test('without steam, every pad but steam virtual pads is read', () => {
    const skipReason = filterFor({})

    assert.equal(skipReason(xboxPad), null)
    assert.equal(skipReason(deckBuiltIn), null)
    assert.equal(skipReason(xinputPad), null)
    assert.equal(skipReason(steamVirtual), 'steam_virtual') //steam running in the background must not double presses
})

test('under steam input, every virtual pad is read and the physical pads steam manages are not', () => {
    const skipReason = filterFor({
        SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
        SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x28de/0x1205,0x045e/0x0b13'
    })

    assert.equal(skipReason(steamVirtual), null)
    assert.equal(skipReason(deckBuiltIn), 'ignored')
    assert.equal(skipReason(xboxPad), 'ignored')
    assert.equal(skipReason(dualSense), null) //not managed by steam input, so read directly
})

test('the except list skips every pad not on it, but not steam virtual pads', () => {
    const skipReason = filterFor({
        SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
        SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x054c/0x0ce6,0x045e/0x0b13',
        SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT: '0x054c/0x0ce6'
    })

    assert.equal(skipReason(dualSense), null) //the except list wins over the ignore list
    assert.equal(skipReason(xboxPad), 'not_allowed')
    assert.equal(skipReason(deckBuiltIn), 'not_allowed')
    assert.equal(skipReason(steamVirtual), null)
    assert.equal(skipReason(xinputPad), null)
})
