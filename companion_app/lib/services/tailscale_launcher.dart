import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Talks to MainActivity.kt (channel "teleport/tailscale").
/// Every call is safe on platforms/emulators without the native side: it just returns false.
class TailscaleLauncher {
  static const _channel = MethodChannel('teleport/tailscale');

  /// True for 100.x.x.x (Tailscale range) addresses and *.ts.net names.
  static bool isTailscaleHost(String host) {
    final h = host.trim().toLowerCase();
    return h.startsWith('100.') || h.contains('.ts.net');
  }

  static Future<bool> isInstalled() => _call('isInstalled');

  /// Opens the Tailscale app so you can check it says "Connected".
  static Future<bool> open() => _call('open');

  /// Best effort: asks Tailscale to turn its VPN on in the background.
  static Future<bool> startVpn() => _call('startVpn');

  static Future<bool> _call(String method) async {
    try {
      return (await _channel.invokeMethod<bool>(method)) ?? false;
    } on MissingPluginException {
      return false;
    } catch (e) {
      debugPrint('[tailscale] $method failed: $e');
      return false;
    }
  }
}
