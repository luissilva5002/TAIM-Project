import 'package:flutter/material.dart';

import '../theme.dart';

/// Virtual joystick. Reports a vector in [-1, 1] (x right, y down) while
/// touched and (0, 0) on release.
class AimPad extends StatefulWidget {
  const AimPad({super.key, required this.onChanged, this.size = 220});

  final void Function(double x, double y) onChanged;
  final double size;

  @override
  State<AimPad> createState() => _AimPadState();
}

class _AimPadState extends State<AimPad> {
  Offset _puck = Offset.zero; // normalized, |v| <= 1

  double get _radius => widget.size / 2 - 22;

  void _update(Offset local) {
    final center = Offset(widget.size / 2, widget.size / 2);
    var v = (local - center) / _radius;
    if (v.distance > 1) v = v / v.distance;
    setState(() => _puck = v);
    widget.onChanged(v.dx, v.dy);
  }

  void _release() {
    setState(() => _puck = Offset.zero);
    widget.onChanged(0, 0);
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onPanStart: (d) => _update(d.localPosition),
      onPanUpdate: (d) => _update(d.localPosition),
      onPanEnd: (_) => _release(),
      onPanCancel: _release,
      child: SizedBox(
        width: widget.size,
        height: widget.size,
        child: Stack(
          alignment: Alignment.center,
          children: [
            CustomPaint(size: Size.square(widget.size), painter: _PadPainter()),
            Transform.translate(
              offset: _puck * _radius,
              child: Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Palette.cyan,
                  border: Border.all(color: Colors.white, width: 2),
                  boxShadow: const [BoxShadow(color: Palette.cyan, blurRadius: 16)],
                ),
                child: const Center(
                  child: CircleAvatar(radius: 5, backgroundColor: Palette.bg),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PadPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final r = size.width / 2 - 2;

    canvas.drawCircle(
      c,
      r,
      Paint()
        ..shader = const RadialGradient(
          colors: [Color(0x1A00F0FF), Color(0xCC070B14)],
          stops: [0.0, 0.7],
        ).createShader(Rect.fromCircle(center: c, radius: r)),
    );

    final line = Paint()
      ..color = const Color(0x3300F0FF)
      ..strokeWidth = 1;
    canvas.drawLine(Offset(0, c.dy), Offset(size.width, c.dy), line);
    canvas.drawLine(Offset(c.dx, 0), Offset(c.dx, size.height), line);

    // dashed ring
    final ring = Paint()
      ..color = const Color(0x6600F0FF)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    const dashes = 48;
    for (var i = 0; i < dashes; i++) {
      final a0 = (i / dashes) * 6.28318530718;
      canvas.drawArc(
        Rect.fromCircle(center: c, radius: r),
        a0,
        6.28318530718 / dashes * 0.55,
        false,
        ring,
      );
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
