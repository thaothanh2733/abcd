package com.lachang.nguoithan;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.text.TextUtils;
import android.webkit.WebResourceRequest;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import org.json.JSONObject;

public class MainActivity extends AppCompatActivity {

    private static final int REQUEST_PICK_FAMILY_CONTACT = 7401;
    private static final String APP_HOST = "lachannguoithan-vn.vercel.app";
    private static final String CONTACT_PICKER_SCHEME = "lachan";
    private static MainActivity instance;
    private WebView webView;
    private boolean isPickingFamilyContact;

    public static MainActivity getInstance() {
        return instance;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        instance = this;

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setUserAgentString(settings.getUserAgentString() + " LaChanAndroidApp/1.0");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleNavigation(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleNavigation(Uri.parse(url));
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                // Tự động cấp quyền Micro/Audio cho Web Speech API
                request.grant(request.getResources());
            }
        });

        // Tải trang web chính thức của Lá Chắn Người Thân
        webView.loadUrl("https://lachannguoithan-vn.vercel.app/");

        // Kiểm tra xem đã bật quyền lắng nghe thông báo chưa
        checkNotificationPermission();
    }

    private void checkNotificationPermission() {
        if (!isNotificationServiceEnabled()) {
            new AlertDialog.Builder(this)
                .setTitle("🛡️ BẢO VỆ NGƯỜI CAO TUỔI")
                .setMessage("Để ứng dụng tự động nhận diện tin nhắn lừa đảo và phát giọng nói hỏi ý kiến bác/cô/chú, vui lòng bật quyền 'Truy cập thông báo' cho ứng dụng Lá Chắn.")
                .setPositiveButton("Bật ngay", (dialog, which) -> {
                    Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
                    startActivity(intent);
                })
                .setNegativeButton("Để sau", null)
                .show();
        }
    }

    private boolean isNotificationServiceEnabled() {
        String pkgName = getPackageName();
        final String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        if (!TextUtils.isEmpty(flat)) {
            final String[] names = flat.split(":");
            for (String name : names) {
                final ComponentName cn = ComponentName.unflattenFromString(name);
                if (cn != null && TextUtils.equals(pkgName, cn.getPackageName())) {
                    return true;
                }
            }
        }
        return false;
    }

    private boolean handleNavigation(Uri uri) {
        String scheme = uri.getScheme();
        if (CONTACT_PICKER_SCHEME.equals(scheme)
                && "contacts".equals(uri.getHost())
                && "/pick".equals(uri.getPath())) {
            openFamilyContactPicker();
            return true;
        }

        if ("https".equals(scheme) && APP_HOST.equals(uri.getHost())) {
            return false;
        }

        if ("http".equals(scheme) || "https".equals(scheme)
                || "sms".equals(scheme) || "smsto".equals(scheme)
                || "tel".equals(scheme) || "mailto".equals(scheme)) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException error) {
                Toast.makeText(this, "Không tìm thấy ứng dụng để mở liên kết này.", Toast.LENGTH_LONG).show();
            }
        }
        return true;
    }

    private void openFamilyContactPicker() {
        if (isPickingFamilyContact) return;
        Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        try {
            isPickingFamilyContact = true;
            startActivityForResult(intent, REQUEST_PICK_FAMILY_CONTACT);
        } catch (ActivityNotFoundException error) {
            isPickingFamilyContact = false;
            dispatchContactPickerError("Không mở được danh bạ trên thiết bị này.");
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQUEST_PICK_FAMILY_CONTACT) return;
        isPickingFamilyContact = false;

        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            dispatchContactPickerCallback("onNativeFamilyContactCancelled", "");
            return;
        }

        Uri contactUri = data.getData();
        String[] projection = {
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        };
        try (Cursor cursor = getContentResolver().query(contactUri, projection, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst()) {
                dispatchContactPickerError("Không đọc được thông tin liên hệ đã chọn.");
                return;
            }

            int nameIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
            int phoneIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
            String name = nameIndex >= 0 ? cursor.getString(nameIndex) : "";
            String phone = phoneIndex >= 0 ? cursor.getString(phoneIndex) : "";
            if (TextUtils.isEmpty(phone)) {
                dispatchContactPickerError("Liên hệ đã chọn không có số điện thoại.");
                return;
            }
            dispatchContactPickerCallback(
                "onNativeFamilyContactPicked",
                JSONObject.quote(name == null ? "" : name) + "," + JSONObject.quote(phone)
            );
        } catch (Exception error) {
            error.printStackTrace();
            dispatchContactPickerError("Không đọc được thông tin liên hệ đã chọn.");
        }
    }

    private void dispatchContactPickerError(String message) {
        dispatchContactPickerCallback("onNativeFamilyContactError", JSONObject.quote(message));
    }

    private void dispatchContactPickerCallback(String functionName, String arguments) {
        if (webView != null) {
            String script = "if (typeof window." + functionName + " === 'function') { window."
                + functionName + "(" + arguments + "); }";
            runOnUiThread(() -> webView.evaluateJavascript(
                script,
                null
            ));
        }
    }

    /**
     * Bắn thông báo an toàn từ Android Service vào giao diện Web Lá Chắn
     */
    public static void dispatchNotificationToWeb(String title, String content, String packageName) {
        if (instance != null && instance.webView != null) {
            instance.runOnUiThread(() -> {
                try {
                    JSONObject json = new JSONObject();
                    json.put("title", title);
                    json.put("content", content);
                    json.put("packageName", packageName);

                    String script = String.format("if (typeof window.onReceiveAppNotification === 'function') { window.onReceiveAppNotification(%s); }", json.toString());
                    instance.webView.evaluateJavascript(script, null);
                } catch (Exception e) {
                    e.printStackTrace();
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed(); // NOSONAR
        }
    }

    @Override
    protected void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }
}
