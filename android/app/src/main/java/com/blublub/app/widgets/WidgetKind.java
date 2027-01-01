package com.blublub.app.widgets;

/** The home-screen widgets, and the size each is drawn at when the launcher doesn't say. */
enum WidgetKind {
    TOGETHER(TogetherWidget.class, 150, 150),
    COUNTDOWN(CountdownWidget.class, 150, 150),
    QUESTION(QuestionWidget.class, 300, 150),
    FEELING(FeelingWidget.class, 150, 150),
    TAP(TapWidget.class, 300, 150);

    final Class<?> provider;
    final float defaultWidthDp;
    final float defaultHeightDp;

    WidgetKind(Class<?> provider, float defaultWidthDp, float defaultHeightDp) {
        this.provider = provider;
        this.defaultWidthDp = defaultWidthDp;
        this.defaultHeightDp = defaultHeightDp;
    }
}
