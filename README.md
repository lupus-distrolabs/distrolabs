# TikTok Live × Roblox Interactive Bridge (Multi-User Web App)

Web dashboard publik yang memungkinkan **siapa saja** menghubungkan akun TikTok Live mereka sendiri ke game Roblox mereka secara terpisah (setiap pengguna otomatis mendapat **Room ID** & **Secret Key** sendiri).

## Cara Menjalankan di Lokal
```bash
npm install
npm start
```
Lalu buka `http://localhost:3000`.

## Cara Deploy ke Internet (Supaya Semua Orang Bisa Akses)

### Opsi 1: Render.com (Gratis & Paling Mudah)
1. Upload folder project ini ke repository **GitHub** kamu.
2. Buka [render.com](https://render.com) → **New +** → **Blueprint** (atau **Web Service**).
3. Pilih repository GitHub kamu (Render otomatis membaca `render.yaml`).
4. Klik **Deploy**. Setelah selesai, kamu dapat URL publik seperti `https://tiktok-roblox-bridge.onrender.com`!
5. Script Roblox di tab **Koneksi & Script Roblox** otomatis mengisi `BRIDGE_URL` dengan URL publik kamu!

### Opsi 2: Railway / Fly.io / VPS (Docker)
Project ini sudah dilengkapi `Dockerfile`. Di Railway cukup connect repo GitHub, atau di VPS jalankan:
```bash
docker build -t tiktok-roblox-bridge .
docker run -d -p 3000:3000 --name tiktok-roblox tiktok-roblox-bridge
```

### Opsi 3: Langsung Online dari PC Sendiri (Cloudflare Tunnel - Gratis)
Jika ingin langsung publik tanpa upload ke server:
```bash
cloudflared tunnel --url http://localhost:3000
```
Bagikan URL `https://xxxx.trycloudflare.com` yang muncul ke siapa saja!
