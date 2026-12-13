package com.wishwifi.hudbridge

import android.app.Notification
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * 내비 앱 4종의 진행 중 알림만 읽어 방향·거리·도로명을 뽑아냅니다.
 * - 카카오내비 com.locnall.KimGiSa
 * - 네이버 지도 com.nhn.android.nmap
 * - 구글 맵   com.google.android.apps.maps
 * - 티맵      com.skt.tmap.ku
 * 다른 앱의 알림은 패키지 단계에서 걸러 아예 읽지 않습니다.
 */
class NavNotificationListener : NotificationListenerService() {

    private var lastJson: String = ""
    private var lastAt: Long = 0L

    override fun onListenerConnected() {
        super.onListenerConnected()
        // 연결되면 앱이 상태를 알 수 있게 빈 값 대신 환영 신호를 보내지 않고, 조용히 대기합니다.
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val notification = sbn ?: return
        val pkg = notification.packageName ?: return
        if (!NavParser.supported(pkg)) return

        val n: Notification = notification.notification ?: return
        val extras = n.extras ?: return

        val update = runCatching { NavParser.parse(pkg, extras) }.getOrNull() ?: return

        // 같은 내용이 1.5초 안에 반복되면 무시 (알림 갱신 폭주 방지)
        val json = update.toJson()
        val now = SystemClock.elapsedRealtime()
        if (json == lastJson && now - lastAt < 1500) return
        lastJson = json
        lastAt = now

        BridgeBus.push(update)
    }
}
