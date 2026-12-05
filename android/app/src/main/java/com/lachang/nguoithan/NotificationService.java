package com.lachang.nguoithan;

import android.app.Notification;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.text.TextUtils;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class NotificationService extends NotificationListenerService {

    private static final Set<String> MESSAGE_PACKAGES = new HashSet<>(Arrays.asList(
        "com.facebook.orca",
        "com.facebook.katana",
        "com.zing.zalo",
        "com.google.android.apps.messaging",
        "com.android.mms",
        "com.samsung.android.messaging",
        "com.whatsapp",
        "org.telegram.messenger",
        "com.viber.voip"
    ));

    private static final String[] EXCLUDED_BANKING_PACKAGES = {
        "com.vcb", "com.vbi.vcb", "com.vietcombank.smartotp",
        "com.vnpay.bidv", "com.vietinbank.ipay", "com.mbmobile",
        "vn.com.techcombank.bb.app", "com.tpb.mb.gprsandroid",
        "com.vnpay.vpbank", "com.mservice.momotransfer",
        "vn.com.vng.zalopay", "com.viettel.viettelpay"
    };

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;

        String packageName = sbn.getPackageName();
        if (TextUtils.isEmpty(packageName)) return;

        Notification notification = sbn.getNotification();
        if (notification == null || !isSupportedMessageNotification(packageName, notification)) return;

        Bundle extras = notification.extras;
        if (extras == null) return;

        ExtractedMessage message = extractMessage(extras);
        if (message == null || isNotificationSummary(message.content)) return;

        String title = !TextUtils.isEmpty(message.sender)
            ? message.sender
            : extras.getString(Notification.EXTRA_TITLE, "");
        if (TextUtils.isEmpty(title)) title = "Người gửi tin nhắn";

        if (!MainActivity.dispatchNotificationToWeb(title, message.content, packageName)) {
            MessageAlertNotifier.show(this, title, message.content, packageName);
        }
    }

    private boolean isSupportedMessageNotification(String packageName, Notification notification) {
        String normalizedPackage = packageName.toLowerCase(Locale.ROOT);
        for (String bankPackage : EXCLUDED_BANKING_PACKAGES) {
            if (normalizedPackage.contains(bankPackage)) return false;
        }
        if ("com.facebook.katana".equals(normalizedPackage)) {
            Bundle extras = notification.extras;
            return Notification.CATEGORY_MESSAGE.equals(notification.category) ||
                (extras != null && extras.getParcelableArray(Notification.EXTRA_MESSAGES) != null);
        }
        return MESSAGE_PACKAGES.contains(normalizedPackage);
    }

    private ExtractedMessage extractMessage(Bundle extras) {
        Parcelable[] messageBundles = extras.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (messageBundles != null) {
            List<Notification.MessagingStyle.Message> messages =
                Notification.MessagingStyle.Message.getMessagesFromBundleArray(messageBundles);
            for (int index = messages.size() - 1; index >= 0; index--) {
                Notification.MessagingStyle.Message message = messages.get(index);
                CharSequence text = message.getText();
                if (!TextUtils.isEmpty(text) && !isNotificationSummary(text.toString())) {
                    CharSequence sender = message.getSender();
                    return new ExtractedMessage(
                        sender == null ? "" : sender.toString(),
                        text.toString().trim()
                    );
                }
            }
        }

        CharSequence[] textLines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
        if (textLines != null) {
            for (int index = textLines.length - 1; index >= 0; index--) {
                CharSequence line = textLines[index];
                if (!TextUtils.isEmpty(line) && !isNotificationSummary(line.toString())) {
                    return new ExtractedMessage("", line.toString().trim());
                }
            }
        }

        CharSequence bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (!TextUtils.isEmpty(bigText) && !isNotificationSummary(bigText.toString())) {
            return new ExtractedMessage("", bigText.toString().trim());
        }

        CharSequence text = extras.getCharSequence(Notification.EXTRA_TEXT);
        if (!TextUtils.isEmpty(text) && !isNotificationSummary(text.toString())) {
            return new ExtractedMessage("", text.toString().trim());
        }
        return null;
    }

    private static boolean isNotificationSummary(String content) {
        String normalized = Normalizer.normalize(content, Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "")
            .replace('đ', 'd')
            .replace('Đ', 'd')
            .toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9 ]", " ")
            .replaceAll("\\s+", " ")
            .trim();

        return normalized.matches(
            "^(?:\\d+\\s+)?(?:cuoc tro chuyen|cuoc hoi thoai|tin nhan moi|ban co (?:(?:\\d+|mot)\\s+)?tin nhan moi|bat dau cuoc tro chuyen|start (?:a )?conversation|new messages?|new conversations?|conversations?)$"
        );
    }

    private static final class ExtractedMessage {
        final String sender;
        final String content;

        ExtractedMessage(String sender, String content) {
            this.sender = sender;
            this.content = content;
        }
    }
}
