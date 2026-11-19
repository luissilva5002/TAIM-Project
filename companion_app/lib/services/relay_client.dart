import 'dart:async';
import 'dart:convert';
import 'dart:io' show Socket, SocketException;

import 'package:flutter/foundation.dart';
import 'package:sensors_plus/sensors_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

enum LinkStatus { disconnected, connecting, connected }

/// Last state reported by the browser (see remoteControls.js, type 'STATE').
class SandboxState {
  const SandboxState({
    this.mode = 'GROUND',
    this.depth = 15,
    this.valid = true,
    this.teleporting = false,
    this.total = 0,
    this.ground = 0,
    this.air = 0,
  });

  final String mode;
  final double depth;
  final bool valid;
  final bool teleporting;
  final int total;
  final int ground;
  final int air;

  factory SandboxState.fromJson(Map<String, dynamic> j) => SandboxState(
    mode: j['mode'] == 'AIR' ? 'AIR' : 'GROUND',
    depth: (j['depth'] as num?)?.toDouble() ?? 15,
    valid: j['valid'] as bool? ?? true,
    teleporting: j['teleporting'] as bool? ?? false,
    total: (j['total'] as num?)?.toInt() ?? 0,
    ground: (j['ground'] as num?)?.toInt() ?? 0,
    air: (j['air'] as num?)?.toInt() ?? 0,
  );
}

/// WebSocket link to the relay in server.js (role=phone).
/// Protocol (phone -> browser):
///   {type:'AIM', x, y}            pad vector in [-1, 1], ~30 Hz while touched
///   {type:'AIM_DELTA', dyaw, dpitch}   gyro, radians
///   {type:'DEPTH', value}  {type:'MODE', mode}  {type:'TELEPORT'}
/// Browser -> phone:
///   {type:'STATE', ...}  {type:'PEERS', phones, displays}
///
/// Address formats accepted:
///   10.0.2.2                       -> ws://10.0.2.2:8080
///   192.168.1.20:8080              -> ws://192.168.1.20:8080
///   localhost:8080                 -> ws://localhost:8080 (USB: adb reverse)
///   la-laptop.tail1234.ts.net      -> wss://la-laptop.tail1234.ts.net  (tailscale serve)
class RelayClient extends ChangeNotifier {
  static const _prefsKey = 'relay_host';
  static const depthMin = 3.0;
  static const depthMax = 50.0;
  static const _sendInterval = Duration(milliseconds: 33);
  static const _gyroGain = 1.0;
  static const _connectTimeout = Duration(seconds: 5);
  static const _probeTimeout = Duration(seconds: 3);

  LinkStatus status = LinkStatus.disconnected;
  bool wantsConnection = false;
  String host = '';
  bool secure = false;
  String? error;
  int displays = 0;
  SandboxState remote = const SandboxState();

  // Local control state (optimistic, then overwritten by STATE from the browser)
  String mode = 'GROUND';
  double depth = 15;
  bool gyroEnabled = false;

  WebSocketChannel? _channel;
  StreamSubscription<dynamic>? _sub;
  StreamSubscription<GyroscopeEvent>? _gyroSub;
  Timer? _retry;
  Timer? _ticker;

  /// Incremented on every open/disconnect so stale async callbacks are ignored.
  int _gen = 0;

  double _padX = 0, _padY = 0;
  double _lastX = 0, _lastY = 0;
  double _gyroYaw = 0, _gyroPitch = 0;
  DateTime? _lastGyro;

  static String _stripScheme(String input) =>
      input.trim().replaceFirst(RegExp(r'^[a-zA-Z]+://'), '');

  /// True for https:// / wss:// input, or a *.ts.net name without an explicit
  /// port (what `tailscale serve` exposes on 443).
  static bool wantsTls(String input) {
    final t = input.trim().toLowerCase();
    if (t.startsWith('https://') || t.startsWith('wss://')) return true;
    var h = _stripScheme(t);
    final slash = h.indexOf('/');
    if (slash >= 0) h = h.substring(0, slash);
    return h.endsWith('.ts.net');
  }

