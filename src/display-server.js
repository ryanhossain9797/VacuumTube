//which display server chromium picked on linux, for the about page. chromium decides before any js runs and writes it to --ozone-platform, so this has to be read before flags.txt is applied

function displayServer({ platform = process.platform, env = process.env, ozonePlatform = '' } = {}) {
    if (platform !== 'linux' || ![ 'x11', 'wayland' ].includes(ozonePlatform)) return null;

    return { name: ozonePlatform, gamescope: !!env.GAMESCOPE_WAYLAND_DISPLAY };
}

module.exports = { displayServer }
