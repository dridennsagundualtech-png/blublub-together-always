package com.blublub.app.widgets;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.RemoteViews;
import com.blublub.app.MainActivity;
import com.blublub.app.R;
import java.io.InputStream;
import java.util.Scanner;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, qualifiers = "w411dp-h891dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WidgetFlowTest {

    static String json() {
        InputStream in = WidgetFlowTest.class.getClassLoader().getResourceAsStream("widget.json");
        try (Scanner s = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
            return s.next();
        }
    }

    @Test
    public void readsWhatTheAppSends() {
        WidgetModel m = WidgetModel.parse(json());
        assertTrue(m.hasData);
        assertTrue(m.signedIn);
        assertTrue(m.paired);
        assertEquals("Ken", m.me);
        assertEquals("Angel", m.partner);
        assertNotNull(m.together);
        assertEquals(14, m.questions.size());
        assertNotNull(m.questionToday());
        assertTrue(m.answeredToday());
        assertTrue(m.answeredPartner);
        assertTrue(m.specials.size() >= 3);
        assertEquals("cyberpunk", m.theme.skin);
        assertEquals(0xFF0D1330, m.theme.card);
        assertEquals(0x4D6DE8FF, m.theme.border);
        assertTrue(m.daysTogether(WidgetModel.today()) > 2000);
    }

    @Test
    public void buildsWidgetsFromRealLayouts() {
        Context context = RuntimeEnvironment.getApplication();
        WidgetModel m = WidgetModel.parse(json());
        for (WidgetKind kind : WidgetKind.values()) {
            RemoteViews views = BlublubWidgets.build(context, kind, m, 300, 150);
            View root = views.apply(context, new FrameLayout(context));
            assertNotNull(root.findViewById(R.id.wg_bg));
            assertTrue(root.hasOnClickListeners());
            assertTrue(root.getContentDescription().length() > 5);
            if (kind == WidgetKind.QUESTION) {
                TextView title = root.findViewById(R.id.wg_title);
                assertTrue(title.getText().toString().startsWith("Question for"));
                assertTrue(root.findViewById(R.id.wg_btn).hasOnClickListeners());
                assertTrue(root.findViewById(R.id.wg_btn2).hasOnClickListeners());
            }
            if (kind == WidgetKind.TOGETHER) {
                // The sample is in the Cyberpunk style: rounded numbers, not the pixel ones.
                assertEquals(View.VISIBLE, root.findViewById(R.id.wg_big).getVisibility());
                assertEquals(View.GONE, root.findViewById(R.id.wg_big_px).getVisibility());
            }
        }
    }

    @Test
    public void tapOpensTheRightScreenOnce() {
        Context context = RuntimeEnvironment.getApplication();
        Intent tap = new Intent(context, MainActivity.class)
            .setAction(BlublubWidgets.ACTION_OPEN)
            .putExtra(BlublubWidgets.EXTRA_ROUTE, "/chat");
        assertEquals("/chat", BlublubWidgets.routeFrom(tap));
        assertNull(BlublubWidgets.routeFrom(tap)); // taken off: not opened again
        Intent fromRecents = new Intent(context, MainActivity.class)
            .setAction(BlublubWidgets.ACTION_OPEN)
            .putExtra(BlublubWidgets.EXTRA_ROUTE, "/chat")
            .addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY);
        assertNull(BlublubWidgets.routeFrom(fromRecents));
        Intent sneaky = new Intent(context, MainActivity.class)
            .setAction(BlublubWidgets.ACTION_OPEN)
            .putExtra(BlublubWidgets.EXTRA_ROUTE, "//evil.example");
        assertNull(BlublubWidgets.routeFrom(sneaky));
        assertNull(BlublubWidgets.routeFrom(new Intent(Intent.ACTION_MAIN)));
    }

    @Test
    public void savingRedrawsWithoutWidgets() {
        Context context = RuntimeEnvironment.getApplication();
        BlublubWidgets.save(context, json()); // no widgets placed: must not fail
        assertEquals("cyberpunk", WidgetModel.load(context).theme.skin);
    }
}
