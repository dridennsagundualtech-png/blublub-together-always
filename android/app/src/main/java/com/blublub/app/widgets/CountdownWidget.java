package com.blublub.app.widgets;

/** Home-screen widget: Days until your next anniversary, birthday or plan. */
public class CountdownWidget extends BaseWidget {

    @Override
    WidgetKind kind() {
        return WidgetKind.COUNTDOWN;
    }
}
