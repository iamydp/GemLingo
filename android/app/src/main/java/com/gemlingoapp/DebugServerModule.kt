package com.gemlingoapp

import android.net.wifi.WifiManager
import android.content.Context
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import fi.iki.elonen.NanoHTTPD
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class DebugServerModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName() = "DebugServer"

    private var server: OpenAIServer? = null
    private val pendingLatches = ConcurrentHashMap<String, CountDownLatch>()
    private val pendingResults = ConcurrentHashMap<String, InferenceResult>()

    data class InferenceResult(
        val text: String,
        val promptTokens: Int,
        val completionTokens: Int
    )

    @ReactMethod
    fun startServer(port: Int, promise: Promise) {
        try {
            server?.stop()
            val s = OpenAIServer(port)
            s.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false)
            server = s
            promise.resolve(getLocalIpAddress())
        } catch (e: Exception) {
            promise.reject("START_FAILED", e.message)
        }
    }

    @ReactMethod
    fun stopServer(promise: Promise) {
        server?.stop()
        server = null
        // Release all waiting requests
        pendingLatches.forEach { (_, latch) -> latch.countDown() }
        pendingLatches.clear()
        pendingResults.clear()
        promise.resolve(null)
    }

    @ReactMethod
    fun sendInferenceResult(requestId: String, text: String, promptTokens: Int, completionTokens: Int) {
        pendingResults[requestId] = InferenceResult(text, promptTokens, completionTokens)
        pendingLatches[requestId]?.countDown()
    }

    @ReactMethod
    fun addListener(eventName: String?) {}
    @ReactMethod
    fun removeListeners(count: Int?) {}

    private fun emitEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    private fun getLocalIpAddress(): String {
        return try {
            val wifiManager = reactApplicationContext.applicationContext
                .getSystemService(Context.WIFI_SERVICE) as WifiManager
            val ip = wifiManager.connectionInfo.ipAddress
            "${ip and 0xff}.${ip shr 8 and 0xff}.${ip shr 16 and 0xff}.${ip shr 24 and 0xff}"
        } catch (e: Exception) {
            "0.0.0.0"
        }
    }

    private inner class OpenAIServer(port: Int) : NanoHTTPD("0.0.0.0", port) {

        override fun serve(session: IHTTPSession): Response {
            val uri = session.uri
            val method = session.method

            // CORS preflight
            if (method == Method.OPTIONS) {
                return newFixedLengthResponse(Response.Status.OK, "text/plain", "").apply {
                    addCorsHeaders(this)
                }
            }

            // GET /v1/models
            if (method == Method.GET && uri == "/v1/models") {
                val body = JSONObject().apply {
                    put("object", "list")
                    put("data", JSONArray().apply {
                        put(JSONObject().apply {
                            put("id", "gemma-4-e2b-it")
                            put("object", "model")
                            put("owned_by", "google")
                        })
                    })
                }
                return jsonResponse(Response.Status.OK, body)
            }

            // POST /v1/chat/completions
            if (method == Method.POST && uri == "/v1/chat/completions") {
                return handleChatCompletions(session)
            }

            // GET / - server info
            if (method == Method.GET && (uri == "/" || uri == "")) {
                val body = JSONObject().apply {
                    put("name", "GemLingo Debug Server")
                    put("model", "gemma-4-e2b-it")
                    put("endpoints", JSONArray().apply {
                        put("/v1/models")
                        put("/v1/chat/completions")
                    })
                }
                return jsonResponse(Response.Status.OK, body)
            }

            return jsonResponse(Response.Status.NOT_FOUND, JSONObject().apply {
                put("error", JSONObject().apply {
                    put("message", "Not found: $uri")
                    put("type", "invalid_request_error")
                })
            })
        }

        private fun handleChatCompletions(session: IHTTPSession): Response {
            // Parse request body
            val bodyMap = HashMap<String, String>()
            session.parseBody(bodyMap)
            val rawBody = bodyMap["postData"] ?: ""

            val reqJson: JSONObject
            try {
                reqJson = JSONObject(rawBody)
            } catch (e: Exception) {
                return jsonResponse(Response.Status.BAD_REQUEST, JSONObject().apply {
                    put("error", JSONObject().apply {
                        put("message", "Invalid JSON body")
                        put("type", "invalid_request_error")
                    })
                })
            }

            // Extract messages and build prompt
            val messages = reqJson.optJSONArray("messages") ?: JSONArray()
            val promptParts = mutableListOf<String>()
            for (i in 0 until messages.length()) {
                val msg = messages.getJSONObject(i)
                val role = msg.optString("role", "user")
                val content = msg.optString("content", "")
                if (role == "system") {
                    promptParts.add(0, content)
                } else if (role == "user") {
                    promptParts.add(content)
                }
            }
            val prompt = promptParts.joinToString("\n\n")

            if (prompt.isBlank()) {
                return jsonResponse(Response.Status.BAD_REQUEST, JSONObject().apply {
                    put("error", JSONObject().apply {
                        put("message", "No user message provided")
                        put("type", "invalid_request_error")
                    })
                })
            }

            // Send to JS for inference
            val requestId = UUID.randomUUID().toString()
            val latch = CountDownLatch(1)
            pendingLatches[requestId] = latch

            val params = Arguments.createMap().apply {
                putString("requestId", requestId)
                putString("prompt", prompt)
            }
            emitEvent("onInferenceRequest", params)

            // Wait for JS to complete inference (timeout 120s)
            val completed = latch.await(120, TimeUnit.SECONDS)
            pendingLatches.remove(requestId)

            if (!completed) {
                pendingResults.remove(requestId)
                return jsonResponse(Response.Status.INTERNAL_ERROR, JSONObject().apply {
                    put("error", JSONObject().apply {
                        put("message", "Inference timeout")
                        put("type", "server_error")
                    })
                })
            }

            val result = pendingResults.remove(requestId)
                ?: return jsonResponse(Response.Status.INTERNAL_ERROR, JSONObject().apply {
                    put("error", JSONObject().apply {
                        put("message", "No model loaded")
                        put("type", "server_error")
                    })
                })

            // Build OpenAI-compatible response
            val response = JSONObject().apply {
                put("id", "chatcmpl-$requestId")
                put("object", "chat.completion")
                put("created", System.currentTimeMillis() / 1000)
                put("model", "gemma-4-e2b-it")
                put("choices", JSONArray().apply {
                    put(JSONObject().apply {
                        put("index", 0)
                        put("message", JSONObject().apply {
                            put("role", "assistant")
                            put("content", result.text)
                        })
                        put("finish_reason", "stop")
                    })
                })
                put("usage", JSONObject().apply {
                    put("prompt_tokens", result.promptTokens)
                    put("completion_tokens", result.completionTokens)
                    put("total_tokens", result.promptTokens + result.completionTokens)
                })
            }

            return jsonResponse(Response.Status.OK, response)
        }

        private fun jsonResponse(status: Response.Status, body: JSONObject): Response {
            return newFixedLengthResponse(status, "application/json", body.toString()).apply {
                addCorsHeaders(this)
            }
        }

        private fun addCorsHeaders(response: Response) {
            response.addHeader("Access-Control-Allow-Origin", "*")
            response.addHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            response.addHeader("Access-Control-Allow-Headers", "Content-Type, Authorization")
        }
    }
}
