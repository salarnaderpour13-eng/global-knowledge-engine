package org.gke.mobile

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.zip.GZIPInputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread
import org.json.JSONObject
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class MainActivity : Activity() {
    private val prefs by lazy { getSharedPreferences("gke", MODE_PRIVATE) }
    private var workspace: WebView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(8, 13, 21)
        window.navigationBarColor = Color.rgb(8, 13, 21)

        workspace = WebView(this).apply {
            setBackgroundColor(Color.rgb(8, 13, 21))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = false
            settings.allowFileAccessFromFileURLs = false
            settings.allowUniversalAccessFromFileURLs = false
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val target = request?.url?.toString() ?: return true
                    return !target.startsWith("file:///android_asset/gke/") && target != "about:blank"
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(CloudBridge(), "GKE_NATIVE")
        }
        setContentView(workspace)
        workspace?.loadUrl("file:///android_asset/gke/index.html")
    }

    override fun onDestroy() {
        workspace?.apply {
            stopLoading()
            removeJavascriptInterface("GKE_NATIVE")
            loadUrl("about:blank")
            destroy()
        }
        workspace = null
        super.onDestroy()
    }

    private inner class CloudBridge {
        @JavascriptInterface
        fun getBackendUrl(): String =
            prefs.getString("backend", DEFAULT_BACKEND) ?: DEFAULT_BACKEND

        @JavascriptInterface
        fun getApiToken(): String = loadToken()

        @JavascriptInterface
        fun saveCloudCredentials(base: String, secret: String): Boolean =
            storeWebCredentials(base, secret)

        @JavascriptInterface
        fun getModelProviders(): String = loadEncryptedPreference("models_cipher", "models_iv", "[]")

        @JavascriptInterface
        fun saveModelProviders(payload: String): Boolean = saveEncryptedPreference("models_cipher", "models_iv", payload, 250_000)

        @JavascriptInterface
        fun gunzipBase64(payload: String): String {
            if (payload.length > 4_000_000) return ""
            return try {
                val compressed = Base64.decode(payload, Base64.NO_WRAP)
                val output = ByteArrayOutputStream()
                GZIPInputStream(ByteArrayInputStream(compressed)).use { input ->
                    val buffer = ByteArray(16_384)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        if (output.size() + count > 32_000_000) return ""
                        output.write(buffer, 0, count)
                    }
                }
                String(output.toByteArray(), Charsets.UTF_8)
            } catch (_: Exception) {
                ""
            }
        }

        @JavascriptInterface
        fun requestModel(payload: String, requestId: String) {
            if (payload.length > 100_000 || requestId.length > 100) return
            thread {
                val result = try {
                    JSONObject().put("ok", true).put("text", callModel(JSONObject(payload))).toString()
                } catch (e: Exception) {
                    JSONObject().put("ok", false).put("error", (e.message ?: "model_request_failed").take(500)).toString()
                }
                runOnUiThread {
                    val safeId = JSONObject.quote(requestId)
                    val safeResult = JSONObject.quote(result)
                    workspace?.evaluateJavascript("window.gkeNativeResolve && window.gkeNativeResolve($safeId,$safeResult)", null)
                }
            }
        }
    }

    private fun storeWebCredentials(base: String, secret: String): Boolean {
        val safeBase = base.trim().trimEnd('/')
        if (!safeBase.startsWith("https://")) return false
        prefs.edit().putString("backend", safeBase).apply()
        if (secret.isBlank()) return true

        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
            val encrypted = cipher.doFinal(secret.toByteArray(Charsets.UTF_8))
            prefs.edit()
                .putString("token_cipher", Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .putString("token_iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .remove("token")
                .apply()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun saveEncryptedPreference(cipherKey: String, ivKey: String, value: String, maxChars: Int = 16_384): Boolean {
        if (value.length > maxChars) return false
        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
            val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
            prefs.edit()
                .putString(cipherKey, Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .putString(ivKey, Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .apply()
            true
        } catch (_: Exception) { false }
    }

    private fun loadEncryptedPreference(cipherKey: String, ivKey: String, fallback: String): String {
        val encrypted = prefs.getString(cipherKey, null) ?: return fallback
        val iv = prefs.getString(ivKey, null) ?: return fallback
        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)))
            String(cipher.doFinal(Base64.decode(encrypted, Base64.NO_WRAP)), Charsets.UTF_8)
        } catch (_: Exception) { fallback }
    }

    private fun callModel(input: JSONObject): String {
        val protocol = input.optString("protocol")
        val endpoint = input.optString("endpoint")
        val model = input.optString("model")
        val key = input.optString("apiKey")
        val prompt = input.optString("prompt")
        val maxTokens = input.optInt("maxTokens", 120).coerceIn(16, 4096)
        val localEndpoint = Regex("^http://(localhost|127\\.0\\.0\\.1)(:\\d+)?/").containsMatchIn(endpoint)
        if (model.isBlank() || prompt.isBlank() || (key.isBlank() && !(localEndpoint && protocol == "openai"))) throw IllegalArgumentException("مدل، پیام یا کلید API سرویس ابری خالی است.")
        if (!endpoint.startsWith("https://") && !localEndpoint) {
            throw IllegalArgumentException("فقط HTTPS یا endpoint محلی localhost مجاز است.")
        }
        var urlText = endpoint
        val headers = linkedMapOf("Content-Type" to "application/json", "Accept" to "application/json")
        val body = JSONObject()
        when (protocol) {
            "openai" -> {
                if (key.isNotBlank()) headers["Authorization"] = "Bearer $key"
                body.put("model", model).put("max_tokens", maxTokens).put("messages", org.json.JSONArray().put(JSONObject().put("role", "user").put("content", prompt)))
            }
            "anthropic" -> {
                headers["x-api-key"] = key
                headers["anthropic-version"] = "2023-06-01"
                body.put("model", model).put("max_tokens", maxTokens).put("messages", org.json.JSONArray().put(JSONObject().put("role", "user").put("content", prompt)))
            }
            "gemini" -> {
                urlText = urlText.replace("{model}", java.net.URLEncoder.encode(model, "UTF-8"))
                urlText += (if (urlText.contains("?")) "&" else "?") + "key=" + java.net.URLEncoder.encode(key, "UTF-8")
                body.put("contents", org.json.JSONArray().put(JSONObject().put("parts", org.json.JSONArray().put(JSONObject().put("text", prompt)))))
                body.put("generationConfig", JSONObject().put("maxOutputTokens", maxTokens).put("temperature", 0.2))
            }
            else -> throw IllegalArgumentException("پروتکل API ناشناخته است.")
        }
        val connection = (URL(urlText).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 60_000
            instanceFollowRedirects = false
            doOutput = true
            headers.forEach { (name, value) -> setRequestProperty(name, value) }
        }
        try {
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
            val response = JSONObject(raw)
            if (code !in 200..299) {
                val detail = response.optJSONObject("error")?.optString("message") ?: response.optString("message", "HTTP $code")
                throw IllegalStateException("خطای ارائه‌دهنده: ${detail.take(400)}")
            }
            return when (protocol) {
                "openai" -> response.optJSONArray("choices")?.optJSONObject(0)?.optJSONObject("message")?.optString("content") ?: raw
                "anthropic" -> response.optJSONArray("content")?.let { arr -> (0 until arr.length()).mapNotNull { arr.optJSONObject(it)?.takeIf { x -> x.optString("type") == "text" }?.optString("text") }.joinToString("\n") } ?: raw
                else -> response.optJSONArray("candidates")?.optJSONObject(0)?.optJSONObject("content")?.optJSONArray("parts")?.let { arr -> (0 until arr.length()).mapNotNull { arr.optJSONObject(it)?.optString("text") }.joinToString("\n") } ?: raw
            }
        } finally { connection.disconnect() }
    }

    private fun loadToken(): String {
        val encrypted = prefs.getString("token_cipher", null)
        val iv = prefs.getString("token_iv", null)
        if (encrypted != null && iv != null) {
            return try {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(
                    Cipher.DECRYPT_MODE,
                    getOrCreateKey(),
                    GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP))
                )
                String(
                    cipher.doFinal(Base64.decode(encrypted, Base64.NO_WRAP)),
                    Charsets.UTF_8
                )
            } catch (_: Exception) {
                ""
            }
        }

        // Migrate only from the legacy preference slot, then remove the plaintext value.
        val legacy = prefs.getString("token", "") ?: ""
        if (legacy.isNotEmpty()) prefs.edit().remove("token").apply()
        return legacy
    }

    private fun getOrCreateKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    companion object {
        private const val KEY_ALIAS = "gke_api_token_aes"
        private const val DEFAULT_BACKEND = "https://gke-mobile.gke-global-knowledge.workers.dev"
    }
}
