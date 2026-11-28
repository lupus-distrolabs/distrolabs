--[[
    TikTok Live x Roblox Bridge - Server Script
    Letakkan script ini di: ServerScriptService -> Script (beri nama: TikTokBridgeServer)
    PENTING: Aktifkan "Allow HTTP Requests" di Game Settings -> Security!
]]

local HttpService = game:GetService("HttpService")
local MessagingService = game:GetService("MessagingService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Debris = game:GetService("Debris")

-- ==========================================
-- KONFIGURASI (Sesuaikan dengan Web Dashboard)
-- ==========================================
local CONFIG = {
	-- Mode HTTP Polling (Cocok untuk Roblox Studio & Public Web Server)
	ENABLE_HTTP_POLLING = true,
	BRIDGE_URL = "http://localhost:3000",
	ROOM_ID = "room-demo",
	SECRET_KEY = "tiktok-roblox-secret-123",
	POLL_INTERVAL = 0.75, -- detik

	-- Mode Roblox Open Cloud MessagingService (Otomatis aktif di Live Server Publish)
	ENABLE_OPEN_CLOUD = true,
	OPEN_CLOUD_TOPIC = "TikTokLiveEvents",
}

-- ==========================================
-- REMOTE EVENT UNTUK NOTIFIKASI KE CLIENT
-- ==========================================
local notifyEvent = ReplicatedStorage:FindFirstChild("TikTokNotifyEvent")
if not notifyEvent then
	notifyEvent = Instance.new("RemoteEvent")
	notifyEvent.Name = "TikTokNotifyEvent"
	notifyEvent.Parent = ReplicatedStorage
end

-- ==========================================
-- HELPER FUNCTIONS
-- ==========================================
local function getTargetCharacters()
	local chars = {}
	for _, player in ipairs(Players:GetPlayers()) do
		if player.Character and player.Character:FindFirstChild("HumanoidRootPart") and player.Character:FindFirstChildOfClass("Humanoid") then
			table.insert(chars, player.Character)
		end
	end
	return chars
end

local function sendNotification(title, subtitle, eventType)
	notifyEvent:FireAllClients({
		title = title,
		subtitle = subtitle,
		eventType = eventType or "info",
	})
end

-- ==========================================
-- DAFTAR AKSI ROBLOX (Bisa ditambah/dikustomisasi!)
-- ==========================================
local Actions = {}

function Actions.notify(cmd)
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "berinteraksi di TikTok Live!"
	sendNotification("@" .. tostring(user), tostring(msg), cmd.source and cmd.source.type)
end

function Actions.spawn_part(cmd)
	local amount = tonumber(cmd.params and cmd.params.amount) or 3
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or ("spawn " .. amount .. " bola!")
	sendNotification("@" .. tostring(user), tostring(msg), "gift")

	for _, char in ipairs(getTargetCharacters()) do
		local hrp = char.HumanoidRootPart
		for i = 1, math.min(amount, 30) do
			local ball = Instance.new("Part")
			ball.Name = "TikTokBall"
			ball.Shape = Enum.PartType.Ball
			ball.Size = Vector3.new(3, 3, 3)
			ball.Color = Color3.fromHSV(math.random(), 0.85, 1)
			ball.Material = Enum.Material.Neon
			ball.Position = hrp.Position + Vector3.new(math.random(-8, 8), 18 + i * 2, math.random(-8, 8))
			ball.Parent = workspace
			Debris:AddItem(ball, 15)
		end
	end
end

function Actions.spawn_bomb(cmd)
	local amount = tonumber(cmd.params and cmd.params.amount) or 3
	local power = tonumber(cmd.params and cmd.params.power) or 60
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "menjatuhkan BOM!"
	sendNotification("@" .. tostring(user), tostring(msg), "gift")

	for _, char in ipairs(getTargetCharacters()) do
		local hrp = char.HumanoidRootPart
		for i = 1, math.min(amount, 15) do
			local bomb = Instance.new("Part")
			bomb.Name = "TikTokBomb"
			bomb.Shape = Enum.PartType.Ball
			bomb.Size = Vector3.new(3.5, 3.5, 3.5)
			bomb.Color = Color3.fromRGB(25, 25, 25)
			bomb.Material = Enum.Material.Metal
			bomb.Position = hrp.Position + Vector3.new(math.random(-12, 12), 20 + i * 3, math.random(-12, 12))
			bomb.Parent = workspace

			local fire = Instance.new("Fire")
			fire.Size = 5
			fire.Parent = bomb

			task.delay(2, function()
				if bomb and bomb.Parent then
					local exp = Instance.new("Explosion")
					exp.Position = bomb.Position
					exp.BlastRadius = 12
					exp.BlastPressure = power * 1000
					exp.DestroyJointRadiusPercent = 0 -- Tidak langsung kill, hanya dorong
					exp.Parent = workspace
					bomb:Destroy()
				end
			end)
			Debris:AddItem(bomb, 6)
		end
	end
end

function Actions.high_jump(cmd)
	local power = tonumber(cmd.params and cmd.params.power) or 110
	local duration = tonumber(cmd.params and cmd.params.duration) or 8
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "mengaktifkan Lompat Tinggi!"
	sendNotification("@" .. tostring(user), tostring(msg), "chat")

	for _, char in ipairs(getTargetCharacters()) do
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			local prevUseJumpPower = hum.UseJumpPower
			local prevJumpPower = hum.JumpPower
			hum.UseJumpPower = true
			hum.JumpPower = power
			hum.Jump = true
			task.delay(duration, function()
				if hum and hum.Parent then
					hum.JumpPower = prevJumpPower
					hum.UseJumpPower = prevUseJumpPower
				end
			end)
		end
	end
end

function Actions.speed_boost(cmd)
	local speed = tonumber(cmd.params and cmd.params.power) or 42
	local duration = tonumber(cmd.params and cmd.params.duration) or 8
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "memberikan Speed Boost!"
	sendNotification("@" .. tostring(user), tostring(msg), "like")

	for _, char in ipairs(getTargetCharacters()) do
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			local prevSpeed = hum.WalkSpeed
			hum.WalkSpeed = speed
			task.delay(duration, function()
				if hum and hum.Parent then
					hum.WalkSpeed = prevSpeed
				end
			end)
		end
	end
end

function Actions.fling(cmd)
	local power = tonumber(cmd.params and cmd.params.power) or 90
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "melempar player ke udara!"
	sendNotification("@" .. tostring(user), tostring(msg), "chat")

	for _, char in ipairs(getTargetCharacters()) do
		local hrp = char.HumanoidRootPart
		hrp.AssemblyLinearVelocity = Vector3.new(math.random(-30, 30), power, math.random(-30, 30))
	end
end

function Actions.giant(cmd)
	local duration = tonumber(cmd.params and cmd.params.duration) or 10
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "mengubah player jadi Raksasa!"
	sendNotification("@" .. tostring(user), tostring(msg), "share")

	for _, char in ipairs(getTargetCharacters()) do
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			local scales = { "BodyDepthScale", "BodyHeightScale", "BodyWidthScale", "HeadScale" }
			for _, name in ipairs(scales) do
				local val = hum:FindFirstChild(name)
				if val then val.Value = 2 end
			end
			task.delay(duration, function()
				if hum and hum.Parent then
					for _, name in ipairs(scales) do
						local val = hum:FindFirstChild(name)
						if val then val.Value = 1 end
					end
				end
			end)
		end
	end
end

function Actions.tiny(cmd)
	local duration = tonumber(cmd.params and cmd.params.duration) or 10
	local user = cmd.source and cmd.source.user or "Penonton"
	local msg = (cmd.params and cmd.params.message) or "mengecilkan player!"
	sendNotification("@" .. tostring(user), tostring(msg), "gift")

	for _, char in ipairs(getTargetCharacters()) do
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			local scales = { "BodyDepthScale", "BodyHeightScale", "BodyWidthScale", "HeadScale" }
			for _, name in ipairs(scales) do
				local val = hum:FindFirstChild(name)
				if val then val.Value = 0.5 end
			end
			task.delay(duration, function()
				if hum and hum.Parent then
					for _, name in ipairs(scales) do
						local val = hum:FindFirstChild(name)
						if val then val.Value = 1 end
					end
				end
			end)
		end
	end
end

function Actions.confetti(cmd)
	local user = cmd.source and cmd.source.user or "Penonton"
	local detail = cmd.source and cmd.source.detail or ""
	local msg = (cmd.params and cmd.params.message) or ("mengirim " .. tostring(detail) .. "!")
	sendNotification("@" .. tostring(user), tostring(msg), "gift")

	for _, char in ipairs(getTargetCharacters()) do
		local hrp = char.HumanoidRootPart
		local emitter = Instance.new("ParticleEmitter")
		emitter.Rate = 60
		emitter.Lifetime = NumberRange.new(1, 2)
		emitter.Speed = NumberRange.new(10, 20)
		emitter.SpreadAngle = Vector2.new(360, 360)
		emitter.Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.fromRGB(255, 0, 80)),
			ColorSequenceKeypoint.new(0.5, Color3.fromRGB(0, 242, 234)),
			ColorSequenceKeypoint.new(1, Color3.fromRGB(255, 220, 0)),
		})
		emitter.Parent = hrp
		task.delay(2.5, function()
			emitter.Enabled = false
			Debris:AddItem(emitter, 3)
		end)
	end
