const assert = require('node:assert/strict')
const test = require('node:test')

const { displayServer } = require('../src/display-server.js')

test('only linux has a display server to report', () => {
    assert.equal(displayServer({ platform: 'win32', env: {}, ozonePlatform: 'x11' }), null)
    assert.equal(displayServer({ platform: 'darwin', env: {}, ozonePlatform: 'x11' }), null)
})

test("reports the platform chromium chose, without guessing from the environment", () => {
    const env = { XDG_SESSION_TYPE: 'wayland' }

    assert.deepEqual(displayServer({ platform: 'linux', env, ozonePlatform: 'x11' }), { name: 'x11', gamescope: false })
    assert.deepEqual(displayServer({ platform: 'linux', env: {}, ozonePlatform: 'wayland' }), { name: 'wayland', gamescope: false })
})

test('reports nothing when chromium named no platform it could have chosen', () => {
    assert.equal(displayServer({ platform: 'linux', env: { XDG_SESSION_TYPE: 'wayland' }, ozonePlatform: '' }), null)
    assert.equal(displayServer({ platform: 'linux', env: {}, ozonePlatform: 'headless' }), null)
})

test('notices gamescope', () => {
    assert.equal(displayServer({ platform: 'linux', env: { GAMESCOPE_WAYLAND_DISPLAY: 'gamescope-0' }, ozonePlatform: 'x11' }).gamescope, true)
})
