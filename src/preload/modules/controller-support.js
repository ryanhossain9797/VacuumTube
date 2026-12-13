//controller support with console parity
//leanback maps gamepad codes (32768 + button index) itself, we just have to emit the key events for it

const controller = require('../util/controller')
const configManager = require('../config')
const config = configManager.get()

module.exports = async () => {
    const customKeyCodes = { //custom VacuumTube mappings
        32776: 16001,  //select -> vt volume down
        32777: 16002,  //start  -> vt volume up
        32778: 16000   //l3     -> vt mute
    }

    controller.on('down', (e) => {
        simulateKeyDown(customKeyCodes[e.code] ?? e.code)
    })

    controller.on('up', (e) => {
        simulateKeyUp(customKeyCodes[e.code] ?? e.code)
    })

    function simulateKeyDown(keyCode) {
        if (!config.controller_support) return;

        let event = new Event('keydown')
        event.keyCode = keyCode;
        document.dispatchEvent(event)
    }

    function simulateKeyUp(keyCode) {
        if (!config.controller_support) return;

        let event = new Event('keyup')
        event.keyCode = keyCode;
        document.dispatchEvent(event)
    }
}