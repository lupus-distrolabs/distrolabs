--[[
    TikTok Live x Roblox Bridge - Client UI Notifikasi
    Letakkan script ini di: StarterPlayer -> StarterPlayerScripts -> LocalScript (beri nama: TikTokNotifyClient)
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local notifyEvent = ReplicatedStorage:WaitForChild("TikTokNotifyEvent")

-- Buat ScreenGui Notifikasi
local screenGui = Instance.new("ScreenGui")
screenGui.Name = "TikTokLiveNotifications"
screenGui.ResetOnSpawn = false
screenGui.Parent = playerGui

local container = Instance.new("Frame")
container.Name = "ToastContainer"
container.Size = UDim2.new(0, 360, 0.5, 0)
container.Position = UDim2.new(0.5, -180, 0.04, 0)
container.BackgroundTransparency = 1
container.Parent = screenGui

local layout = Instance.new("UIListLayout")
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.Padding = UDim.new(0, 8)
layout.HorizontalAlignment = Enum.HorizontalAlignment.Center
layout.Parent = container

local ACCENT_COLORS = {
	gift = Color3.fromRGB(254, 44, 85),
	chat = Color3.fromRGB(37, 244, 238),
	like = Color3.fromRGB(255, 190, 11),
	follow = Color3.fromRGB(56, 239, 125),
	share = Color3.fromRGB(168, 85, 247),
	info = Color3.fromRGB(37, 244, 238),
}

local function showToast(title, subtitle, eventType)
	local toast = Instance.new("Frame")
	toast.Size = UDim2.new(1, 0, 0, 62)
	toast.BackgroundColor3 = Color3.fromRGB(18, 20, 28)
	toast.BackgroundTransparency = 1
	toast.BorderSizePixel = 0
	toast.Parent = container

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 12)
	corner.Parent = toast

	local accent = ACCENT_COLORS[eventType] or ACCENT_COLORS.info
	local stroke = Instance.new("UIStroke")
	stroke.Color = accent
	stroke.Thickness = 2
	stroke.Transparency = 0.2
	stroke.Parent = toast

	local bar = Instance.new("Frame")
	bar.Size = UDim2.new(0, 6, 1, -16)
	bar.Position = UDim2.new(0, 10, 0, 8)
	bar.BackgroundColor3 = accent
	bar.BorderSizePixel = 0
	bar.Parent = toast

	local barCorner = Instance.new("UICorner")
	barCorner.CornerRadius = UDim.new(1, 0)
	barCorner.Parent = bar

	local titleLabel = Instance.new("TextLabel")
	titleLabel.Size = UDim2.new(1, -34, 0, 24)
	titleLabel.Position = UDim2.new(0, 26, 0, 8)
	titleLabel.BackgroundTransparency = 1
	titleLabel.Font = Enum.Font.GothamBold
	titleLabel.TextSize = 16
	titleLabel.TextColor3 = accent
	titleLabel.TextXAlignment = Enum.TextXAlignment.Left
	titleLabel.Text = tostring(title)
	titleLabel.Parent = toast

	local subLabel = Instance.new("TextLabel")
	subLabel.Size = UDim2.new(1, -34, 0, 22)
	subLabel.Position = UDim2.new(0, 26, 0, 32)
	subLabel.BackgroundTransparency = 1
	subLabel.Font = Enum.Font.GothamMedium
	subLabel.TextSize = 14
	subLabel.TextColor3 = Color3.fromRGB(240, 244, 250)
	subLabel.TextXAlignment = Enum.TextXAlignment.Left
	subLabel.TextTruncate = Enum.TextTruncate.AtEnd
	subLabel.Text = tostring(subtitle)
	subLabel.Parent = toast

	TweenService:Create(toast, TweenInfo.new(0.25, Enum.EasingStyle.Back), {
		BackgroundTransparency = 0.12,
	}):Play()

	task.delay(4, function()
		if toast and toast.Parent then
			local fade = TweenService:Create(toast, TweenInfo.new(0.3), {
				BackgroundTransparency = 1,
			})
			fade:Play()
			fade.Completed:Wait()
			toast:Destroy()
		end
	end)
end

notifyEvent.OnClientEvent:Connect(function(payload)
	if type(payload) == "table" then
		showToast(payload.title or "TikTok Live", payload.subtitle or "", payload.eventType)
	end
end)
