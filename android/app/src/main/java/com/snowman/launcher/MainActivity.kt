package com.snowman.launcher

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.util.zip.ZipInputStream

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val pickZipRequest = 4101
    private val prefs by lazy { getSharedPreferences("snowman", MODE_PRIVATE) }
    private val instanceRoot by lazy { File(filesDir, "instances/WINTER") }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = true
        web.settings.allowContentAccess = true
        web.webViewClient = WebViewClient()
        web.webChromeClient = WebChromeClient()
        web.addJavascriptInterface(AndroidBridge(), "SnowmanAndroid")
        setContentView(web)
        web.loadUrl("file:///android_asset/index.html")
    }

    inner class AndroidBridge {
        @JavascriptInterface fun platform() = "android"
        @JavascriptInterface fun savedUsername() = prefs.getString("guest", "") ?: ""
        @JavascriptInterface fun setGuest(name: String): String {
            val clean = name.trim()
            if (!clean.matches(Regex("[A-Za-z0-9_]{1,16}"))) return JSONObject().put("ok", false).put("message", "Use 1–16 letters, numbers, or underscores.").toString()
            prefs.edit().putString("guest", clean).apply()
            return JSONObject().put("ok", true).put("username", clean).toString()
        }
        @JavascriptInterface fun chooseZip() { runOnUiThread { val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "application/zip"; putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream")) }; startActivityForResult(intent, pickZipRequest) } }
        @JavascriptInterface fun instanceInfo(): String {
            val present = File(instanceRoot, "details.json").isFile
            return JSONObject().put("ok", true).put("instances", if (present) org.json.JSONArray().put(JSONObject().put("id", "WINTER").put("name", "WINTER").put("version", "1.21.4")) else org.json.JSONArray()).put("selectedId", if (present) "WINTER" else "").toString()
        }
        @JavascriptInterface fun launchGame(): String = JSONObject().put("ok", false).put("message", "Android preview: Minecraft Java launching is not implemented yet. WINTER can be imported, but this preview cannot start the game.").toString()
    }

    @Deprecated("Deprecated in Android API; retained for broad device compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != pickZipRequest) return
        if (resultCode != Activity.RESULT_OK || data?.data == null) {
            web.evaluateJavascript("window.__snowmanImportResult({canceled:true})", null)
            return
        }
        Thread {
            val result = try { importArchive(data.data!!) } catch (e: Exception) {
                JSONObject().put("ok", false).put("message", "Import failed: ${e.message ?: "invalid ZIP"}")
            }
            runOnUiThread { web.evaluateJavascript("window.__snowmanImportResult(${JSONObject.quote(result.toString())})", null) }
        }.start()
    }

    private fun importArchive(uri: Uri): JSONObject {
        val temp = File(filesDir, "instances/WINTER-importing")
        val root = instanceRoot
        temp.deleteRecursively(); temp.mkdirs()
        var detailsText: String? = null
        var exportPrefix = ""
        var count = 0
        contentResolver.openInputStream(uri).use { raw ->
            requireNotNull(raw) { "Could not open selected ZIP" }
            ZipInputStream(BufferedInputStream(raw)).use { zip ->
                var entry = zip.nextEntry
                while (entry != null) {
                    val name = entry.name.replace('\\', '/').removePrefix("./")
                    if (!entry.isDirectory && name.matches(Regex("(.*/)?details\\.json", RegexOption.IGNORE_CASE))) {
                        val bytes = zip.readBytes()
                        detailsText = bytes.toString(Charsets.UTF_8)
                        exportPrefix = name.substringBeforeLast('/', "").let { if (it.isEmpty()) "" else "$it/" }
                    }
                    zip.closeEntry(); entry = zip.nextEntry
                }
            }
        }
        val metadata = detailsText ?: return JSONObject().put("ok", false).put("message", "ZIP does not contain details.json.")
        val details = JSONObject(metadata)
        val version = details.optString("id", details.optString("version", details.optString("minecraft_version", "")))
        if (version != "1.21.4") return JSONObject().put("ok", false).put("blocked", true).put("message", "Minecraft $version is not supported. Snowman imports Minecraft Java 1.21.4 (WINTER) only.")

        contentResolver.openInputStream(uri).use { raw ->
            requireNotNull(raw)
            ZipInputStream(BufferedInputStream(raw)).use { zip ->
                var entry = zip.nextEntry
                var totalBytes = 0L
                while (entry != null) {
                    var name = entry.name.replace('\\', '/').removePrefix("./")
                    if (exportPrefix.isNotEmpty() && name.startsWith(exportPrefix)) name = name.removePrefix(exportPrefix)
                    if (name.isNotBlank()) {
                        require(!name.startsWith('/') && !name.split('/').any { it == ".." }) { "Unsafe ZIP path rejected" }
                        val out = File(temp, name).canonicalFile
                        require(out.path.startsWith(temp.canonicalPath + File.separator) || out == temp.canonicalFile) { "Unsafe ZIP path rejected" }
                        if (entry.isDirectory) out.mkdirs() else {
                            out.parentFile?.mkdirs()
                            out.outputStream().use { sink ->
                                val buffer = ByteArray(64 * 1024); var n: Int
                                while (zip.read(buffer).also { n = it } > 0) {
                                    totalBytes += n
                                    require(totalBytes <= 8L * 1024 * 1024 * 1024) { "ZIP expands beyond the 8 GB safety limit" }
                                    sink.write(buffer, 0, n)
                                }
                            }
                            count++
                        }
                    }
                    zip.closeEntry(); entry = zip.nextEntry
                }
            }
        }
        require(File(temp, "details.json").isFile) { "details.json was not found at the export root" }
        root.deleteRecursively(); root.parentFile?.mkdirs()
        check(temp.renameTo(root)) { "Could not save imported WINTER instance" }
        val hasAssets = root.walkTopDown().any { it.isFile && it.name.endsWith(".json") && it.parentFile?.name == "indexes" } && root.walkTopDown().any { it.isFile && it.parentFile?.name == "objects" }
        return JSONObject().put("ok", true).put("version", "1.21.4").put("savedAs", "WINTER").put("message", "Minecraft Java 1.21.4 imported ($count files extracted) into WINTER.").put("nextStep", if (hasAssets) "Asset folders were detected." else "Imported, but some Minecraft asset folders may be missing.")
    }

    override fun onBackPressed() { if (web.canGoBack()) web.goBack() else super.onBackPressed() }
}
