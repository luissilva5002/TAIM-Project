import 'package:flutter/material.dart';

import '../services/relay_client.dart';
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

  void _go() {
    final h = RelayClient.normalizeHost(_ctrl.text);
    if (h == null) {
      setState(() => _inputError = 'Enter the PC address, e.g. 192.168.1.20:8080');
      return;
    }
    setState(() => _inputError = null);
    FocusScope.of(context).unfocus();
    widget.client.connect(h);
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
                      hintText: '192.168.1.20:8080',
                      errorText: _inputError,
                      prefixIcon:
                          const Icon(Icons.lan_outlined, color: Palette.cyan),
                    ),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    onPressed: _go,
                    style: FilledButton.styleFrom(
                      backgroundColor: Palette.cyan,
                      foregroundColor: Palette.bg,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                    ),
                    icon: const Icon(Icons.link),
                    label: const Text('CONNECT',
                        style: TextStyle(
                            fontWeight: FontWeight.w700, letterSpacing: 1.5)),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Phone and PC must be on the same Wi-Fi.\n'
                    'Android emulator: use 10.0.2.2:8080 (not localhost).',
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
