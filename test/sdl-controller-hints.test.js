const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const { readControllerHints, describeHints, hintEnabled, loadVidPidList, parseVidPidList } = require('../src/sdl-controller-hints.js')

const hex = (entries) => entries.map(entry => entry.toString(16).padStart(8, '0'))

test('parses vendor/product lists like sdl', () => {
    assert.deepEqual(hex(parseVidPidList('0x28de/0x11ff,0x045e/0x028E')), [ '28de11ff', '045e028e' ])
    assert.deepEqual(parseVidPidList(''), [])
    assert.deepEqual(parseVidPidList('nonsense'), [])
    assert.deepEqual(hex(parseVidPidList('0x1234/0x5678,0x9abc')), [ '12345678' ]) //an unpaired number is dropped
    assert.deepEqual(hex(parseVidPidList('0x12345/0x1')), [ '23450001' ]) //ids are cut to 16 bits
    assert.deepEqual(hex(parseVidPidList('0x8bad/0xf00d')), [ '8badf00d' ]) //vendors past 0x7fff stay positive
})

test('reads each number to its end before looking for the next "0x", like sdl', () => {
    assert.deepEqual(parseVidPidList('0x10x2'), []) //sdl reads 0x10, then finds no product
    assert.deepEqual(hex(parseVidPidList('0x045e/0x0b130x1')), [ '045eb130' ]) //the product is 0x0b130, cut to 16 bits
})

test('reads a list from a file when it starts with @', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vacuumtube-sdl-'))
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

    const file = path.join(dir, 'ignore.txt')
    fs.writeFileSync(file, '0x0001/0x0002\n0x0003/0x0004')

    assert.deepEqual(hex(loadVidPidList('@' + file)), [ '00010002', '00030004' ])
    assert.deepEqual(loadVidPidList('@' + path.join(dir, 'missing.txt')), []) //sdl goes without the list too
    assert.deepEqual(loadVidPidList(undefined), [])
})

test('reads sdl hint booleans', () => {
    assert.equal(hintEnabled(undefined), false)
    assert.equal(hintEnabled(''), false)
    assert.equal(hintEnabled('0'), false)
    assert.equal(hintEnabled('FALSE'), false)
    assert.equal(hintEnabled('1'), true)
    assert.equal(hintEnabled('true'), true)
})

test('reads all three hints from the environment', () => {
    const hints = readControllerHints({
        SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
        SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x28de/0x1205,0x045e/0x0b13',
        SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT: '0x054c/0x0ce6'
    })

    assert.equal(hints.allowSteamVirtual, true)
    assert.deepEqual(hex(hints.ignored), [ '28de1205', '045e0b13' ])
    assert.deepEqual(hex(hints.allowed), [ '054c0ce6' ])

    assert.deepEqual(readControllerHints({}), { allowSteamVirtual: false, allowed: [], ignored: [] })
})

test('describes the hints for the log', () => {
    assert.equal(describeHints(readControllerHints({})), 'virtual pads off, 0 ignored, 0 allowed')
    assert.equal(describeHints(readControllerHints({
        SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD: '1',
        SDL_GAMECONTROLLER_IGNORE_DEVICES: '0x28de/0x1205,0x045e/0x0b13'
    })), 'virtual pads on, 2 ignored, 0 allowed')
})
