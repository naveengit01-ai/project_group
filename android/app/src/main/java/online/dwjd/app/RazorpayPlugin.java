package online.dwjd.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;

import org.json.JSONObject;

/**
 * Razorpay's native Android checkout (src/pages/Navbar/Donate/MoneyDonate.jsx).
 *
 * The web checkout doesn't work inside the app's WebView: it hides UPI and
 * its bank / card pages need pop-up windows. The native SDK shows UPI apps
 * and runs every payment page itself. The result goes back to the page,
 * which verifies it with the server exactly as on the website.
 *
 * Razorpay reports the result to the activity, so MainActivity implements
 * PaymentResultWithDataListener and forwards it here.
 */
@CapacitorPlugin(name = "Razorpay")
public class RazorpayPlugin extends Plugin {

    private static RazorpayPlugin instance;
    private PluginCall pending;

    @Override
    public void load() {
        instance = this;
        Checkout.preload(getContext().getApplicationContext());
    }

    /** Opens checkout with the same options as the web checkout (key, order_id, amount, ...). */
    @PluginMethod
    public void open(PluginCall call) {
        if (pending != null) {
            call.reject("Checkout is already open.", "busy");
            return;
        }
        try {
            JSONObject options = new JSONObject(call.getData().toString());
            String key = options.optString("key", "");
            if (key.isEmpty()) {
                call.reject("Payment key is required.", "invalid_options");
                return;
            }
            options.remove("key");
            pending = call;
            call.setKeepAlive(true);

            Checkout checkout = new Checkout();
            checkout.setKeyID(key);
            getActivity().runOnUiThread(() -> {
                try {
                    checkout.open(getActivity(), options);
                } catch (Exception e) {
                    finishError(Checkout.INVALID_OPTIONS, e.getMessage());
                }
            });
        } catch (Exception e) {
            pending = null;
            call.reject("Could not open checkout: " + e.getMessage(), "invalid_options");
        }
    }

    static void deliverSuccess(String paymentId, PaymentData data) {
        if (instance == null || instance.pending == null) return;
        PluginCall call = instance.pending;
        instance.pending = null;
        JSObject result = new JSObject();
        result.put("razorpay_payment_id", data != null && data.getPaymentId() != null ? data.getPaymentId() : paymentId);
        result.put("razorpay_order_id", data != null ? data.getOrderId() : null);
        result.put("razorpay_signature", data != null ? data.getSignature() : null);
        call.setKeepAlive(false);
        call.resolve(result);
    }

    static void deliverError(int code, String response) {
        if (instance == null) return;
        instance.finishError(code, response);
    }

    private void finishError(int code, String response) {
        if (pending == null) return;
        PluginCall call = pending;
        pending = null;

        String description = "Payment failed.";
        try {
            JSONObject json = new JSONObject(response);
            JSONObject error = json.optJSONObject("error");
            description = error != null ? error.optString("description", description) : json.optString("description", description);
        } catch (Exception ignored) {
            if (response != null && !response.isEmpty()) description = response;
        }

        JSObject result = new JSObject();
        result.put("cancelled", code == Checkout.PAYMENT_CANCELED);
        result.put("code", code);
        result.put("description", description);
        call.setKeepAlive(false);
        // Resolve (not reject) so the page can tell "cancelled" from "failed".
        call.resolve(result);
    }
}
