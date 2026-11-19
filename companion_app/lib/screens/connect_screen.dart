import 'package:flutter/material.dart';

import '../services/relay_client.dart';
import '../services/tailscale_launcher.dart';
import '../theme.dart';

class ConnectScreen extends StatefulWidget {
  const ConnectScreen({super.key, required this.client});

  final RelayClient client;

  @override
  State<ConnectScreen> createState() => _ConnectScreenState();
}

class _ConnectScreenState extends State<ConnectScreen> {
  final _ctrl = TextEditingController();
  String? _inputError;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    widget.client.loadSavedHost().then((h) {
      if (mounted && _ctrl.text.isEmpty) _ctrl.text = h;
    });
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _go() async {
    if (_busy) return;
    final h = RelayClient.normalizeHost(_ctrl.text);
    if (h == null) {
      setState(() => _inputError = 'Enter the PC address, e.g. 192.168.1.20:8080');
      return;
    }
    setState(() => _inputError = null);
    FocusScope.of(context).unfocus();

    // Tailscale address: ask Tailscale to bring its VPN up first, then give it
    // a moment before the first connection attempt.
    if (TailscaleLauncher.isTailscaleHost(h)) {
      setState(() => _busy = true);
      await TailscaleLauncher.startVpn();
      await Future<void>.delayed(const Duration(seconds: 2));
      if (!mounted) return;
      setState(() => _busy = false);
    }

    widget.client.connect(_ctrl.text);
  }

  Future<void> _openTailscale() async {
    final ok = await TailscaleLauncher.open();
    if (!ok && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tailscale app not found on this phone')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'TELEPORT COMPANION',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 2,
                      color: Palette.cyan,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Run "npm start" on the PC, open the sandbox in the browser, '
                        'then enter the address printed in the terminal.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Palette.muted, fontSize: 13),
                  ),
                  const SizedBox(height: 28),
                  TextField(
                    controller: _ctrl,
                    keyboardType: TextInputType.url,
                    autocorrect: false,
                    textInputAction: TextInputAction.go,
                    onSubmitted: (_) => _go(),
                    onChanged: (_) {
                      if (_inputError != null) setState(() => _inputError = null);
                    },
                    decoration: InputDecoration(
                      labelText: 'PC address',
                      hintText: '100.116.193.40:8080',
                      errorText: _inputError,
                      prefixIcon:
                      const Icon(Icons.lan_outlined, color: Palette.cyan),
                    ),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    onPressed: _busy ? null : _go,
                    style: FilledButton.styleFrom(
                      backgroundColor: Palette.cyan,
                      foregroundColor: Palette.bg,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                    ),
                    icon: _busy
                        ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                        : const Icon(Icons.link),
                    label: Text(
                      _busy ? 'STARTING TAILSCALE...' : 'CONNECT',
                      style: const TextStyle(
                          fontWeight: FontWeight.w700, letterSpacing: 1.5),
                    ),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: _openTailscale,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Palette.muted,
                      side: const BorderSide(color: Color(0x5500F0FF)),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: const Icon(Icons.vpn_lock_outlined, size: 18),
                    label: const Text('OPEN TAILSCALE'),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Tailscale address (100.x.x.x): Tailscale must show Connected on the phone.\n'
                        'Same Wi-Fi: use the PC Wi-Fi IP.  Android emulator: 10.0.2.2:8080.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Palette.muted, fontSize: 12),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}