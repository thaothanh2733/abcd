package com.lachang.nguoithan;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.RecognizerIntent;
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
import java.util.Locale;

public class MainActivity extends AppCompatActivity {

    private static final int REQUEST_PICK_FAMILY_CONTACT = 7401;
    private static final int REQUEST_RECORD_AUDIO_PERMISSION = 7402;
    private static final int REQUEST_NATIVE_SPEECH_PERMISSION = 7403;
    private static final int REQUEST_NATIVE_SPEECH = 7404;
    private static final int REQUEST_POST_NOTIFICATIONS_PERMISSION = 7405;
    private static final String APP_HOST = "lachannguoithan-vn.vercel.app";
    private static final String CONTACT_PICKER_SCHEME = "lachan";
    private static final String POST_NOTIFICATIONS_PROMPTED = "post_notifications_prompted";
    private static MainActivity instance;
    private static final ArrayList<JSONObject> pendingNotifications = new ArrayList<>();
    private WebView webView;
    private boolean isPickingFamilyContact;
    private boolean activityResumed;
    private boolean webPageLoaded;
    private boolean notificationPermissionRequestInProgress;
    private PermissionRequest pendingAudioPermissionRequest;
    private String pendingNativeSpeechRequestId;
    private String pendingNativeSpeechLanguage;
    private String activeSpeechRequestId;
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady;
    private String pendingTtsRequestId;
    private String pendingTtsText;
    private String activeTtsRequestId;
    private boolean textToSpeechInitializationComplete;
    private String textToSpeechInitializationError;

    public static MainActivity getInstance() {
        return instance;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        instance = this;
        handleFullScreenLaunch(getIntent());
        initializeTextToSpeech();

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
            public void onPageFinished(WebView view, String url) {
                if (!isTrustedAppPage()) return;
                webPageLoaded = true;
                flushPendingNotifications();
            }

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
        queueNotificationIntent(getIntent());
        webView.loadUrl("https://lachannguoithan-vn.vercel.app/");

        // Kiểm tra xem đã bật quyền lắng nghe thông báo chưa
        checkNotificationPermission();
    }