end

-- ==========================================
-- EKSEKUSI EVENT DARI BRIDGE
-- ==========================================
local function handleCommand(cmd)
	if type(cmd) ~= "table" then return end
	local actionName = tostring(cmd.action or "notify")
	local handler = Actions[actionName] or Actions.notify

	local ok, err = pcall(handler, cmd)
	if not ok then
		warn("[TikTokBridge] Gagal menjalankan aksi '" .. actionName .. "': " .. tostring(err))
	end
end

-- ==========================================
-- 1. MODE OPEN CLOUD (MessagingService)
-- ==========================================
if CONFIG.ENABLE_OPEN_CLOUD then
	task.spawn(function()
		local ok, err = pcall(function()
			MessagingService:SubscribeAsync(CONFIG.OPEN_CLOUD_TOPIC, function(message)
				local decodeOk, data = pcall(function()
					return HttpService:JSONDecode(message.Data)
				end)
				if decodeOk and data then
					handleCommand(data)
				end
			end)
		end)
		if ok then
			print("[TikTokBridge] MessagingService (Open Cloud) aktif pada topic:", CONFIG.OPEN_CLOUD_TOPIC)
		else
			warn("[TikTokBridge] Open Cloud tidak aktif di environment ini (normal di Studio):", err)
		end
	end)
end

-- ==========================================
-- 2. MODE HTTP POLLING (Studio / Local / VPS)
-- ==========================================
if CONFIG.ENABLE_HTTP_POLLING then
	task.spawn(function()
		print("[TikTokBridge] HTTP Polling dimulai ke:", CONFIG.BRIDGE_URL)
		while true do
			local url = CONFIG.BRIDGE_URL
				.. "/api/roblox/poll?room=" .. HttpService:UrlEncode(CONFIG.ROOM_ID)
				.. "&key=" .. HttpService:UrlEncode(CONFIG.SECRET_KEY)
			local ok, response = pcall(function()
				return HttpService:GetAsync(url)
			end)

			if ok and response then
				local decodeOk, payload = pcall(function()
					return HttpService:JSONDecode(response)
				end)
				if decodeOk and payload and type(payload.events) == "table" then
					for _, cmd in ipairs(payload.events) do
						handleCommand(cmd)
					end
				end
			end

			task.wait(CONFIG.POLL_INTERVAL)
		end
	end)
end
