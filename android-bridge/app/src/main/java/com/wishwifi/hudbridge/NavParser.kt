package com.wishwifi.hudbridge

import android.app.Notification
import android.os.Bundle

/**
 * 내비 앱 알림 문구 → 방향·남은 거리·도로명·도착 시각·속도.
 *
 * 카카오내비·네이버 지도·구글 맵·티맵은 각자 다른 문구를 쓰기 때문에
 *  · 방향: 한/영 낱말 + 아이콘 설명
 *  · 거리: "300m", "1.2km", "300미터"
 *  · 도로명: "…대로/…로/…길", 고속도로, IC/JC
 *  · 도착 시각: "오후 3:20", "15:20 도착"
 *  · 속도: "42km/h"
 * 를 차례로 훑어 가장 그럴듯한 값을 고릅니다.
 */
object NavParser {

    val PACKAGES: Map<String, String> = mapOf(
        "com.locnall.KimGiSa" to "kakaonavi",
        "com.nhn.android.nmap" to "navermap",
        "com.google.android.apps.maps" to "googlemaps",
        "com.skt.tmap.ku" to "tmap"
    )

    fun supported(pkg: String): Boolean = PACKAGES.containsKey(pkg)

    fun parse(pkg: String, extras: Bundle): NavUpdate? {
        val parts = ArrayList<String>(6)
        extras.getCharSequence(Notification.EXTRA_TITLE)?.let { parts.add(it.toString()) }
        extras.getCharSequence(Notification.EXTRA_TEXT)?.let { parts.add(it.toString()) }
        extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.let { parts.add(it.toString()) }
        extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.let { parts.add(it.toString()) }
        extras.getCharSequence(Notification.EXTRA_SUMMARY_TEXT)?.let { parts.add(it.toString()) }
        extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.forEach { line ->
            line?.toString()?.takeIf { it.isNotBlank() }?.let { parts.add(it) }
        }
        val raw = parts.joinToString(" · ").replace(Regex("\\s+"), " ").trim()
        if (raw.isEmpty()) return null

        val direction = detectDirection(raw)
        val distance = detectDistance(raw)
        // 방향도 거리도 없으면 내비 안내로 보지 않습니다.
        if (direction == null && distance == null) return null
        // "안내 중"만 있는 알림은 직진으로 도배하지 않도록 거리 없는 직진은 버립니다.
        if (direction == "straight" && distance == null && detectEta(raw) == null) return null

        return NavUpdate(
            packageName = pkg,
            app = PACKAGES[pkg] ?: "bridge",
            direction = direction ?: "straight",
            distance = distance,
            road = detectRoad(raw),
            eta = detectEta(raw),
            speed = detectSpeed(raw),
            raw = raw
        )
    }

    private fun detectDirection(text: String): String? {
        val t = text.lowercase()
        return when {
            t.contains("유턴") || t.contains("u-turn") || t.contains("uturn") -> "uTurnLeft"
            t.contains("급좌") || t.contains("sharp left") -> "sharpLeft"
            t.contains("급우") || t.contains("sharp right") -> "sharpRight"
            t.contains("좌측") || t.contains("slight left") || t.contains("keep left") -> "slightLeft"
            t.contains("우측") || t.contains("slight right") || t.contains("keep right") -> "slightRight"
            t.contains("좌회전") || t.contains("왼쪽") || t.contains("turn left") -> "left"
            t.contains("우회전") || t.contains("오른쪽") || t.contains("turn right") -> "right"
            t.contains("합류") || t.contains("진입") || t.contains("merge") ||
                t.contains("ramp") || t.contains("나들목") -> "merge"
            t.contains("도착") || t.contains("arrive") || t.contains("destination") -> "arrive"
            t.contains("직진") || t.contains("straight") || t.contains("continue") -> "straight"
            else -> null
        }
    }

    private val distanceRegex = Regex("(\\d+(?:[.,]\\d+)?)\\s*(킬로미터|키로미터|km|미터|m)(?![a-zA-Z])", RegexOption.IGNORE_CASE)

    private fun detectDistance(text: String): Int? {
        val m = distanceRegex.find(text) ?: return null
        val value = m.groupValues[1].replace(",", ".").toDoubleOrNull() ?: return null
        val unit = m.groupValues[2].lowercase()
        val meters = if (unit == "km" || unit.startsWith("킬로") || unit.startsWith("키로")) value * 1000 else value
        if (meters < 0 || meters > 2_000_000) return null
        return meters.toInt()
    }

    private val etaRegex = Regex("(오전|오후)\\s*\\d{1,2}:\\d{2}|\\d{1,2}:\\d{2}\\s*도착")

    private fun detectEta(text: String): String? {
        val m = etaRegex.find(text) ?: return null
        return m.value.replace("도착", "").trim()
    }

    private val speedRegex = Regex("(\\d{2,3})\\s*(?:km/h|kmh|키로|km\\b)", RegexOption.IGNORE_CASE)

    private fun detectSpeed(text: String): Int? {
        val m = speedRegex.find(text) ?: return null
        val v = m.groupValues[1].toIntOrNull() ?: return null
        return if (v in 1..300) v else null
    }

    private val roadRegexes = listOf(
        Regex("[가-힣A-Za-z0-9]{1,12}(?:고속도로|대로|로|길)(?![가-힣])"),
        Regex("(?:IC|JC|TG|톨게이트)\\s?[가-힣A-Za-z0-9]{0,8}"),
        Regex("(?:onto|toward)\\s+([A-Za-z0-9 .'-]{2,40})", RegexOption.IGNORE_CASE)
    )

    private val roadNoise = setOf(
        "좌회전", "우회전", "직진", "유턴", "도착", "안내", "경로", "출발", "지도", "내비",
        "진행", "운행", "주행", "거리", "목적지", "현재", "다음", "남은", "회전"
    )

    private fun detectRoad(text: String): String? {
        for (re in roadRegexes) {
            for (m in re.findAll(text)) {
                var candidate = m.groupValues[0].trim()
                if (re.pattern.contains("onto")) {
                    candidate = m.groupValues[1].trim()
                }
                candidate = candidate.trim(' ', ',', '.', '·', '-')
                if (candidate.length < 2) continue
                if (roadNoise.any { candidate == it }) continue
                if (candidate.all { it.isDigit() }) continue
                return candidate
            }
        }
        return null
    }
}
