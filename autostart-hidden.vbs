Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\BANANA\.gemini\antigravity\scratch\tiktok-roblox-bridge"
WshShell.Run "node src/autostart.js", 0, False
