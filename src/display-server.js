//which display server chromium draws with on linux, for the about page and bug reports
//--ozone-platform wins when it's given (on the command line or in flags.txt), otherwise electron runs on wayland in a wayland session (XDG_SESSION_TYPE=wayland) and on x11 anywhere else
//steam input only sees which window is focused through x11, so this matters for controllers launched through steam on a wayland desktop
//gamescope is steam's gaming mode compositor

function displayServer({ platform = process.platform, env = process.env, ozonePlatform = '' } = {}) {
    if (platform !== 'linux') return null;

    const forced = ozonePlatform && ozonePlatform !== 'auto' ? ozonePlatform : null;

    return {
        name: forced || (env.XDG_SESSION_TYPE === 'wayland' ? 'wayland' : 'x11'),
        gamescope: !!env.GAMESCOPE_WAYLAND_DISPLAY
    };
}

module.exports = { displayServer }
