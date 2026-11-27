package com.blublub.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own Android bits (widgets, notification settings): see BlublubNativePlugin.
        registerPlugin(BlublubNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
