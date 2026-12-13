package com.wishwifi.hudbridge

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * 로컬 WebSocket 서버를 유지하는 포그라운드 서비스.
 * 내비 앱 알림이 오면 BridgeBus를 통해 이 서비스로 전달되고,
 * 접속한 웹 HUD(브라우저/WebView)로 그대로 브로드캐스트됩니다.
 */
class BridgeService : Service() {

    companion object {
        const val PORT = 8765
        private const val CHANNEL_ID = "hud_bridge"
        private const val NOTI_ID = 8765

        @Volatile
        var isRunning: Boolean = false
            private set
    }

    private var server: LocalWebSocketServer? = null
    private val listenerId = "websocket"

    override fun onCreate() {
        super.onCreate()
        createChannel()
        BridgeBus.addListener(listenerId) { update ->
            server?.broadcastToAll(update.toJson())
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startAsForeground()
        if (server == null) {
            val s = LocalWebSocketServer(PORT)
            runCatching { s.start() }
            server = s
        }
        isRunning = true
        return START_STICKY
    }

    override fun onDestroy() {
        BridgeBus.removeListener(listenerId)
        runCatching { server?.stop() }
        server = null
        isRunning = false
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startAsForeground() {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this, NOTI_ID, notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            )
        } else {
            startForeground(NOTI_ID, notification)
        }
    }

    private fun buildNotification(): Notification {
        val open = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("HUD 브릿지 동작 중")
            .setContentText("내비 알림을 127.0.0.1:$PORT 로 전달합니다")
            .setSmallIcon(R.drawable.ic_notification)
            .setOngoing(true)
            .setContentIntent(open)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            val channel = NotificationChannel(CHANNEL_ID, "HUD 브릿지", NotificationManager.IMPORTANCE_LOW)
            channel.description = "내비 알림을 웹 HUD로 전달하는 동안 표시됩니다."
            nm.createNotificationChannel(channel)
        }
    }
}
