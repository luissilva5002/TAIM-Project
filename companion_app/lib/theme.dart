import 'package:flutter/material.dart';

// Same palette as the web sandbox (css/styles.css + config.js)
class Palette {
  static const bg = Color(0xFF070B14);
  static const panel = Color(0xFF0D1424);
  static const cyan = Color(0xFF00F0FF);
  static const magenta = Color(0xFFFF007F);
  static const amber = Color(0xFFFBBF24);
  static const green = Color(0xFF34D399);
  static const red = Color(0xFFF87171);
  static const text = Color(0xFFE2E8F0);
  static const muted = Color(0xFF94A3B8);
}

ThemeData buildTheme() {
  final base = ThemeData.dark(useMaterial3: true);
  return base.copyWith(
    scaffoldBackgroundColor: Palette.bg,
    colorScheme: const ColorScheme.dark(
      primary: Palette.cyan,
      secondary: Palette.magenta,
      surface: Palette.panel,
    ),
    textTheme: base.textTheme.apply(
      bodyColor: Palette.text,
      displayColor: Palette.text,
    ),
    sliderTheme: const SliderThemeData(
      activeTrackColor: Palette.cyan,
      inactiveTrackColor: Color(0xFF1E293B),
      thumbColor: Palette.cyan,
      overlayColor: Color(0x2200F0FF),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Palette.panel,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0x5500F0FF)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0x5500F0FF)),
      ),
    ),
  );
}

BoxDecoration panelDecoration({Color border = const Color(0x3300F0FF)}) {
  return BoxDecoration(
    color: Palette.panel.withOpacity(0.9),
    borderRadius: BorderRadius.circular(16),
    border: Border.all(color: border),
  );
}
