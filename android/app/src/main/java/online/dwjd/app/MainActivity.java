package online.dwjd.app;

import android.os.Bundle;
import android.os.Message;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;

public class MainActivity extends BridgeActivity implements PaymentResultWithDataListener {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins must be registered before the bridge starts.
        registerPlugin(AppUpdaterPlugin.class); // in-app updates
        registerPlugin(RazorpayPlugin.class);   // native payment checkout
        super.onCreate(savedInstanceState);

        // Pages that open pop-ups (window.open): Razorpay ones stay in the
        // app, others go to the phone's browser (see PaymentPopup). Keeps
        // Capacitor's own chrome client (file pickers, permissions) by extending it.
        WebView webView = getBridge().getWebView();
        webView.getSettings().setSupportMultipleWindows(true);
        webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                return PaymentPopup.open(MainActivity.this, resultMsg);
            }
        });
    }

    // Razorpay checkout results (RazorpayPlugin).
    @Override
    public void onPaymentSuccess(String razorpayPaymentId, PaymentData paymentData) {
        RazorpayPlugin.deliverSuccess(razorpayPaymentId, paymentData);
    }

    @Override
    public void onPaymentError(int code, String response, PaymentData paymentData) {
        RazorpayPlugin.deliverError(code, response);
    }
}
