export function afterStarted(blazor) {
    blazor.registerCustomEventType('isischange', {
        browserEventName: 'change',
        createEventArgs: event => ({ value: event.target.value })
    });
}
