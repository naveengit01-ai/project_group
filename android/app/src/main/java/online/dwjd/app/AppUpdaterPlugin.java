package online.dwjd.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * In-app updates (src/components/UpdatePrompt.jsx): downloads the new APK of
 * this app into its own cache and opens Android's installer on it, so people
 * update without leaving the app. Android installs it over this version only
 * if it is signed with the same key, and people stay signed in.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private volatile boolean busy = false;

    /** Whether Android lets this app install updates ("Install unknown apps"). */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", installAllowed());
        call.resolve(result);
    }

    /** Opens this app's "Install unknown apps" setting. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }

    /**
     * Downloads {url} (https only), checks it is a newer build of this same app,
     * then opens the installer. Sends "progress" events { percent } meanwhile.
     */
    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("A secure download link is needed.");
            return;
        }
        if (busy) {
            call.reject("The update is already downloading.");
            return;
        }
        busy = true;

        new Thread(() -> {
            try {
                File apk = download(url);
                checkApk(apk);
                openInstaller(apk);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "The update could not be downloaded.");
            } finally {
                busy = false;
            }
        }, "dwjd-app-update").start();
    }

    private boolean installAllowed() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private File download(String address) throws Exception {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("No room to save the update.");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        File target = new File(dir, "update.apk");

        URL url = new URL(address);
        // Follow redirects by hand: Drive answers with one, and the target must stay https.
        for (int hop = 0; hop < 6; hop++) {
            HttpURLConnection http = (HttpURLConnection) url.openConnection();
            http.setInstanceFollowRedirects(false);
            http.setConnectTimeout(30000);
            http.setReadTimeout(60000);
            int code = http.getResponseCode();
            if (code >= 300 && code < 400) {
                String next = http.getHeaderField("Location");
                http.disconnect();
                if (next == null) throw new Exception("The download link is broken.");
                url = new URL(url, next);
                if (!"https".equals(url.getProtocol())) throw new Exception("The download link is not secure.");
                continue;
            }
            if (code != 200) {
                http.disconnect();
                throw new Exception("The download failed (HTTP " + code + "). Please try again.");
            }
            String type = http.getContentType();
            if (type != null && type.startsWith("text/html")) {
                http.disconnect();
                throw new Exception("The download link returned a web page instead of the app.");
            }

            long total = http.getContentLengthLong();
            try (InputStream in = http.getInputStream(); OutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[64 * 1024];
                long done = 0;
                int lastPercent = -1;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    done += read;
                    if (total > 0) {
                        int percent = (int) (done * 100 / total);
                        if (percent != lastPercent) {
                            lastPercent = percent;
                            JSObject progress = new JSObject();
                            progress.put("percent", percent);
                            notifyListeners("progress", progress);
                        }
                    }
                }
            } finally {
                http.disconnect();
            }
            return target;
        }
        throw new Exception("The download link redirects too many times.");
    }

    @SuppressWarnings("deprecation")
    private void checkApk(File apk) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        PackageInfo update = pm.getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        if (update == null) throw new Exception("The downloaded file is not a valid app.");
        String self = getContext().getPackageName();
        if (!self.equals(update.packageName)) throw new Exception("The downloaded file is a different app.");
        PackageInfo installed = pm.getPackageInfo(self, 0);
        long newCode = Build.VERSION.SDK_INT >= 28 ? update.getLongVersionCode() : update.versionCode;
        long oldCode = Build.VERSION.SDK_INT >= 28 ? installed.getLongVersionCode() : installed.versionCode;
        if (newCode <= oldCode) throw new Exception("You already have this version.");
    }

    private void openInstaller(File apk) {
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
    }
}
