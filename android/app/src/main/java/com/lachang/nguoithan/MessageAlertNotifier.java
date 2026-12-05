package com.lachang.nguoithan;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

final class MessageAlertNotifier {

    static final String PREFERENCES_NAME = "message_alert_preferences";
    static final String KEY_PRESENTATION_MODE = "presentation_mode";
    static final String MODE_NOTIFICATION = "notification";
    static final String MODE_FULLSCREEN = "fullscreen";
    static final String EXTRA_SENDER = "notification_sender";
    static final String EXTRA_CONTENT = "notification_content";
    static final String EXTRA_PACKAGE = "notification_package";
    static final String EXTRA_FULLSCREEN = "notification_fullscreen";

    private static final String CHANNEL_ID = "incoming_messages";

    private MessageAlertNotifier() {}

    static String getPresentationMode(Context context) {
        return context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
            .getString(KEY_PRESENTATION_MODE, MODE_NOTIFICATION);
    }

    static void setPresentationMode(Context context, String mode) {
        String safeMode = MODE_FULLSCREEN.equals(mode) ? MODE_FULLSCREEN : MODE_NOTIFICATION;
        context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PRESENTATION_MODE, safeMode)
            .apply();
    }

    static boolean show(Context context, String sender, String content, String packageName) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }

        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return false;
        createChannel(manager);

        int notificationId = (int) (System.currentTimeMillis() & 0x7fffffff);
        boolean fullscreenMode = MODE_FULLSCREEN.equals(getPresentationMode(context));
        Intent launchIntent = new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .setData(Uri.parse("lachan://message-alert/" + notificationId))
            .putExtra(EXTRA_SENDER, sender)
            .putExtra(EXTRA_CONTENT, content)
            .putExtra(EXTRA_PACKAGE, packageName)
            .putExtra(EXTRA_FULLSCREEN, fullscreenMode);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(context, CHANNEL_ID)
            : new Notification.Builder(context);
        builder
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Lá Chắn: Có tin nhắn mới")
            .setContentText("Chạm để xem và quyết định có kiểm tra tin nhắn hay không.")
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(new Notification.Builder(context)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Lá Chắn")
                .setContentText("Có tin nhắn mới cần bạn xem.")
                .build())
            .setCategory(Notification.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setPriority(Notification.PRIORITY_HIGH);
        }

        if (fullscreenMode && canUseFullScreenIntent(manager)) {
            builder.setFullScreenIntent(pendingIntent, true);
        }

        manager.notify(notificationId, builder.build());
        return true;
    }

    private static boolean canUseFullScreenIntent(NotificationManager manager) {
        return Build.VERSION.SDK_INT < 34 || manager.canUseFullScreenIntent();
    }

    private static void createChannel(NotificationManager manager) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Cảnh báo tin nhắn mới",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Nhắc bạn khi có tin nhắn mới cần kiểm tra.");
        channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        manager.createNotificationChannel(channel);
    }
}
