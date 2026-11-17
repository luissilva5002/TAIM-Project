import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'screens/connect_screen.dart';
import 'screens/controller_screen.dart';
import 'services/relay_client.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  runApp(const TeleportCompanionApp());
}

class TeleportCompanionApp extends StatefulWidget {
  const TeleportCompanionApp({super.key});

  @override
  State<TeleportCompanionApp> createState() => _TeleportCompanionAppState();
}

class _TeleportCompanionAppState extends State<TeleportCompanionApp> {
  final RelayClient _client = RelayClient();

  @override
  void dispose() {
    _client.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Teleport Companion',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: ListenableBuilder(
        listenable: _client,
        builder: (context, _) => _client.wantsConnection
            ? ControllerScreen(client: _client)
            : ConnectScreen(client: _client),
      ),
    );
  }
}
