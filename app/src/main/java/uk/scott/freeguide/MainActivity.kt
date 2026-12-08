package uk.scott.freeguide

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL

/** WebView shell: serves the guide UI from assets, proxies the Freeview API (no CORS), launches player apps. */
class MainActivity : Activity() {
    private val host = "app.local"
    private val api by lazy {
        JSONObject(assets.open("web/config.json").bufferedReader().readText()).getString("guideApi")
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            addJavascriptInterface(Bridge(), "Android")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) =
                    if (r.url.host == host) serve(r.url) else null
            }
        }
        setContentView(web)
        web.requestFocus()
        web.loadUrl("https://$host/index.html")
    }

    private fun serve(u: Uri): WebResourceResponse = try {
        val path = u.path.orEmpty().trimStart('/')
        if (path == "api/tv-guide") {
            val c = URL("$api?${u.encodedQuery}").openConnection() as HttpURLConnection
            c.setRequestProperty("User-Agent", "Mozilla/5.0")
            WebResourceResponse("application/json", "utf-8", c.inputStream)
        } else {
            val mime = when (path.substringAfterLast('.')) {
                "html" -> "text/html"; "js" -> "application/javascript"
                "css" -> "text/css"; "json" -> "application/json"; else -> "application/octet-stream"
            }
            WebResourceResponse(mime, "utf-8", assets.open("web/$path"))
        }
    } catch (e: Exception) {
        WebResourceResponse("text/plain", "utf-8", 502, "Error", null, ByteArrayInputStream(e.toString().toByteArray()))
    }

    inner class Bridge {
        /** Installed launchable apps as [{pkg, label}]. */
        @JavascriptInterface
        fun apps(): String {
            val pm = packageManager
            val out = JSONArray()
            for (ai in pm.getInstalledApplications(0)) {
                val p = ai.packageName
                if (pm.getLeanbackLaunchIntentForPackage(p) != null || pm.getLaunchIntentForPackage(p) != null)
                    out.put(JSONObject().put("pkg", p).put("label", pm.getApplicationLabel(ai).toString()))
            }
            return out.toString()
        }

        /** Try a deep link into pkg (plain URL, or "intent:" URI to target a component), else just open the app. Returns "" on success, else an error. */
        @JavascriptInterface
        fun launch(pkg: String, url: String): String {
            val pm = packageManager
            val deepLink = when {
                url.isEmpty() -> null
                url.startsWith("intent:") -> runCatching { Intent.parseUri(url, Intent.URI_INTENT_SCHEME) }.getOrNull()
                else -> Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(pkg)
            }
            val tries = listOfNotNull(
                deepLink,
                pm.getLeanbackLaunchIntentForPackage(pkg) ?: pm.getLaunchIntentForPackage(pkg),
            )
            for (i in tries) try {
                startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return ""
            } catch (e: Exception) {}
            return "Couldn't open $pkg"
        }
    }
}
