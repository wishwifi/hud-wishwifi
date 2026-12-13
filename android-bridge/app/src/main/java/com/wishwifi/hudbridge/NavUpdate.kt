package com.wishwifi.hudbridge

import org.json.JSONObject

/**
 * 내비 앱 알림에서 뽑아낸 한 줄 안내.
 * 웹 HUD(hud.wishwifi.com)가 그대로 받아 안경·미러 HUD에 표시하는 형식.
 */
data class NavUpdate(
    val packageName: String,
    val app: String,
    val direction: String,
    val distance: Int?,
    val road: String?,
    val eta: String?,
    val speed: Int?,
    val raw: String,
    val timestamp: Long = System.currentTimeMillis()
) {
    fun toJson(): String = JSONObject().apply {
        put("type", "nav")
        put("app", app)
        put("packageName", packageName)
        put("direction", direction)
        distance?.let { put("distance", it) }
        road?.takeIf { it.isNotBlank() }?.let { put("road", it) }
        eta?.takeIf { it.isNotBlank() }?.let { put("eta", it) }
        speed?.let { put("speed", it) }
        put("raw", raw)
        put("ts", timestamp)
    }.toString()
}
