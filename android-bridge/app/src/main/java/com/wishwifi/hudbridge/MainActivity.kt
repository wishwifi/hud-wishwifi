package com.wishwifi.hudbridge

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var statusView: TextView
    private lateinit var webView: WebView

    private val bridgeListenerId = "activity"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(ContextCompat.getColor(this@MainActivity, R.color.bg))
            setPadding(dp(16), dp(14), dp(16), dp(8))
        }

        // 헤더
        val title = TextView(this).apply {
            text = "HUD 브릿지"
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.green))
            textSize = 21f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
        }
        val subtitle = TextView(this).apply {
            text = "내비 앱 알림 → hud.wishwifi.com · 127.0.0.1:8765"
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.muted))
            textSize = 11.5f
            setPadding(0, dp(2), 0, dp(10))
        }
        root.addView(title)
        root.addView(subtitle)

        statusView = TextView(this).apply {
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.text))
            textSize = 12.5f
            setLineSpacing(0f, 1.25f)
            setPadding(0, 0, 0, dp(10))
        }
        root.addView(statusView)

        // 버튼들
        val row1 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val btnPermission = makeButton("알림 접근 권한", primary = false) { openListenerSettings() }
        val btnStart = makeButton("브릿지 시작", primary = true) { startBridge() }
        val btnStop = makeButton("중지", primary = false) { stopBridge() }
        row1.addView(btnPermission, weightParams())
        row1.addView(btnStart, weightParams())
        row1.addView(btnStop, weightParams())
        root.addView(row1)

        val row2 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(6), 0, dp(8))
        }
        val btnReload = makeButton("HUD 새로고침", primary = false) {
            webView.reload()
            toast("HUD를 새로 불러옵니다")
        }
        val btnDemo = makeButton("테스트 값 보내기", primary = false) {
            val sample = NavUpdate(
                packageName = "com.locnall.KimGiSa",
                app = "kakaonavi",
                direction = "right",
                distance = 300,
                road = "테헤란로",
                eta = "오후 3:24",
                speed = 42,
                raw = "300m 후 우회전 · 테헤란로"
            )
            BridgeBus.push(sample)
            toast("웹 HUD로 테스트 값을 보냈습니다")
        }
        row2.addView(btnReload, weightParams())
        row2.addView(btnDemo, weightParams())
        root.addView(row2)

        // WebView
        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
            )
            setBackgroundColor(Color.BLACK)
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
                userAgentString = "$userAgentString HudBridge/1.0"
            }
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    view?.evaluateJavascript(
                        "window.hudBridgeStatus && hudBridgeStatus('브릿지 앱 연결됨')", null
                    )
                }

                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    return false
                }
            }
            loadUrl("https://hud.wishwifi.com/app.html")
        }
        root.addView(webView)

        setContentView(root)

        BridgeBus.addListener(bridgeListenerId) { update ->
            runOnUiThread {
                val json = update.toJson()
                webView.evaluateJavascript(
                    "window.hudBridgePush && window.hudBridgePush(${JSONObject.quote(json)})", null
                )
                statusView.text = statusText(lastUpdate = update)
            }
        }

        askNotificationPermission()
        refreshStatus()
    }

    override fun onResume() {
        super.onResume()
        refreshStatus()
    }

    override fun onDestroy() {
        BridgeBus.removeListener(bridgeListenerId)
        webView.destroy()
        super.onDestroy()
    }

    private fun makeButton(label: String, primary: Boolean, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            textSize = 12f
            isAllCaps = false
            setTextColor(if (primary) Color.parseColor("#04100A") else ContextCompat.getColor(this@MainActivity, R.color.text))
            backgroundTintList = android.content.res.ColorStateList.valueOf(
                if (primary) ContextCompat.getColor(this@MainActivity, R.color.green)
                else ContextCompat.getColor(this@MainActivity, R.color.panel)
            )
            setOnClickListener { onClick() }
        }
    }

    private fun weightParams(): LinearLayout.LayoutParams {
        val p = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        p.marginEnd = dp(6)
        return p
    }

    private fun openListenerSettings() {
        toast("목록에서 ‘HUD 브릿지’를 켜 주세요")
        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    private fun startBridge() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1001)
        }
        val intent = Intent(this, BridgeService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent)
        else startService(intent)
        toast("브릿지를 시작했습니다")
        refreshStatus()
    }

    private fun stopBridge() {
        stopService(Intent(this, BridgeService::class.java))
        toast("브릿지를 멈췄습니다")
        refreshStatus()
    }

    private fun askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1001)
        }
    }

    private fun refreshStatus() {
        statusView.text = statusText(null)
    }

    private fun statusText(lastUpdate: NavUpdate?): String {
        val listenerOn = NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
        val sb = StringBuilder()
        sb.append(if (listenerOn) "● 알림 접근 권한 켜짐" else "○ 알림 접근 권한 꺼짐 — ‘알림 접근 권한’을 눌러 켜세요")
        sb.append('\n')
        sb.append(if (BridgeService.isRunning) "● 브릿지 동작 중 · 127.0.0.1:8765" else "○ 브릿지 중지됨 — ‘브릿지 시작’을 누르세요")
        if (lastUpdate != null) {
            sb.append("\n최근: ").append(lastUpdate.app).append(' ')
            sb.append(lastUpdate.direction)
            lastUpdate.distance?.let { sb.append(" ${it}m") }
            lastUpdate.road?.let { sb.append(" · ").append(it) }
        }
        return sb.toString()
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
}
