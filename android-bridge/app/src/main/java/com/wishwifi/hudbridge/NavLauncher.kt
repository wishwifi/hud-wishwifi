package com.wishwifi.hudbridge

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri

/**
 * 음성/키보드로 받은 목적지 이름을 내비 앱 4종 중 하나로 넘깁니다.
 *
 * - 카카오내비 kakaonavi:// —— 공식 URL 스킴이 공개되어 있지 않아 목적지가 자동 입력되지
 *   않을 수 있습니다. 그 경우를 대비해 목적지를 클립보드에 복사해 두고 앱을 엽니다.
 * - 네이버 지도 nmap://search?query=… (공식)
 * - 구글 맵   google.navigation:q=… (공식)
 * - 티맵      tmap://search?name=… (비공식이지만 널리 쓰임)
 * 앱이 설치되어 있지 않으면 Play 스토어 설치 화면을 엽니다. 읽기 전용 조회만 하며
 * 어떤 값도 기기 밖으로 보내지 않습니다(내비 앱 자체가 목적지를 처리).
 */
object NavLauncher {

    data class NavApp(val key: String, val label: String, val pkg: String)

    val APPS: List<NavApp> = listOf(
        NavApp("kakaonavi", "카카오내비", "com.locnall.KimGiSa"),
        NavApp("navermap", "네이버 지도", "com.nhn.android.nmap"),
        NavApp("googlemaps", "구글 맵", "com.google.android.apps.maps"),
        NavApp("tmap", "티맵", "com.skt.tmap.ku")
    )

    fun app(key: String?): NavApp = APPS.firstOrNull { it.key == key } ?: APPS[0]

    fun isInstalled(context: Context, pkg: String): Boolean = try {
        context.packageManager.getPackageInfo(pkg, 0)
        true
    } catch (e: PackageManager.NameNotFoundException) {
        false
    }

    /** 음성 인식 문장에서 군더더기를 걷어내 목적지 이름만 남깁니다. */
    fun cleanDestination(text: String): String {
        var t = text.trim().trim('"', '\'', '.', ',', '!', '?', '。', '！', '？')
        val suffixes = listOf(
            "까지 안내해줘", "으로 안내해줘", "로 안내해줘", "까지 길안내", "으로 가줘", "로 가줘",
            "으로 가자", "로 가자", "길안내해줘", "안내해줘", "검색해줘", "찾아줘", "가줘", "가자"
        )
        for (s in suffixes) {
            if (t.endsWith(s) && t.length > s.length + 1) {
                t = t.dropLast(s.length).trim()
                break
            }
        }
        return t
    }

    /**
     * 선택한 내비 앱을 목적지와 함께 실행합니다.
     * @return 화면에 보여 줄 한 줄 결과 설명
     */
    fun start(context: Context, key: String?, destination: String): String {
        val dest = cleanDestination(destination)
        if (dest.isEmpty()) return "목적지를 먼저 입력하거나 말해 주세요."
        val app = app(key)
        val q = Uri.encode(dest)

        if (!isInstalled(context, app.pkg)) {
            openStore(context, app.pkg)
            return "${app.label}이(가) 설치되어 있지 않아 Play 스토어를 열었습니다."
        }

        val candidates: List<Intent> = when (app.key) {
            "kakaonavi" -> listOf(
                uriIntent("kakaonavi://navigate?name=$q"),
                uriIntent("kakaonavi://search?query=$q"),
                uriIntent("kakaonavi://")
            )
            "navermap" -> listOf(
                uriIntent("nmap://search?query=$q&appname=${context.packageName}"),
                uriIntent("nmap://route/car?dname=$q&appname=${context.packageName}")
            )
            "googlemaps" -> listOf(
                uriIntent("google.navigation:q=$q"),
                uriIntent("https://www.google.com/maps/dir/?api=1&destination=$q")
            )
            else -> listOf(
                uriIntent("tmap://search?name=$q"),
                uriIntent("tmap://route?goalname=$q&referrer=com.skt.Tmap")
            )
        }

        for (intent in candidates) {
            intent.setPackage(app.pkg)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (intent.resolveActivity(context.packageManager) == null) continue
            if (runCatching { context.startActivity(intent) }.isSuccess) {
                return when (app.key) {
                    "kakaonavi" -> {
                        copyToClipboard(context, dest)
                        "${app.label}을(를) 열었습니다. 목적지 '$dest'를 클립보드에 복사했으니 검색창에 붙여넣으세요."
                    }
                    else -> "${app.label}에서 '$dest' 길안내를 시작합니다."
                }
            }
        }

        // 스킴이 막혀 있으면 앱만이라도 엽니다.
        val launch = context.packageManager.getLaunchIntentForPackage(app.pkg)
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            copyToClipboard(context, dest)
            runCatching { context.startActivity(launch) }
            return "${app.label}을(를) 열었습니다. 목적지 '$dest'를 클립보드에 복사했습니다."
        }

        openStore(context, app.pkg)
        return "${app.label}을(를) 실행하지 못해 Play 스토어를 열었습니다."
    }

    private fun uriIntent(uri: String): Intent = Intent(Intent.ACTION_VIEW, Uri.parse(uri))

    private fun copyToClipboard(context: Context, text: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        runCatching { cm.setPrimaryClip(ClipData.newPlainText("HUD 목적지", text)) }
    }

    private fun openStore(context: Context, pkg: String) {
        val market = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (runCatching { context.startActivity(market) }.isFailure) {
            runCatching {
                context.startActivity(
                    Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=$pkg")
                    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
        }
    }
}
