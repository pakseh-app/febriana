-- Alamat pengirim (toko) untuk Formulir Pengiriman.
-- Jalankan SEKALI di Supabase > SQL Editor > Run.
-- Alamat ini diisi sekali di dashboard admin > Pengaturan Toko, lalu
-- otomatis tercetak di setiap Formulir Pengiriman.

alter table public.settings
  add column if not exists address text;