    private void initializeTextToSpeech() {
        textToSpeech = new TextToSpeech(this, status -> runOnUiThread(() -> {
            textToSpeechInitializationComplete = true;
            if (status != TextToSpeech.SUCCESS) {
                textToSpeechInitializationError = "tts-unavailable";
                failPendingTts("tts-unavailable");
                return;
            }

            int languageStatus = textToSpeech.setLanguage(Locale.forLanguageTag("vi-VN"));
            if (languageStatus == TextToSpeech.LANG_MISSING_DATA ||
                languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
                textToSpeechInitializationError = "vietnamese-voice-unavailable";
                failPendingTts("vietnamese-voice-unavailable");
                return;
            }

            textToSpeech.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
            textToSpeech.setSpeechRate(0.9f);
            textToSpeech.setPitch(1.05f);
            textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {
                    dispatchNativeTtsEvent(utteranceId, "start", "");
                }

                @Override
                public void onDone(String utteranceId) {
                    if (TextUtils.equals(activeTtsRequestId, utteranceId)) {
                        activeTtsRequestId = null;
                    }
                    dispatchNativeTtsEvent(utteranceId, "end", "");
                }

                @Override
                public void onError(String utteranceId) {
                    if (TextUtils.equals(activeTtsRequestId, utteranceId)) {
                        activeTtsRequestId = null;
                    }
                    dispatchNativeTtsEvent(utteranceId, "error", "tts-playback-failed");
                }
            });
            textToSpeechReady = true;

            if (!TextUtils.isEmpty(pendingTtsRequestId)) {
                String requestId = pendingTtsRequestId;
                String text = pendingTtsText;
                pendingTtsRequestId = null;
                pendingTtsText = null;
                startNativeTextToSpeech(requestId, text);
            }
        }));
    }

    private void startNativeTextToSpeech(String requestId, String text) {
        if (!isTrustedAppPage() || TextUtils.isEmpty(requestId) || TextUtils.isEmpty(text)) return;
        if (!textToSpeechReady || textToSpeech == null) {
            if (textToSpeechInitializationComplete) {
                dispatchNativeTtsEvent(
                    requestId,
                    "error",
                    TextUtils.isEmpty(textToSpeechInitializationError)
                        ? "tts-unavailable"
                        : textToSpeechInitializationError
                );
                return;
            }
            pendingTtsRequestId = requestId;
            pendingTtsText = text;
            return;
        }

        textToSpeech.stop();
        activeTtsRequestId = requestId;
        int result = textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, requestId);
        if (result == TextToSpeech.ERROR) {
            activeTtsRequestId = null;
            dispatchNativeTtsEvent(requestId, "error", "tts-playback-failed");
        }
    }

    private void stopNativeTextToSpeech(String requestId) {
        if (TextUtils.equals(pendingTtsRequestId, requestId)) {
            pendingTtsRequestId = null;
            pendingTtsText = null;
        }
        if (!TextUtils.equals(activeTtsRequestId, requestId)) return;
        activeTtsRequestId = null;
        if (textToSpeech != null) textToSpeech.stop();
    }

    private void failPendingTts(String error) {
        if (TextUtils.isEmpty(pendingTtsRequestId)) return;
        String requestId = pendingTtsRequestId;
        pendingTtsRequestId = null;
        pendingTtsText = null;
        dispatchNativeTtsEvent(requestId, "error", error);
    }

    private void dispatchNativeTtsEvent(String requestId, String eventName, String error) {
        if (webView == null || !webPageLoaded || !isTrustedAppPage()) return;
        String script = "if (typeof window.onLaChanNativeTtsEvent === 'function') { window."
            + "onLaChanNativeTtsEvent("
            + JSONObject.quote(requestId) + ","
            + JSONObject.quote(eventName) + ","
            + JSONObject.quote(error) + "); }";
        runOnUiThread(() -> webView.evaluateJavascript(script, null));
    }

    private void handleFullScreenLaunch(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            boolean fullscreen = intent != null &&
                intent.getBooleanExtra(MessageAlertNotifier.EXTRA_FULLSCREEN, false);
            setShowWhenLocked(fullscreen);
            setTurnScreenOn(fullscreen);
        }
    }

    private void queueNotificationIntent(Intent intent) {
        if (intent == null || !intent.hasExtra(MessageAlertNotifier.EXTRA_CONTENT)) return;
        JSONObject payload = new JSONObject();
        try {
            payload.put("title", intent.getStringExtra(MessageAlertNotifier.EXTRA_SENDER));
            payload.put("content", intent.getStringExtra(MessageAlertNotifier.EXTRA_CONTENT));
            payload.put("packageName", intent.getStringExtra(MessageAlertNotifier.EXTRA_PACKAGE));
        } catch (Exception error) {
            error.printStackTrace();
            return;
        }

        replacePendingNotification(payload);
        intent.removeExtra(MessageAlertNotifier.EXTRA_CONTENT);
        if (webPageLoaded) flushPendingNotifications();
    }

    private void replacePendingNotification(JSONObject payload) {
        synchronized (pendingNotifications) {
            pendingNotifications.clear();
            pendingNotifications.add(payload);
        }
    }

    private void flushPendingNotifications() {
        if (!webPageLoaded || webView == null) return;
        ArrayList<JSONObject> notificationsToDeliver;
        synchronized (pendingNotifications) {
            notificationsToDeliver = new ArrayList<>(pendingNotifications);
            pendingNotifications.clear();
        }
        for (JSONObject payload : notificationsToDeliver) {
            deliverNotificationToWeb(payload);
        }
    }

    private void deliverNotificationToWeb(JSONObject payload) {
        if (webView == null || !webPageLoaded || !isTrustedAppPage()) return;
        String script = "if (typeof window.onReceiveAppNotification === 'function') { window."
            + "onReceiveAppNotification(" + payload.toString() + "); }";
        runOnUiThread(() -> webView.evaluateJavascript(script, null));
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
        if (requestCode == REQUEST_POST_NOTIFICATIONS_PERMISSION) {
            notificationPermissionRequestInProgress = false;
            return;
        }

        if (requestCode == REQUEST_NATIVE_SPEECH_PERMISSION) {
            String requestId = pendingNativeSpeechRequestId;
            String language = pendingNativeSpeechLanguage;
            pendingNativeSpeechRequestId = null;
            pendingNativeSpeechLanguage = null;
            if (TextUtils.isEmpty(requestId) || !isTrustedAppPage()) return;

            boolean granted = grantResults.length > 0 &&
                grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                launchNativeSpeechRecognizer(requestId, language);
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

    private void startNativeSpeechRequest(String requestId, String language) {
        if (!isTrustedAppPage() || TextUtils.isEmpty(requestId)) return;

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            if (pendingNativeSpeechRequestId != null) {
                finishNativeSpeechRequest(requestId, "aborted");
                return;
            }
            pendingNativeSpeechRequestId = requestId;
            pendingNativeSpeechLanguage = language;
            requestPermissions(
                new String[] { Manifest.permission.RECORD_AUDIO },
                REQUEST_NATIVE_SPEECH_PERMISSION
            );
            return;
        }

        launchNativeSpeechRecognizer(requestId, language);
    }

    private void launchNativeSpeechRecognizer(String requestId, String language) {
        if (!isTrustedAppPage() || TextUtils.isEmpty(requestId)) return;
        if (activeSpeechRequestId != null) {
            finishNativeSpeechRequest(requestId, "aborted");
            return;
        }
        activeSpeechRequestId = requestId;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, TextUtils.isEmpty(language) ? "vi-VN" : language);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Hãy nói nội dung cần nhập");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500);
        try {
            startActivityForResult(intent, REQUEST_NATIVE_SPEECH);
            dispatchNativeSpeechEvent(requestId, "start", "");
        } catch (ActivityNotFoundException error) {
            activeSpeechRequestId = null;
            finishNativeSpeechRequest(requestId, "service-not-allowed");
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

    private void stopNativeSpeechRecognition(String requestId) {
        if (requestId != null && requestId.equals(pendingNativeSpeechRequestId)) {
            pendingNativeSpeechRequestId = null;
            pendingNativeSpeechLanguage = null;
            return;
        }
        if (requestId == null || !requestId.equals(activeSpeechRequestId)) return;
        finishActivity(REQUEST_NATIVE_SPEECH);
    }

    private void abortNativeSpeechRecognition(String requestId) {
        if (requestId != null && requestId.equals(pendingNativeSpeechRequestId)) {
            pendingNativeSpeechRequestId = null;
            pendingNativeSpeechLanguage = null;
            return;
        }
        if (requestId == null || !requestId.equals(activeSpeechRequestId)) return;
        activeSpeechRequestId = null;
        finishActivity(REQUEST_NATIVE_SPEECH);
    }

    public final class AndroidSpeechBridge {
        @JavascriptInterface
        public void startRecognition(String requestId, String language, boolean interimResults) {
            runOnUiThread(() -> startNativeSpeechRequest(requestId, language));
        }

        @JavascriptInterface
        public void stopRecognition(String requestId) {
            runOnUiThread(() -> stopNativeSpeechRecognition(requestId));
        }

        @JavascriptInterface
        public void abortRecognition(String requestId) {
            runOnUiThread(() -> abortNativeSpeechRecognition(requestId));
        }

        @JavascriptInterface
        public void speakText(String requestId, String text) {
            runOnUiThread(() -> startNativeTextToSpeech(requestId, text));
        }

        @JavascriptInterface
        public void stopText(String requestId) {
            runOnUiThread(() -> stopNativeTextToSpeech(requestId));
        }

        @JavascriptInterface
        public String getNotificationPresentationMode() {
            return MessageAlertNotifier.getPresentationMode(MainActivity.this);
        }

        @JavascriptInterface
        public void setNotificationPresentationMode(String mode) {
            MessageAlertNotifier.setPresentationMode(MainActivity.this, mode);
        }

        @JavascriptInterface
        public boolean hasNotificationAccess() {
            return isNotificationServiceEnabled();
        }

        @JavascriptInterface
        public boolean hasNotificationDisplayPermission() {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public boolean canUseFullScreenIntent() {
            if (Build.VERSION.SDK_INT < 34) return true;
            NotificationManager manager = getSystemService(NotificationManager.class);
            return manager != null && manager.canUseFullScreenIntent();
        }

        @JavascriptInterface
        public void openFullScreenIntentSettings() {
            if (Build.VERSION.SDK_INT < 34) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
                    .setData(Uri.parse("package:" + getPackageName()));
                startActivity(intent);
            });
        }

        @JavascriptInterface
        public void openNotificationAccessSettings() {
            runOnUiThread(MainActivity.this::openNotificationAccessSettings);
        }

        @JavascriptInterface
        public void openAppNotificationSettings() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                startActivity(intent);
            });
        }
    }

    private void checkNotificationPermission() {
        if (!isNotificationServiceEnabled() &&
            !getPreferences(Context.MODE_PRIVATE).getBoolean("notification_access_prompt_shown", false)) {
            getPreferences(Context.MODE_PRIVATE)
                .edit()
                .putBoolean("notification_access_prompt_shown", true)
                .apply();
            new AlertDialog.Builder(this)
                .setTitle("Nhận tin nhắn mới")
                .setMessage(
                    "Để Lá Chắn nhận tin nhắn mới khi bạn đang ở ứng dụng khác, hãy bật quyền Truy cập thông báo. " +
                    "Ứng dụng sẽ đọc nội dung hiện trong thông báo và hỏi bạn trước khi kiểm tra. " +
                    "Bạn có thể chọn “Để sau” và vẫn kiểm tra bằng cách dán tin hoặc chụp ảnh. " +
                    "Nếu Android báo cài đặt bị vô hiệu hóa: mở Thông tin ứng dụng > ⋮ > " +
                    "Cho phép cài đặt bị hạn chế, rồi thử lại."
                )
                .setPositiveButton("Mở cài đặt", (dialog, which) -> {
                    openNotificationAccessSettings();
                })
                .setNegativeButton("Để sau", null)
                .show();
        }
    }

    private void requestNotificationDisplayPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            !isNotificationServiceEnabled() ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED ||
            getPreferences(Context.MODE_PRIVATE).getBoolean(POST_NOTIFICATIONS_PROMPTED, false) ||
            notificationPermissionRequestInProgress) {
            return;
        }

        getPreferences(Context.MODE_PRIVATE)
            .edit()
            .putBoolean(POST_NOTIFICATIONS_PROMPTED, true)
            .apply();
        notificationPermissionRequestInProgress = true;
        requestPermissions(
            new String[] { Manifest.permission.POST_NOTIFICATIONS },
            REQUEST_POST_NOTIFICATIONS_PERMISSION
        );
    }

    private void openNotificationAccessSettings() {
        startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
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
        if (requestCode == REQUEST_NATIVE_SPEECH) {
            String requestId = activeSpeechRequestId;
            activeSpeechRequestId = null;
            if (TextUtils.isEmpty(requestId) || !isTrustedAppPage()) return;
            if (resultCode != RESULT_OK || data == null) {
                finishNativeSpeechRequest(requestId, "no-speech");
                return;
            }

            ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (matches == null || matches.isEmpty() || TextUtils.isEmpty(matches.get(0))) {
                finishNativeSpeechRequest(requestId, "no-match");
            } else {
                dispatchNativeSpeechEvent(requestId, "result", matches.get(0));
                dispatchNativeSpeechEvent(requestId, "end", "");
            }
            return;
        }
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
    public static boolean dispatchNotificationToWeb(String title, String content, String packageName) {
        MainActivity activity = instance;
        if (activity == null || !activity.activityResumed || activity.webView == null) return false;

        JSONObject payload = new JSONObject();
        try {
            payload.put("title", title);
            payload.put("content", content);
            payload.put("packageName", packageName);
        } catch (Exception error) {
            error.printStackTrace();
            return false;
        }

        activity.runOnUiThread(() -> activity.enqueueNotificationPayload(payload));
        return true;
    }

    private void enqueueNotificationPayload(JSONObject payload) {
        if (webPageLoaded) {
            deliverNotificationToWeb(payload);
            return;
        }
        replacePendingNotification(payload);
    }

    @Override
    protected void onResume() {
        super.onResume();
        activityResumed = true;
        requestNotificationDisplayPermissionIfNeeded();
    }

    @Override
    protected void onPause() {
        activityResumed = false;
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleFullScreenLaunch(intent);
        queueNotificationIntent(intent);
    }

    @Override
    protected void onDestroy() {
        if (pendingAudioPermissionRequest != null) {
            pendingAudioPermissionRequest.deny();
            pendingAudioPermissionRequest = null;
        }
        abortNativeSpeechRecognition(activeSpeechRequestId);
        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
            textToSpeech = null;
        }
        if (webView != null) webView.removeJavascriptInterface("LaChanSpeech");
        webPageLoaded = false;
        activityResumed = false;
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed(); // NOSONAR
        }
    }
}
