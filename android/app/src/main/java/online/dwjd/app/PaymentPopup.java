package online.dwjd.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Message;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Pop-up windows (window.open) for the app's WebView.
 *
 * Razorpay checkout opens the bank / card / test "Success - Failure" page in a
 * pop-up and talks to it through window.opener. Without this, Android hands
 * that page to an outside browser, the link back to checkout is lost and the
 * payment fails with "Payment could not be completed".
 *
 * Razorpay pop-ups stay inside the app in a full-screen dialog. Any other
 * pop-up (a link with target=_blank) still opens in the phone's browser, as
 * before.
 */
final class PaymentPopup {

    private PaymentPopup() {}

    static boolean isRazorpay(Uri url) {
        String host = url.getHost();
        return host != null && (host.equals("razorpay.com") || host.endsWith(".razorpay.com"));
    }

    static boolean isWeb(Uri url) {
        String scheme = url.getScheme();
        return "http".equals(scheme) || "https".equals(scheme);
    }

    static void openOutside(Activity activity, Uri url) {
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException ignored) {
            // No app for it (e.g. no UPI app installed): nothing to open.
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    static boolean open(Activity activity, Message resultMsg) {
        final WebView popup = new WebView(activity);
        WebSettings s = popup.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(popup, true);

        final Dialog dialog = new Dialog(activity, android.R.style.Theme_DeviceDefault_Light_NoActionBar);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        dialog.setContentView(popup, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        dialog.setOnDismissListener(d -> popup.destroy());

        // Decided on the pop-up's first real page: Razorpay stays, anything else goes outside.
        final boolean[] decided = {false};

        popup.setWebViewClient(new WebViewClient() {
            private boolean route(WebView view, Uri url) {
                if (!isWeb(url)) {
                    // upi://, intent:// and other app links: hand to the phone.
                    if (!"about".equals(url.getScheme()) && !"data".equals(url.getScheme())
                            && !"blob".equals(url.getScheme())) {
                        openOutside(activity, url);
                        return true;
                    }
                    return false;
                }
                if (!decided[0]) {
                    decided[0] = true;
                    if (!isRazorpay(url)) {
                        openOutside(activity, url);
                        dialog.dismiss();
                        return true;
                    }
                    dialog.show();
                }
                return false;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return route(view, request.getUrl());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url != null && !decided[0]) route(view, Uri.parse(url));
                super.onPageStarted(view, url, favicon);
            }
        });

        popup.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onCloseWindow(WebView window) {
                dialog.dismiss();
            }
        });

        WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
        transport.setWebView(popup);
        resultMsg.sendToTarget();
        return true;
    }
}
