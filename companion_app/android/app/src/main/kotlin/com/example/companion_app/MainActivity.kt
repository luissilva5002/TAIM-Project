package com.example.companion_app

import android.content.Intent
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "teleport/tailscale"
    private val tailscalePackage = "com.tailscale.ipn"
    private val connectAction = "com.tailscale.ipn.CONNECT_VPN"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    // Is the Tailscale app installed?
                    "isInstalled" -> {
                        result.success(
                            packageManager.getLaunchIntentForPackage(tailscalePackage) != null
                        )
                    }

                    // Bring the Tailscale app to the foreground
                    "open" -> {
                        val launch = packageManager.getLaunchIntentForPackage(tailscalePackage)
                        if (launch == null) {
                            result.success(false)
                        } else {
                            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            startActivity(launch)
                            result.success(true)
                        }
                    }

                    // Best effort: ask Tailscale to switch its VPN on without opening it.
                    // Depends on the Tailscale version; failure is harmless.
                    "startVpn" -> {
                        try {
                            val intent = Intent(connectAction).setPackage(tailscalePackage)
                            sendBroadcast(intent)
                            result.success(true)
                        } catch (e: Exception) {
                            result.success(false)
                        }
                    }

                    else -> result.notImplemented()
                }
            }
    }
}