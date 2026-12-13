const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const { createPadFilter, parseVidPidList, loadVidPidList, gamepadKey, hintEnabled } = require('../src/preload/util/sdlPadFilter.js')

const steamVirtual = { id: 'Steam Virtual Gamepad (STANDARD GAMEPAD Vendor: 28de Product: 11ff)' }
const deckBuiltIn = { id: 'Steam Deck (Vendor: 28de Product: 1205)' }
const xboxPad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)' }
const dualSense = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' }
const xinputPad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)' }

test('parses sdl vid/pid lists like sdl', () => {
    assert.deepEqual([...parseVidPidList('0x28de/0x11ff,0x045e/0x028E')], ['28de:11ff', '045e:028e'])
    assert.deepEqual([...parseVidPidList('')], [])
    assert.deepEqual([...parseVidPidList('nonsense')], [])
    assert.deepEqual([...parseVidPidList('0x1234/0x5678,0x9abc')], ['1234:5678']) //unpaired number is dropped
    assert.deepEqual([...parseVidPidList('0x12345/0x1')], ['2345:0001']) //cut to 16 bits
})

test('reads lists from a file when they start with @', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vacuumtube-sdl-'))
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

    const file = path.join(dir, 'ignore.txt')
    fs.writeFileSync(file, '0x0001/0x0002\n0x0003/0x0004')

    assert.deepEqual([...loadVidPidList('@' + file)], ['0001:0002', '0003:0004'])
    assert.deepEqual([...loadVidPidList('@' + path.join(dir, 'missing.txt'))], [])
    assert.deepEqual([...loadVidPidList(undefined)], [])
})

test('reads vendor and product from chromium gamepad ids', () => {
    assert.equal(gamepadKey(steamVirtual.id), '28de:11ff')
    assert.equal(gamepadKey(deckBuiltIn.id), '28de:1205')
    assert.equal(gamepadKey(xinputPad.id), null)
})

test('reads sdl hint booleans', () => {
    assert.equal(hintEnabled(undefined), false)
    assert.equal(hintEnabled(''), false)
    assert.equal(hintEnabled('0'), false)
    assert.equal(hintEnabled('FALSE'), false)
    assert.equal(hintEnabled('1'), true)
    assert.equal(hintEnabled('true'), true)
})

test('without steam, every pad but steam virtual pads is read', () => {
    const shouldIgnore = createPadFilter({})

    assert.equal(shouldIgnore(xboxPad), false)
    assert.equal(shouldIgnore(deckBuiltIn), false)
    assert.equal(shouldIgnore(xinputPad), false)
    assert.equal(shouldIgnore(steamVirtual), true) //steam running in the background must not double presses
})

test('under steam input, every virtual pad is read and the physical pads steam manages are not', () => {
    const shouldIgnore = createPadFilter({
        SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
        SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x28de/0x1205,0x045e/0x0b13'
    })

    assert.equal(shouldIgnore(steamVirtual), false)
    assert.equal(shouldIgnore(deckBuiltIn), true)
    assert.equal(shouldIgnore(xboxPad), true)
    assert.equal(shouldIgnore(dualSense), false) //not managed by steam input, so read directly
})

test('the except list skips every pad not on it, but not steam virtual pads', () => {
    const shouldIgnore = createPadFilter({
        SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
        SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x054c/0x0ce6,0x045e/0x0b13',
        SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT: '0x054c/0x0ce6'
    })

    assert.equal(shouldIgnore(dualSense), false) //the except list wins over the ignore list
    assert.equal(shouldIgnore(xboxPad), true)
    assert.equal(shouldIgnore(deckBuiltIn), true)
    assert.equal(shouldIgnore(steamVirtual), false)
    assert.equal(shouldIgnore(xinputPad), false)
})
