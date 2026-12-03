import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base '/' (alamat absolut dari root domain).
// Dulu './' (relatif): dari halaman dalam seperti /produk/:id browser
// mencari file aplikasi di /produk/assets/... sehingga 404 dan halaman
// blank — link produk yang dibagikan tidak bisa dibuka. Dengan '/',
// file aplikasi selalu dimuat dari /assets/... dari halaman mana pun.
// Aman karena febriana.web.id adalah domain utama dan alamat
// pakseh-app.github.io/febriana/... dialihkan (301) ke domain itu.
export default defineConfig({
  plugins: [react()],
  base: '/',
})