  /// Turns whatever the user typed into a clean "host[:port]", or null if invalid.
  static String? normalizeHost(String input) {
    var h = _stripScheme(input);
    final slash = h.indexOf('/');
    if (slash >= 0) h = h.substring(0, slash);
    if (h.isEmpty) return null;
    if (!h.contains(':') && !wantsTls(input)) h = '$h:8080';
    final uri = Uri.tryParse('ws://$h');
    if (uri == null || uri.host.isEmpty) return null;
    if (uri.hasPort && (uri.port <= 0 || uri.port > 65535)) return null;
    return h;
  }

  Future<String> loadSavedHost() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_prefsKey) ?? '';
    } catch (e) {
      debugPrint('[relay] could not load saved host: $e');
      return '';
    }
  }

  Future<void> _saveHost(String h) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefsKey, h);
    } catch (e) {
      debugPrint('[relay] could not save host: $e');
    }
  }

  /// Returns after switching the UI to "connecting"; the actual socket work
  /// and retries continue in the background.
  Future<void> connect(String hostPort) async {
    final h = normalizeHost(hostPort);
    if (h == null) return;
    host = h;
    secure = wantsTls(hostPort);
    wantsConnection = true;
    error = null;
    status = LinkStatus.connecting;
    notifyListeners(); // switch to the controller screen right away
    unawaited(_saveHost(hostPort.trim()));
    await _open();
  }

  Future<void> disconnect() async {
    _gen++;
    wantsConnection = false;
    _retry?.cancel();
    await _close();
    displays = 0;
    status = LinkStatus.disconnected;
    notifyListeners();
  }

  /// Plain TCP probe used only after a failed WebSocket attempt, to learn WHY it
  /// failed. Returns a short human-readable reason.
  ///   "Connection refused"        -> reached the PC, nothing listening on that port
  ///   "No route to host" / "Network is unreachable" -> phone cannot route there
  ///   "TCP timed out"             -> packets silently dropped (firewall / AP isolation / app network block)
  ///   "TCP ok, WebSocket failed"  -> port is open but the relay did not answer /ws
  Future<String?> _probe() async {
    if (secure) return null;
    final i = host.lastIndexOf(':');
    final h = i > 0 ? host.substring(0, i) : host;
    final p = i > 0 ? (int.tryParse(host.substring(i + 1)) ?? 8080) : 8080;
    try {
      final s = await Socket.connect(h, p, timeout: _probeTimeout);
      s.destroy();
      return 'TCP ok, WebSocket failed';
    } on SocketException catch (e) {
      final os = e.osError;
      final msg = (os?.message.isNotEmpty ?? false) ? os!.message : e.message;
      return os != null ? '$msg (errno ${os.errorCode})' : msg;
    } on TimeoutException {
      return 'TCP timed out (packets dropped)';
    } catch (e) {
      return '$e';
    }
  }

  Future<void> _open() async {
    final gen = ++_gen;
    _retry?.cancel();
    await _close();
    if (gen != _gen || !wantsConnection) return;

    status = LinkStatus.connecting;
    notifyListeners();

    WebSocketChannel? channel;
    try {
      final scheme = secure ? 'wss' : 'ws';
      final uri = Uri.parse('$scheme://$host/ws?role=phone');
      debugPrint('[relay] connecting to $uri');
      channel = WebSocketChannel.connect(uri);
      await channel.ready.timeout(_connectTimeout);

      if (gen != _gen || !wantsConnection) {
        unawaited(channel.sink.close().catchError((_) {}));
        return;
      }

      _channel = channel;
      _sub = channel.stream.listen(
        _onMessage,
        onDone: () => _onLost(gen),
        onError: (Object e) {
          debugPrint('[relay] socket error: $e');
          _onLost(gen);
        },
        cancelOnError: true,
      );
      status = LinkStatus.connected;
      error = null;
      debugPrint('[relay] connected');
      _ticker = Timer.periodic(_sendInterval, (_) => _flush());
      // Push local control state so the browser matches the app
      _send({'type': 'MODE', 'mode': mode});
      _send({'type': 'DEPTH', 'value': depth});
    } catch (e) {
      debugPrint('[relay] connect failed: $e');
      if (channel != null) {
        unawaited(channel.sink.close().catchError((_) {}));
      }
      if (gen != _gen) return;

      final why = await _probe();
      debugPrint('[relay] probe: $why');
      if (gen != _gen) return;

      status = LinkStatus.disconnected;
      final base = e is TimeoutException
          ? 'Timed out reaching $host'
          : 'Could not reach $host';
      error = why == null ? base : '$base. $why';
      notifyListeners();
      _scheduleRetry();
      return;
    }
    notifyListeners();
  }

  Future<void> _close() async {
    _ticker?.cancel();
    _ticker = null;
    final sub = _sub;
    _sub = null;
    await sub?.cancel();
    final ch = _channel;
    _channel = null;
    if (ch != null) {
      try {
        await ch.sink.close();
      } catch (_) {}
    }
  }

  void _onLost(int gen) {
    if (gen != _gen) return; // stale socket
    _ticker?.cancel();
    _ticker = null;
    _channel = null;
    displays = 0;
    status = LinkStatus.disconnected;
    error = 'Connection lost';
    notifyListeners();
    _scheduleRetry();
  }

  void _scheduleRetry() {
    if (!wantsConnection) return;
    _retry?.cancel();
    _retry = Timer(const Duration(seconds: 2), () {
      if (wantsConnection && status != LinkStatus.connected) _open();
    });
  }

  void _onMessage(dynamic data) {
    try {
      final m = jsonDecode(data as String) as Map<String, dynamic>;
      switch (m['type']) {
        case 'STATE':
          remote = SandboxState.fromJson(m);
          mode = remote.mode;
          depth = remote.depth.clamp(depthMin, depthMax).toDouble();
          notifyListeners();
          break;
        case 'PEERS':
          displays = (m['displays'] as num?)?.toInt() ?? 0;
          notifyListeners();
          break;
      }
    } catch (_) {
      // ignore malformed frames
    }
  }

  void _send(Map<String, Object?> msg) {
    final ch = _channel;
    if (ch == null || status != LinkStatus.connected) return;
    try {
      ch.sink.add(jsonEncode(msg));
    } catch (e) {
      debugPrint('[relay] send failed: $e');
    }
  }

  // 30 Hz: send pad vector when it changed (or is held) and accumulated gyro
  void _flush() {
    if (_padX != _lastX || _padY != _lastY || _padX != 0 || _padY != 0) {
      _send({'type': 'AIM', 'x': _round(_padX), 'y': _round(_padY)});
      _lastX = _padX;
      _lastY = _padY;
    }
    if (_gyroYaw != 0 || _gyroPitch != 0) {
      _send({
        'type': 'AIM_DELTA',
        'dyaw': _gyroYaw,
        'dpitch': _gyroPitch,
      });
      _gyroYaw = 0;
      _gyroPitch = 0;
    }
  }

  double _round(double v) => (v * 1000).roundToDouble() / 1000;

  // ---- Controls ----

  void setPad(double x, double y) {
    _padX = x.clamp(-1.0, 1.0);
    _padY = y.clamp(-1.0, 1.0);
  }

  void setDepth(double v) {
    depth = v.clamp(depthMin, depthMax).toDouble();
    _send({'type': 'DEPTH', 'value': double.parse(depth.toStringAsFixed(1))});
    notifyListeners();
  }

  void setMode(String m) {
    mode = m;
    _send({'type': 'MODE', 'mode': m});
    notifyListeners();
  }

  void teleport() => _send({'type': 'TELEPORT'});

  void setGyro(bool on) {
    gyroEnabled = on;
    _gyroSub?.cancel();
    _gyroSub = null;
    _lastGyro = null;
    if (on) {
      _gyroSub = gyroscopeEventStream(samplingPeriod: SensorInterval.gameInterval)
          .listen((e) {
        final now = DateTime.now();
        final last = _lastGyro;
        _lastGyro = now;
        if (last == null) return;
        final dt = now.difference(last).inMicroseconds / 1e6;
        if (dt <= 0 || dt > 0.2) return;
        // Phone held upright, screen facing you:
        // rotation about x = tilt up/down (pitch), about y = turn left/right (yaw).
        _gyroYaw += -e.y * dt * _gyroGain;
        _gyroPitch += e.x * dt * _gyroGain;
      }, onError: (_) {
        gyroEnabled = false;
        notifyListeners();
      });
    }
    notifyListeners();
  }

  @override
  void dispose() {
    _gen++;
    _retry?.cancel();
    _ticker?.cancel();
    _gyroSub?.cancel();
    _sub?.cancel();
    _channel?.sink.close();
    super.dispose();
  }
}