package com.wishwifi.hudbridge

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var statusView: TextView
    private lateinit var webView: WebView
    private lateinit var destInput: EditText
    private lateinit var navStatus: TextView
    private lateinit var voiceButton: Button
    private val navButtons = LinkedHashMap<String, Button>()

    private var selectedNav: String = "kakaonavi"
    private var speech: SpeechRecognizer? = null

    private val bridgeListenerId = "activity"
    private val prefs by lazy { getSharedPreferences("hudbridge", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        selectedNav = prefs.getString("nav_app", "kakaonavi") ?: "kakaonavi"

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(ContextCompat.getColor(this@MainActivity, R.color.bg))
            setPadding(dp(16), dp(14), dp(16), dp(6))
        }

        // 헤더
        val title = TextView(this).apply {
            text = "HUD 브릿지"
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.green))
            textSize = 21f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
        }
        val subtitle = TextView(this).apply {
            text = "음성 목적지 → 내비 앱 실행 · 안내 알림 → hud.wishwifi.com"
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.muted))
            textSize = 11.5f
            setPadding(0, dp(2), 0, dp(8))
        }
        root.addView(title)
        root.addView(subtitle)

        statusView = TextView(this).apply {
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.text))
            textSize = 12.5f
            setLineSpacing(0f, 1.25f)
            setPadding(0, 0, 0, dp(8))
        }
        root.addView(statusView)

        // ── 음성 길안내 ────────────────────────────────────────────────
        val navLabel = TextView(this).apply {
            text = "기본 내비 앱"
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.muted))
            textSize = 11.5f
            setPadding(0, dp(2), 0, dp(3))
        }
        root.addView(navLabel)

        val navRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        for (app in NavLauncher.APPS) {
            val btn = makeButton(app.label, primary = false) { selectNav(app.key) }
            btn.textSize = 11f
            navButtons[app.key] = btn
            navRow.addView(btn, weightParams())
        }
        root.addView(navRow)

        destInput = EditText(this).apply {
            hint = "목적지 (예: 강남역)"
            setHintTextColor(ContextCompat.getColor(this@MainActivity, R.color.muted))
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.text))
            textSize = 14f
            isSingleLine = true
            setPadding(dp(10), dp(6), dp(10), dp(6))
            backgroundTintList = android.content.res.ColorStateList.valueOf(
                ContextCompat.getColor(this@MainActivity, R.color.green_dim)
            )
        }
        val destParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        )
        destParams.topMargin = dp(6)
        root.addView(destInput, destParams)

        val voiceRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6), 0, dp(4))
        }
        voiceButton = makeButton("🎤 말로 목적지 입력", primary = true) { startVoiceInput() }
        val btnNav = makeButton("길안내 시작", primary = false) { launchSelectedNav() }
        voiceRow.addView(voiceButton, weightParams(2f))
        voiceRow.addView(btnNav, weightParams(1f))
        root.addView(voiceRow)

        navStatus = TextView(this).apply {
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.green_dim))
            textSize = 11.5f
            setLineSpacing(0f, 1.2f)
            setPadding(0, 0, 0, dp(4))
        }
        root.addView(navStatus)

        // ── 브릿지(HUD 전달) ──────────────────────────────────────────
        val row1 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(2), 0, 0)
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
            setPadding(0, dp(6), 0, dp(6))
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
                userAgentString = "$userAgentString HudBridge/1.1"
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

        updateNavButtons()
        askNotificationPermission()
        refreshStatus()

        BridgeBus.addListener(bridgeListenerId) { update ->
            runOnUiThread {
                val json = update.toJson()
                webView.evaluateJavascript(
                    "window.hudBridgePush && window.hudBridgePush(${JSONObject.quote(json)})", null
                )
                statusView.text = statusText(lastUpdate = update)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refreshStatus()
    }

    override fun onDestroy() {
        BridgeBus.removeListener(bridgeListenerId)
        speech?.destroy()
        speech = null
        webView.destroy()
        super.onDestroy()
    }

    // ── 음성 인식 ────────────────────────────────────────────────────

    private fun startVoiceInput() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQ_AUDIO)
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            navStatus.text = "이 기기에는 음성 인식 서비스가 없습니다. 목적지를 직접 입력해 주세요."
            return
        }

        speech?.destroy()
        speech = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    navStatus.text = "듣고 있습니다… 목적지를 말하세요."
                }

                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {
                    voiceButton.text = "🎤 말로 목적지 입력"
                    navStatus.text = "인식 중…"
                }

                override fun onError(error: Int) {
                    voiceButton.text = "🎤 말로 목적지 입력"
                    navStatus.text = speechErrorMessage(error)
                }

                override fun onResults(results: Bundle?) {
                    voiceButton.text = "🎤 말로 목적지 입력"
                    val text = results
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        ?.trim()
                    if (text.isNullOrEmpty()) {
                        navStatus.text = "목적지를 듣지 못했습니다. 다시 눌러 말해 주세요."
                        return
                    }
                    val dest = NavLauncher.cleanDestination(text)
                    destInput.setText(dest)
                    destInput.setSelection(dest.length)
                    navStatus.text = "“$text” → $dest"
                    launchSelectedNav()
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    val text = partialResults
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                    if (!text.isNullOrBlank()) navStatus.text = "듣는 중: $text"
                }

                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
        }

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "목적지를 말하세요")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        }
        voiceButton.text = "🎤 듣는 중… (말하세요)"
        runCatching { speech?.startListening(intent) }
            .onFailure {
                voiceButton.text = "🎤 말로 목적지 입력"
                navStatus.text = "음성 인식을 시작하지 못했습니다. 직접 입력해 주세요."
            }
    }

    private fun speechErrorMessage(error: Int): String = when (error) {
        SpeechRecognizer.ERROR_AUDIO -> "마이크 오류가 났습니다. 잠시 후 다시 시도해 주세요."
        SpeechRecognizer.ERROR_CLIENT -> "음성 인식을 시작하지 못했습니다. 다시 시도해 주세요."
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "마이크 권한이 필요합니다."
        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
            "음성 인식 서버에 연결하지 못했습니다. 직접 입력해 주세요."
        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
            "목적지를 듣지 못했습니다. 다시 눌러 말해 주세요."
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "음성 인식이 사용 중입니다. 잠시 후 다시 시도해 주세요."
        SpeechRecognizer.ERROR_SERVER -> "음성 인식 서버가 응답하지 않습니다. 직접 입력해 주세요."
        else -> "음성 인식에 실패했습니다. 다시 시도하거나 직접 입력해 주세요."
    }

    private fun launchSelectedNav() {
        val dest = destInput.text?.toString()?.trim().orEmpty()
        if (dest.isEmpty()) {
            navStatus.text = "목적지를 입력하거나 ‘말로 목적지 입력’을 눌러 주세요."
            return
        }
        navStatus.text = NavLauncher.start(this, selectedNav, dest)
    }

    private fun selectNav(key: String) {
        selectedNav = key
        prefs.edit().putString("nav_app", key).apply()
        updateNavButtons()
        navStatus.text = "기본 내비 앱: ${NavLauncher.app(key).label}"
    }

    private fun updateNavButtons() {
        for ((key, btn) in navButtons) {
            val on = key == selectedNav
            btn.setTextColor(
                if (on) Color.parseColor("#04100A") else ContextCompat.getColor(this, R.color.text)
            )
            btn.backgroundTintList = android.content.res.ColorStateList.valueOf(
                if (on) ContextCompat.getColor(this, R.color.green)
                else ContextCompat.getColor(this, R.color.panel)
            )
        }
    }

    // ── 브릿지 ──────────────────────────────────────────────────────

    private fun openListenerSettings() {
        toast("목록에서 ‘HUD 브릿지’를 켜 주세요")
        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    private fun startBridge() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFICATIONS)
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
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFICATIONS)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        when (requestCode) {
            REQ_AUDIO -> {
                if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
                    startVoiceInput()
                } else {
                    navStatus.text = "마이크 권한이 없으면 음성 입력을 쓸 수 없습니다. 목적지를 직접 입력해 주세요."
                }
            }
        }
        refreshStatus()
    }

    // ── UI 헬퍼 ─────────────────────────────────────────────────────

    private fun makeButton(label: String, primary: Boolean = false, onClick: () -> Unit): Button {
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

    private fun weightParams(weight: Float = 1f): LinearLayout.LayoutParams {
        val p = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weight)
        p.marginEnd = dp(5)
        return p
    }

    private fun refreshStatus() {
        statusView.text = statusText(null)
    }

    private fun statusText(lastUpdate: NavUpdate?): String {
        val listenerOn = NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
        val micOn = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        val sb = StringBuilder()
        sb.append(if (listenerOn) "● 알림 접근 권한 켜짐" else "○ 알림 접근 권한 꺼짐 — ‘알림 접근 권한’을 눌러 켜세요")
        sb.append('\n')
        sb.append(if (BridgeService.isRunning) "● 브릿지 동작 중 · 127.0.0.1:8765" else "○ 브릿지 중지됨 — ‘브릿지 시작’을 누르세요")
        sb.append('\n')
        sb.append(if (micOn) "● 마이크 권한 켜짐" else "○ 마이크 권한 꺼짐 — 음성 입력 시 허용을 눌러 주세요")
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

    companion object {
        private const val REQ_NOTIFICATIONS = 1001
        private const val REQ_AUDIO = 1002
    }
}
