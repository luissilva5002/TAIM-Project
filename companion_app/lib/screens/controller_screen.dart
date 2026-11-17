import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../services/relay_client.dart';
import '../theme.dart';
import '../widgets/aim_pad.dart';

class ControllerScreen extends StatelessWidget {
  const ControllerScreen({super.key, required this.client});

  final RelayClient client;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: client,
      builder: (context, _) {
        final air = client.mode == 'AIR';
        final accent = air ? Palette.magenta : Palette.cyan;
        final linked = client.status == LinkStatus.connected;

        return Scaffold(
          body: SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: Column(
                children: [
                  _Header(client: client),
                  const SizedBox(height: 12),
                  _ModeSwitch(client: client),
                  const SizedBox(height: 8),
                  Expanded(
                    child: Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text(
                              'AIM PAD',
                              style: TextStyle(
                                  fontSize: 11,
                                  letterSpacing: 2,
                                  color: Palette.muted),
                            ),
                            const SizedBox(height: 8),
                            AimPad(onChanged: client.setPad),
                            const SizedBox(height: 4),
                            // FittedBox gives its child unbounded width, and a
                            // ListTile cannot lay out without a bounded width.
                            // That crashed layout and left the screen blank.
                            SizedBox(
                              width: 300,
                              child: SwitchListTile.adaptive(
                                dense: true,
                                contentPadding:
                                    const EdgeInsets.symmetric(horizontal: 24),
                                activeColor: accent,
                                title: const Text('Gyro aiming',
                                    style: TextStyle(fontSize: 13)),
                                value: client.gyroEnabled,
                                onChanged: client.setGyro,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  _DepthSlider(client: client, accent: accent),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    height: 64,
                    child: FilledButton.icon(
                      onPressed: linked && !client.remote.teleporting
                          ? () {
                              HapticFeedback.heavyImpact();
                              client.teleport();
                            }
                          : null,
                      style: FilledButton.styleFrom(
                        backgroundColor: accent,
                        foregroundColor: Palette.bg,
                        disabledBackgroundColor: const Color(0xFF1E293B),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18)),
                      ),
                      icon: const Icon(Icons.bolt, size: 28),
                      label: Text(
                        client.remote.teleporting ? 'WARPING...' : 'TELEPORT NOW',
                        style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 1.5),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.client});

  final RelayClient client;

  @override
  Widget build(BuildContext context) {
    final linked = client.status == LinkStatus.connected;
    final (label, color) = switch (client.status) {
      LinkStatus.connected when client.displays > 0 => ('LINKED', Palette.green),
      LinkStatus.connected => ('NO BROWSER', Palette.amber),
      LinkStatus.connecting => ('CONNECTING', Palette.amber),
      LinkStatus.disconnected => ('OFFLINE', Palette.red),
    };
    final s = client.remote;

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: panelDecoration(),
      child: Row(
        children: [
          Container(
            width: 10,
            height: 10,
            decoration: BoxDecoration(shape: BoxShape.circle, color: color),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: TextStyle(
                        color: color,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.2,
                        fontSize: 13)),
                Text(
                  linked
                      ? 'Jumps ${s.total}  ·  Ground ${s.ground} / Air ${s.air}'
                      : '${client.error ?? 'Connecting to'} '
                          '${client.error == null ? client.host : '(retrying...)'}',
                  style: const TextStyle(color: Palette.muted, fontSize: 11),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Disconnect',
            icon: const Icon(Icons.link_off, color: Palette.muted),
            onPressed: client.disconnect,
          ),
        ],
      ),
    );
  }
}

class _ModeSwitch extends StatelessWidget {
  const _ModeSwitch({required this.client});

  final RelayClient client;

  @override
  Widget build(BuildContext context) {
    Widget seg(String value, String label, Color color) {
      final on = client.mode == value;
      return Expanded(
        child: GestureDetector(
          onTap: () {
            HapticFeedback.selectionClick();
            client.setMode(value);
          },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: const EdgeInsets.symmetric(vertical: 12),
            decoration: BoxDecoration(
              color: on ? color : Colors.transparent,
              borderRadius: BorderRadius.circular(12),
              boxShadow: on
                  ? [BoxShadow(color: color.withOpacity(0.4), blurRadius: 10)]
                  : null,
            ),
            child: Center(
              child: Text(
                label,
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.2,
                  color: on
                      ? (value == 'AIR' ? Colors.white : Palette.bg)
                      : Palette.muted,
                ),
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(4),
      decoration: panelDecoration(border: const Color(0x33334155)),
      child: Row(
        children: [
          seg('GROUND', 'GROUND', Palette.cyan),
          const SizedBox(width: 4),
          seg('AIR', 'AIR / FLY', Palette.magenta),
        ],
      ),
    );
  }
}

class _DepthSlider extends StatelessWidget {
  const _DepthSlider({required this.client, required this.accent});

  final RelayClient client;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
      decoration: panelDecoration(border: const Color(0x33334155)),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('TARGET DEPTH',
                  style: TextStyle(
                      fontSize: 12, color: Palette.muted, letterSpacing: 1.2)),
              Text('${client.depth.toStringAsFixed(1)}m',
                  style: TextStyle(
                      fontWeight: FontWeight.w700, color: accent, fontSize: 15)),
            ],
          ),
          SliderTheme(
            data: SliderTheme.of(context)
                .copyWith(activeTrackColor: accent, thumbColor: accent),
            child: Slider(
              min: RelayClient.depthMin,
              max: RelayClient.depthMax,
              divisions: ((RelayClient.depthMax - RelayClient.depthMin) * 2).round(),
              value: client.depth,
              onChanged: client.setDepth,
            ),
          ),
        ],
      ),
    );
  }
}
