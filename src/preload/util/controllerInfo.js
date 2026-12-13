//turns what the controller support sees into rows for the about page's controllers section
//status is controller.controllers(), display comes from the main process (src/display-server.js), strings are locale.settings.about.controllers

const { formatVidPid } = require('./sdlPadFilter.js')

function fill(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}

function steamInputSummary(hints, strings) {
    if (!hints.allowSteamVirtual && !hints.ignored.length && !hints.allowed.length) return strings.steam_input_none;

    return [
        hints.allowSteamVirtual ? strings.virtual_on : strings.virtual_off,
        hints.ignored.length ? fill(strings.ignored_count, { count: hints.ignored.length }) : null,
        hints.allowed.length ? fill(strings.allowed_count, { count: hints.allowed.length }) : null
    ].filter(Boolean).join(', ');
}

function displaySummary(display, strings) {
    const name = strings.displays[display.name] || display.name;
    return display.gamescope ? fill(strings.under_gamescope, { display: name }) : name;
}

function controllerRows(status, display, strings) {
    const rows = [
        { type: 'info', title: strings.steam_input_label, value: steamInputSummary(status.hints, strings) },
        display && { type: 'info', title: strings.display_label, value: displaySummary(display, strings) } //linux only
    ]

    if (!status.pads.length) {
        rows.push({ type: 'text', text: strings.none }) //chromium only shows controllers after a button press on one
    }

    for (const pad of status.pads) {
        rows.push({
            type: 'info',
            title: pad.name,
            description: [
                fill(strings.slot, { slot: pad.slot + 1 }),
                pad.vidPid === null ? null : formatVidPid(pad.vidPid),
                pad.skipped ? strings.reasons[pad.skipped] : null
            ].filter(Boolean).join(' · '),
            value: pad.skipped ? strings.skipped : strings.read
        })
    }

    return rows;
}

module.exports = { controllerRows }
