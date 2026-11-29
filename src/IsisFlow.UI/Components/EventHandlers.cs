using Microsoft.AspNetCore.Components;

namespace IsisFlow.UI.Components;

// Preserve ISO strings when a browser renders a date/time input as plain text.
[EventHandler("onisischange", typeof(ChangeEventArgs), enableStopPropagation: true, enablePreventDefault: true)]
public static class EventHandlers;
