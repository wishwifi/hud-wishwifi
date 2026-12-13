package com.wishwifi.hudbridge

/** 알림 리스너 → 서비스(WebSocket) · 액티비티(WebView) 로 값을 넘기는 간단한 버스. */
object BridgeBus {
    private val listeners = LinkedHashMap<String, (NavUpdate) -> Unit>()

    @Synchronized
    fun addListener(id: String, listener: (NavUpdate) -> Unit) {
        listeners[id] = listener
    }

    @Synchronized
    fun removeListener(id: String) {
        listeners.remove(id)
    }

    fun push(update: NavUpdate) {
        val snapshot: List<(NavUpdate) -> Unit>
        synchronized(this) { snapshot = listeners.values.toList() }
        snapshot.forEach {
            runCatching { it(update) }
        }
    }
}
