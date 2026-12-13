const assert = require('node:assert/strict')
const test = require('node:test')

const { displayServer } = require('../src/display-server.js')

test('only linux has a display server to report', () => {
    assert.equal(displayServer({ platform: 'win32', env: {} }), null)
    assert.equal(displayServer({ platform: 'darwin', env: {} }), null)
})

test('electron runs on wayland in a wayland session, and on x11 otherwise', () => {
    assert.deepEqual(displayServer({ platform: 'linux', env: { XDG_SESSION_TYPE: 'wayland' } }), { name: 'wayland', gamescope: false })
    assert.deepEqual(displayServer({ platform: 'linux', env: { XDG_SESSION_TYPE: 'x11' } }), { name: 'x11', gamescope: false })
    assert.deepEqual(displayServer({ platform: 'linux', env: {} }), { name: 'x11', gamescope: false })
})

test('--ozone-platform wins over the session, unless it is auto', () => {
    const env = { XDG_SESSION_TYPE: 'wayland' }

    assert.equal(displayServer({ platform: 'linux', env, ozonePlatform: 'x11' }).name, 'x11')
    assert.equal(displayServer({ platform: 'linux', env: {}, ozonePlatform: 'wayland' }).name, 'wayland')
    assert.equal(displayServer({ platform: 'linux', env, ozonePlatform: 'auto' }).name, 'wayland')
})

test('notices gamescope', () => {
    assert.equal(displayServer({ platform: 'linux', env: { GAMESCOPE_WAYLAND_DISPLAY: 'gamescope-0' } }).gamescope, true)
})
