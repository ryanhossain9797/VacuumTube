const assert = require('node:assert/strict')
const test = require('node:test')

const { controllerRows } = require('../src/preload/util/controllerInfo.js')
const strings = require('../locale/en.json').settings.about.controllers

const noHints = { allowSteamVirtual: false, ignored: [], allowed: [] }
const steamHints = { allowSteamVirtual: true, ignored: [ 0x28de1205, 0x045e0b13 ], allowed: [] }

const values = (rows) => rows.filter(Boolean).map((row) => row.type === 'text' ? row.text : `${row.title}: ${row.value}${row.description ? ` (${row.description})` : ''}`)

test('says when steam input is not in use, and when there are no controllers yet', () => {
    assert.deepEqual(values(controllerRows({ hints: noHints, pads: [] }, null, strings)), [
        'Steam Input: Not in use',
        strings.none
    ])
})

test('lists each controller, why it is skipped, and the display server', () => {
    const status = {
        hints: steamHints,
        pads: [
            { slot: 0, name: 'Steam Deck', vidPid: 0x28de1205, skipped: 'ignored' },
            { slot: 1, name: 'Microsoft X-Box 360 pad 0', vidPid: 0x28de11ff, skipped: null },
            { slot: 2, name: 'Xbox 360 Controller', vidPid: null, skipped: null }
        ]
    }

    assert.deepEqual(values(controllerRows(status, { name: 'x11', gamescope: true }, strings)), [
        'Steam Input: Virtual controllers on, 2 ignored',
        'Display: X11 (gamescope)',
        `Steam Deck: Skipped (Slot 1 · 28de:1205 · ${strings.reasons.ignored})`,
        'Microsoft X-Box 360 pad 0: Used (Slot 2 · 28de:11ff)',
        'Xbox 360 Controller: Used (Slot 3)'
    ])
})

test('mentions the except list and virtual controllers being off', () => {
    const status = { hints: { allowSteamVirtual: false, ignored: [], allowed: [ 0x054c0ce6 ] }, pads: [] }

    assert.equal(values(controllerRows(status, { name: 'wayland', gamescope: false }, strings))[0], 'Steam Input: Virtual controllers off, only 1 allowed')
    assert.equal(values(controllerRows(status, { name: 'wayland', gamescope: false }, strings))[1], 'Display: Wayland')
})

test('every skip reason has a string', () => {
    for (const reason of [ 'steam_virtual', 'ignored', 'not_allowed' ]) {
        assert.equal(typeof strings.reasons[reason], 'string', reason)
    }
})
