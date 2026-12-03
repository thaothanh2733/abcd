package com.lachang.nguoithan;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.text.TextUtils;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import org.json.JSONObject;
import java.util.ArrayList;

public class MainActivity extends AppCompatActivity {

    private static final int REQUEST_PICK_FAMILY_CONTACT = 7401;
    private static final int REQUEST_RECORD_AUDIO_PERMISSION = 7402;
    private static final int REQUEST_NATIVE_SPEECH_PERMISSION = 7403;
    private static final String APP_HOST = "lachannguoithan-vn.vercel.app";
    private static final String CONTACT_PICKER_SCHEME = "lachan";
    private static MainActivity instance;
    private WebView webView;
    private boolean isPickingFamilyContact;
    private PermissionRequest pendingAudioPermissionRequest;
    private String pendingNativeSpeechRequestId;
    private String pendingNativeSpeechLanguage;
    private boolean pendingNativeSpeechInterimResults;
    private SpeechRecognizer activeSpeechRecognizer;
    private String activeSpeechRequestId;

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
                runOnUiThread(() -> handleWebAudioPermissionRequest(request));
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingAudioPermissionRequest == request) {
                    pendingAudioPermissionRequest = null;
                }
            }
        });
        webView.addJavascriptInterface(new AndroidSpeechBridge(), "LaChanSpeech");

        // Tải trang web chính thức của Lá Chắn Người Thân
        webView.loadUrl("https://lachannguoithan-vn.vercel.app/");

        // Kiểm tra xem đã bật quyền lắng nghe thông báo chưa
        checkNotificationPermission();
    }

    private void handleWebAudioPermissionRequest(PermissionRequest request) {
        if (!isTrustedAudioRequest(request)) {
            request.deny();
            return;
        }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            return;
        }

        if (pendingAudioPermissionRequest != null) {
            request.deny();
            return;
        }

        pendingAudioPermissionRequest = request;
        requestPermissions(
            new String[] { Manifest.permission.RECORD_AUDIO },
            REQUEST_RECORD_AUDIO_PERMISSION
        );
    }

    private boolean isTrustedAudioRequest(PermissionRequest request) {
        if (request == null || request.getOrigin() == null) return false;
        Uri origin = request.getOrigin();
        if (!"https".equals(origin.getScheme()) || !APP_HOST.equals(origin.getHost())) return false;

        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) return true;
        }
        return false;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_NATIVE_SPEECH_PERMISSION) {
            String requestId = pendingNativeSpeechRequestId;
            String language = pendingNativeSpeechLanguage;
            boolean interimResults = pendingNativeSpeechInterimResults;
            pendingNativeSpeechRequestId = null;
            pendingNativeSpeechLanguage = null;
            pendingNativeSpeechInterimResults = false;
            if (TextUtils.isEmpty(requestId) || !isTrustedAppPage()) return;

            boolean granted = grantResults.length > 0 &&
                grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                startNativeSpeechRecognition(requestId, language, interimResults);
            } else {
                finishNativeSpeechRequest(requestId, "not-allowed");
            }
            return;
        }

        if (requestCode != REQUEST_RECORD_AUDIO_PERMISSION) return;

        PermissionRequest request = pendingAudioPermissionRequest;
        pendingAudioPermissionRequest = null;
        if (request == null) return;

        boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        if (granted && isTrustedAudioRequest(request)) {
            request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
        } else {
            request.deny();
        }
    }

    private boolean isTrustedAppPage() {
        if (webView == null || TextUtils.isEmpty(webView.getUrl())) return false;
        Uri uri = Uri.parse(webView.getUrl());
        return "https".equals(uri.getScheme()) &&
            APP_HOST.equals(uri.getHost()) &&
            (uri.getPort() == -1 || uri.getPort() == 443);
    }

    private void startNativeSpeechRequest(String requestId, String language, boolean interimResults) {
        if (!isTrustedAppPage() || TextUtils.isEmpty(requestId)) return;

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            if (pendingNativeSpeechRequestId != null) {
                finishNativeSpeechRequest(requestId, "aborted");
                return;
            }
            pendingNativeSpeechRequestId = requestId;
            pendingNativeSpeechLanguage = language;
            pendingNativeSpeechInterimResults = interimResults;
            requestPermissions(
                new String[] { Manifest.permission.RECORD_AUDIO },
                REQUEST_NATIVE_SPEECH_PERMISSION
            );
            return;
        }

        startNativeSpeechRecognition(requestId, language, interimResults);
    }

    private void startNativeSpeechRecognition(String requestId, String language, boolean interimResults) {
        if (!isTrustedAppPage() || TextUtils.isEmpty(requestId)) return;
        abortNativeSpeechRecognition(activeSpeechRequestId);

        final SpeechRecognizer recognizer;
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        } catch (IllegalArgumentException | IllegalStateException | SecurityException error) {
            finishNativeSpeechRequest(requestId, "service-not-allowed");
            return;
        }

        activeSpeechRecognizer = recognizer;
        activeSpeechRequestId = requestId;
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle params) {
                dispatchNativeSpeechEvent(requestId, "start", "");
            }

            @Override
            public void onBeginningOfSpeech() {
                dispatchNativeSpeechEvent(requestId, "speechstart", "");
            }

            @Override
            public void onEndOfSpeech() {
                dispatchNativeSpeechEvent(requestId, "speechend", "");
            }

            @Override
            public void onResults(Bundle results) {
                if (!dispatchNativeSpeechResult(requestId, results, "result")) {
                    finishNativeSpeechRequest(requestId, "no-match");
                } else {
                    dispatchNativeSpeechEvent(requestId, "end", "");
                }
                finishActiveNativeSpeech(requestId, recognizer);
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
                if (interimResults) {
                    dispatchNativeSpeechResult(requestId, partialResults, "partial");
                }
            }

            @Override
            public void onError(int error) {
                finishNativeSpeechRequest(requestId, mapSpeechRecognizerError(error));
                finishActiveNativeSpeech(requestId, recognizer);
            }

            @Override public void onRmsChanged(float rmsdB) {}
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEvent(int eventType, Bundle params) {}
        });

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, TextUtils.isEmpty(language) ? "vi-VN" : language);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, interimResults);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            recognizer.startListening(intent);
        } catch (IllegalArgumentException | IllegalStateException | SecurityException error) {
            finishNativeSpeechRequest(requestId, error instanceof SecurityException
                ? "not-allowed"
                : "service-not-allowed");
            finishActiveNativeSpeech(requestId, recognizer);
        }
    }

    private boolean dispatchNativeSpeechResult(String requestId, Bundle results, String eventName) {
        ArrayList<String> matches = results == null
            ? null
            : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty() || TextUtils.isEmpty(matches.get(0))) {
            return false;
        }
        dispatchNativeSpeechEvent(requestId, eventName, matches.get(0));
        return true;
    }

    private String mapSpeechRecognizerError(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "no-match";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "no-speech";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "not-allowed";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "network";
            case SpeechRecognizer.ERROR_AUDIO:
                return "audio-capture";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
            case SpeechRecognizer.ERROR_CLIENT:
                return "aborted";
            default:
                return "service-not-allowed";
        }
    }

    private void finishNativeSpeechRequest(String requestId, String error) {
        dispatchNativeSpeechEvent(requestId, "error", error);
        dispatchNativeSpeechEvent(requestId, "end", "");
    }

    private void dispatchNativeSpeechEvent(String requestId, String eventName, String value) {
        if (webView == null || !isTrustedAppPage()) return;
        String script = "if (typeof window.onLaChanAndroidSpeechEvent === 'function') { window."
            + "onLaChanAndroidSpeechEvent("
            + JSONObject.quote(requestId) + ","
            + JSONObject.quote(eventName) + ","
            + JSONObject.quote(value) + "); }";
        webView.evaluateJavascript(script, null);
    }

    private void finishActiveNativeSpeech(String requestId, SpeechRecognizer recognizer) {
        if (!requestId.equals(activeSpeechRequestId) || activeSpeechRecognizer != recognizer) return;
        activeSpeechRequestId = null;
        activeSpeechRecognizer = null;
        recognizer.destroy();
    }

    private void stopNativeSpeechRecognition(String requestId) {
        if (requestId != null && requestId.equals(pendingNativeSpeechRequestId)) {
            pendingNativeSpeechRequestId = null;
            pendingNativeSpeechLanguage = null;
            pendingNativeSpeechInterimResults = false;
            return;
        }
        if (requestId == null || !requestId.equals(activeSpeechRequestId) || activeSpeechRecognizer == null) return;
        try {
            activeSpeechRecognizer.stopListening();
        } catch (IllegalStateException error) {
            finishNativeSpeechRequest(requestId, "aborted");
            finishActiveNativeSpeech(requestId, activeSpeechRecognizer);
        }
    }

    private void abortNativeSpeechRecognition(String requestId) {
        if (requestId != null && requestId.equals(pendingNativeSpeechRequestId)) {
            pendingNativeSpeechRequestId = null;
            pendingNativeSpeechLanguage = null;
            pendingNativeSpeechInterimResults = false;
            return;
        }
        if (requestId == null || !requestId.equals(activeSpeechRequestId) || activeSpeechRecognizer == null) return;
        SpeechRecognizer recognizer = activeSpeechRecognizer;
        activeSpeechRequestId = null;
        activeSpeechRecognizer = null;
        recognizer.cancel();
        recognizer.destroy();
    }

    private final class AndroidSpeechBridge {
        @JavascriptInterface
        public void startRecognition(String requestId, String language, boolean interimResults) {
            runOnUiThread(() -> startNativeSpeechRequest(requestId, language, interimResults));
        }

        @JavascriptInterface
        public void stopRecognition(String requestId) {
            runOnUiThread(() -> stopNativeSpeechRecognition(requestId));
        }

        @JavascriptInterface
        public void abortRecognition(String requestId) {
            runOnUiThread(() -> abortNativeSpeechRecognition(requestId));
        }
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
        if (pendingAudioPermissionRequest != null) {
            pendingAudioPermissionRequest.deny();
            pendingAudioPermissionRequest = null;
        }
        abortNativeSpeechRecognition(activeSpeechRequestId);
        if (webView != null) webView.removeJavascriptInterface("LaChanSpeech");
        if (instance == this) instance = null;
        super.onDestroy();
    }
}
