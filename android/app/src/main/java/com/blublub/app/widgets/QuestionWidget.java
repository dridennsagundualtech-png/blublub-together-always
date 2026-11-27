package com.blublub.app.widgets;

/** Home-screen widget: Today's question, with Answer and Chat buttons. */
public class QuestionWidget extends BaseWidget {

    @Override
    WidgetKind kind() {
        return WidgetKind.QUESTION;
    }
}
