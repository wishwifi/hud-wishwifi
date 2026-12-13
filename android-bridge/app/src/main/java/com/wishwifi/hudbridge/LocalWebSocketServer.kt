package com.wishwifi.hudbridge

import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import java.net.InetSocketAddress

/**
 * 127.0.0.1:8765 로컬 WebSocket 서버.
 * 외부 네트워크에 열지 않고, 같은 기기의 브라우저(웹 HUD)만 접속합니다.
 */
class LocalWebSocketServer(port: Int) : WebSocketServer(InetSocketAddress("127.0.0.1", port)) {

    @Volatile
    var clientCount: Int = 0
        private set

    init {
        isReuseAddr = true
        connectionLostTimeout = 30
    }

    override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
        clientCount = connections.count { it.isOpen }
        conn.send(hello())
    }

    override fun onClose(conn: WebSocket, code: Int, reason: String?, remote: Boolean) {
        clientCount = connections.count { it.isOpen }
    }

    override fun onMessage(conn: WebSocket, message: String) {
        // 브라우저 → 앱 방향은 지금은 핑 역할만 합니다.
        if (message.contains("\"ping\"")) {
            conn.send("{\"type\":\"pong\",\"ts\":${System.currentTimeMillis()}}")
        }
    }

    override fun onError(conn: WebSocket?, ex: Exception) {
        // 포트가 이미 열려 있거나 클라이언트가 끊긴 경우 — 조용히 넘어갑니다.
    }

    override fun onStart() {
        clientCount = 0
    }

    fun broadcastToAll(json: String) {
        connections.forEach { conn ->
            runCatching { if (conn.isOpen) conn.send(json) }
        }
    }

    private fun hello(): String =
        "{\"type\":\"hello\",\"app\":\"hud-bridge\",\"version\":\"1.0.0\",\"ts\":${System.currentTimeMillis()}}"
}
