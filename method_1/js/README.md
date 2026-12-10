# Teleport Sandbox: Real Phone Controller (Wireless)

Control the sandbox on the PC with the Flutter companion app on the phone.
Working setup: PC connected to the phone's hotspot, app connects to the PC's Wi-Fi IP on port 8080.

Folders used below:
- Sandbox + server:  C:\Users\Asus\Documents\feup-college\MEIC\TAIM\project\method_1
- Phone app:         C:\Users\Asus\Documents\feup-college\MEIC\TAIM\project\companion_app

------------------------------------------------------------------------

## 1. QUICK START (every time)

1. **Phone:** Turn the hotspot **ON**. Turn Tailscale **OFF** on the phone.
2. **PC:** Connect to the phone's hotspot. (On Linux, if Tailscale is active with an exit node, run `sudo tailscale down` so it doesn't block local hotspot traffic).
3. **VS Code, Terminal 1 (server):** Open folder `method_1`, then run:

**Linux:**

```bash
   cd ~/Documents/feup/meic/2026-2027/taim/project/method_1
   npm start
```

**Windows:**

```powershell
cd C:\Users\Asus\Documents\feup-college\MEIC\TAIM\project\method_1
npm start
```

Leave it running. It prints addresses like:

```text
PC browser:             http://localhost:8080
Phone app (wlp1s0):     10.72.12.216:8080      <-- use THIS one in the app (Wi-Fi on Windows)
Phone app (tailscale0): 100.65.150.127:8080    <-- ignore this one
```

The Wi-Fi (`wlp1s0`) address can **CHANGE** every time the hotspot reconnects. Re-read it each time.

4. **PC browser:** Open `http://localhost:8080`
* The terminal prints `[relay] display connected`.


5. **Phone:** Open the Teleport Companion app, type the Wi-Fi (`wlp1s0`) address with `:8080` (e.g., `10.72.12.216:8080`), and tap **CONNECT**.
* The terminal prints `[relay] phone connected`.
* The app header shows **LINKED** (`NO BROWSER` means the PC page is not open).



**Stop the server:** Press `Ctrl+C` in the terminal.

------------------------------------------------------------------------

## 2. FIREWALL FIX (if the phone times out again)

Symptom: app says "Timed out reaching ..." and the probe says
"Connection timed out (errno 110)"; the phone's Chrome cannot load
http://<PC Wi-Fi IP>:8080 either.

Cause: Windows has a hidden BLOCK rule for node.exe (created when the
"Allow Node.js?" popup is dismissed with Cancel). It overrides port rules.

Fix. Open an ADMINISTRATOR Command Prompt (Start > type cmd > right-click >
Run as administrator) and run, one line at a time:

    netsh advfirewall firewall delete rule name="Node.js JavaScript Runtime"
    where node
    netsh advfirewall firewall add rule name="Node allow" dir=in action=allow program="C:\Program Files\nodejs\node.exe" enable=yes profile=any

- Use the path printed by "where node" if it differs from C:\Program Files\nodejs\node.exe.
- Each command should print "Ok." (the delete prints "Deleted 2 rule(s)").
- Then restart "npm start" and reconnect the app.
- These rules survive a PC restart.

Useful firewall commands (Administrator Command Prompt):

    netsh advfirewall firewall show rule name=all dir=in | findstr /i "node"
        -> list Node rules (look for Action: Block)

    netsh advfirewall show publicprofile | findstr /i "State"
        -> must say State ON

    netsh advfirewall set publicprofile state off      (TEST ONLY, brief)
    netsh advfirewall set publicprofile state on       (ALWAYS turn it back on)

Rule: if Windows asks "Allow Node.js?", click ALLOW, never Cancel.

Note: the commands "New-NetFirewallRule ..." only work in PowerShell run as
Administrator. In Command Prompt use the netsh versions above.

------------------------------------------------------------------------

## 3. PHONE APP: BUILD / INSTALL (only when the app code changes)

VS Code, Terminal 2:

    cd C:\Users\Asus\Documents\feup-college\MEIC\TAIM\project\companion_app
    flutter devices
    flutter pub get
    flutter run --release -d 23053RN02Y

- 23053RN02Y is the Redmi 12 (use the id shown by "flutter devices").
- The phone must be plugged in by USB for this step only; unplug afterwards.
- Native changes (AndroidManifest.xml, MainActivity.kt) need a full rebuild:

      flutter clean
      flutter pub get
      flutter run --release -d 23053RN02Y

- First install may print INSTALL_FAILED_USER_RESTRICTED: accept the install
  prompt on the phone (Xiaomi "Install via USB"); the retry installs it.
- After a reinstall the saved address is cleared: type it again.

Reading the app log (flutter run output), the lines that matter:

    [relay] connecting to ws://10.216.61.216:8080/ws?role=phone
    [relay] connect failed: TimeoutException ...
    [relay] probe: <reason>

Probe reasons:
- Connection refused        -> reached the PC, server not running / wrong port
- No route to host / Network is unreachable -> phone cannot route to the PC
- Connection timed out (errno 110) -> packets dropped: firewall (section 2) or wrong IP
- TCP ok, WebSocket failed  -> port open but the page/relay is not the sandbox server

------------------------------------------------------------------------

## 4. USB FALLBACK (no Wi-Fi needed, cable must stay plugged in)

PowerShell:

    & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
    & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8080 tcp:8080

In the app type:  localhost:8080

Check the tunnel:

    & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse --list

The tunnel is lost when the cable is unplugged: run the reverse command again.
Shortcut so plain "adb" works in the current window:

    $env:Path += ";$env:LOCALAPPDATA\Android\Sdk\platform-tools"

------------------------------------------------------------------------

## 5. CONTROLS AND TUNING

- Aim pad turns the camera while held; Gyro aiming switch in the app.
- Depth slider, GROUND / AIR switch and TELEPORT NOW match the simulated phone on the page.
- Tuning at the top of js/input/remoteControls.js:
    PAD_GAIN          joystick speed
    GYRO_YAW_SIGN     set to -1 if gyro turns the wrong way left/right
    GYRO_PITCH_SIGN   set to -1 if gyro looks the wrong way up/down

------------------------------------------------------------------------

## 6. TROUBLESHOOTING CHECKLIST

| Symptom | Fix |
| --- | --- |
| App: Timed out, probe errno 110 | Firewall fix (section 2). Check the Wi-Fi IP is current. |
| Phone Chrome cannot open http://<IP>:8080 | Same as above. If it works with the firewall off, it is the Node block rule. |
| App says NO BROWSER | Open http://localhost:8080 on the PC. Browser console (F12) should show "[remote] connected to relay". |
| "npm start" says no package.json | Wrong folder. cd into method_1. |
| Port 8080 already in use | Close the old server terminal, or: netstat -ano | findstr :8080 |
| IP changed after restart | Re-read "Phone app (Wi-Fi)" in the server terminal. |
| adb not recognized | Use the full path (section 4) or add platform-tools to PATH. |
| Tailscale is ON on the phone | Turn it OFF for the hotspot route. |

Things that did NOT work here (do not retry): Tailscale address 100.116.193.40:8080 from the app,
and "tailscale serve" (https and http on port 80) from the phone's browser.
The cause of all wireless failures was the Windows firewall blocking node.exe.