package online.dwjd.app;

import android.os.Bundle;
import android.os.Message;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // In-app updates (AppUpdaterPlugin): must be registered before the bridge starts.
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(savedInstanceState);

        // Let Razorpay checkout open its bank / card / test pages as in-app
        // pop-ups (see PaymentPopup). Keeps Capacitor's own chrome client
        // (file pickers, permissions, console) by extending it.
        WebView webView = getBridge().getWebView();
        webView.getSettings().setSupportMultipleWindows(true);
        webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                return PaymentPopup.open(MainActivity.this, resultMsg);
            }
        });
    }
}
