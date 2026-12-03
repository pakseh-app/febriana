-- GABUNGAN semua fitur baru FEBRIANA — jalankan SEKALI di Supabase > SQL Editor > Run.
-- Isi file ini = payment-and-resi.sql + order-code-and-label.sql + ongkir.sql
-- + sender-address.sql + size-prices.sql, sudah diurutkan dengan benar.
-- File-file aslinya tetap ada (tidak dihapus) — file ini hanya supaya
-- cukup jalankan satu kali. Aman dijalankan ulang (idempotent).

-- Metode pembayaran + nomor resi. Jalankan SEKALI di Supabase > SQL Editor > Run.
-- 1) Tabel payment_methods: bank (BRI/BNI/Mandiri/dll), QRIS, e-wallet, COD.
-- 2) Kolom baru di orders: payment_method (teks, misal "Transfer BRI")
--    dan resi (teks, diisi admin saat status Dikirim).
-- 3) Fungsi lacak_pesanan(wa): pengunjung bisa melacak pesanannya dengan
--    nomor WhatsApp, tanpa bisa membaca pesanan orang lain.

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null default 'bank',
  bank_name text,
  account_number text,
  account_holder text,
  qris_image_url text,
  note text,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.payment_methods enable row level security;

drop policy if exists "baca metode pembayaran aktif" on public.payment_methods;
create policy "baca metode pembayaran aktif" on public.payment_methods
  for select using (active = true);

drop policy if exists "admin kelola metode pembayaran" on public.payment_methods;
create policy "admin kelola metode pembayaran" on public.payment_methods
  for all to authenticated using (true) with check (true);

grant select on public.payment_methods to anon, authenticated;
grant insert, update, delete on public.payment_methods to authenticated;

-- Contoh awal (ubah/hapus dari dashboard admin nanti):
insert into public.payment_methods (name, type, bank_name, account_number, account_holder, sort_order)
select * from (values
  ('Transfer BRI', 'bank', 'BRI', '1234567890', 'FEBRIANA', 1),
  ('Transfer BNI', 'bank', 'BNI', '0987654321', 'FEBRIANA', 2),
  ('Transfer Mandiri', 'bank', 'Mandiri', '1122334455', 'FEBRIANA', 3),
  ('QRIS', 'qris', null, null, 'FEBRIANA', 4),
  ('COD (Bayar di Tempat)', 'cod', null, null, null, 5)
) as v(name, type, bank_name, account_number, account_holder, sort_order)
where not exists (select 1 from public.payment_methods);

alter table public.orders
  add column if not exists payment_method text,
  add column if not exists resi text;

-- Lacak pesanan berdasarkan nomor WhatsApp pembeli. Hanya mengembalikan
-- pesanan dengan nomor itu, dan hanya kolom yang aman ditampilkan.
-- DROP dulu: kalau fungsi ini sudah ada dari versi sebelumnya dengan
-- kolom yang lebih sedikit, CREATE OR REPLACE akan ditolak Postgres
-- (ERROR 42P13) karena tipe kembalian tidak boleh berubah.
drop function if exists public.lacak_pesanan(text);
create or replace function public.lacak_pesanan(p_wa text)
returns table (
  id uuid,
  status text,
  total numeric,
  resi text,
  payment_method text,
  created_at timestamptz,
  items jsonb
)
language sql stable security definer set search_path = public as $$
  select id, status, total, resi, payment_method, created_at, items
  from public.orders
  where regexp_replace(customer_whatsapp, '[^0-9]', '', 'g')
      = regexp_replace(p_wa, '[^0-9]', '', 'g')
  order by created_at desc
  limit 10;
$$;

grant execute on function public.lacak_pesanan(text) to anon, authenticated;

-- ============================================================

-- Kode pesanan otomatis + lacak pakai kode pesanan.
-- Jalankan SEKALI di Supabase > SQL Editor > Run.
-- Kode pesanan bentuknya FEB-20261123-AB12, dibuat otomatis oleh website
-- saat checkout, disimpan di kolom order_code, dan tampil di admin,
-- pesan WhatsApp, label cetak, dan halaman Lacak Pesanan.

alter table public.orders
  add column if not exists order_code text;

create unique index if not exists orders_order_code_unique
  on public.orders (order_code);

-- Isi kode untuk pesanan lama yang belum punya.
update public.orders
set order_code = 'FEB-' || to_char(created_at, 'YYYYMMDD') || '-' || upper(substr(replace(id::text, '-', ''), 1, 4))
where order_code is null;

-- Lacak pesanan sekarang bisa pakai nomor WhatsApp ATAU kode pesanan.
-- DROP dulu supaya tidak kena ERROR 42P13 kalau fungsi lama masih ada.
drop function if exists public.lacak_pesanan(text);
create or replace function public.lacak_pesanan(p_wa text)
returns table (
  id uuid,
  order_code text,
  status text,
  total numeric,
  resi text,
  payment_method text,
  created_at timestamptz,
  items jsonb
)
language sql stable security definer set search_path = public as $$
  select id, order_code, status, total, resi, payment_method, created_at, items
  from public.orders
  where regexp_replace(customer_whatsapp, '[^0-9]', '', 'g')
      = regexp_replace(p_wa, '[^0-9]', '', 'g')
     or upper(order_code) = upper(trim(p_wa))
  order by created_at desc
  limit 10;
$$;

grant execute on function public.lacak_pesanan(text) to anon, authenticated;

-- ============================================================

-- Ongkir per pesanan + penanggung ongkir + kurir.
-- Jalankan SEKALI di Supabase > SQL Editor > Run.
-- Ongkir diisi admin per pesanan (tiap alamat beda biayanya), lalu admin
-- memilih ditanggung pembeli (ongkir ditambah ke total bayar) atau
-- ditanggung toko (gratis ongkir, total tetap). Kurir dipilih saat isi resi
-- (JNE / J&T dulu; nanti dipakai juga untuk lacak paket otomatis).

alter table public.orders
  add column if not exists shipping_cost numeric not null default 0,
  add column if not exists shipping_bearer text not null default 'pembeli',
  add column if not exists courier text;

-- Lacak pesanan sekarang juga mengembalikan ongkir, penanggung, dan kurir.
-- DROP dulu supaya tidak kena ERROR 42P13 kalau fungsi lama masih ada.
drop function if exists public.lacak_pesanan(text);
create or replace function public.lacak_pesanan(p_wa text)
returns table (
  id uuid,
  order_code text,
  status text,
  total numeric,
  resi text,
  payment_method text,
  shipping_cost numeric,
  shipping_bearer text,
  courier text,
  created_at timestamptz,
  items jsonb
)
language sql stable security definer set search_path = public as $$
  select id, order_code, status, total, resi, payment_method,
         shipping_cost, shipping_bearer, courier, created_at, items
  from public.orders
  where regexp_replace(customer_whatsapp, '[^0-9]', '', 'g')
      = regexp_replace(p_wa, '[^0-9]', '', 'g')
     or upper(order_code) = upper(trim(p_wa))
  order by created_at desc
  limit 10;
$$;

grant execute on function public.lacak_pesanan(text) to anon, authenticated;

-- ============================================================

-- Alamat pengirim (toko) untuk Formulir Pengiriman.
-- Jalankan SEKALI di Supabase > SQL Editor > Run.
-- Alamat ini diisi sekali di dashboard admin > Pengaturan Toko, lalu
-- otomatis tercetak di setiap Formulir Pengiriman.

alter table public.settings
  add column if not exists address text;

-- ============================================================

-- Harga berbeda per ukuran, misal daster: S = Rp20.000, XL = Rp35.000.
-- Jalankan SEKALI di Supabase > SQL Editor > New query > paste > Run.
-- Kolom baru: size_prices (jsonb), contoh isi:
--   {"S": {"price": 20000, "discount_price": null}, "XL": {"price": 35000, "discount_price": 30000}}
-- Kalau sebuah ukuran tidak ada di size_prices, website memakai harga
-- dasar produk (price / discount_price) seperti sebelumnya.

alter table public.products
  add column if not exists size_prices jsonb not null default '{}'::jsonb;

-- Isi awal untuk produk yang sudah ada: setiap ukuran yang sudah
-- terdaftar memakai harga dasar produk yang sekarang.
update public.products
set size_prices = (
  select coalesce(
    jsonb_object_agg(
      s,
      jsonb_build_object(
        'price', products.price,
        'discount_price', products.discount_price
      )
    ),
    '{}'::jsonb
  )
  from unnest(products.sizes) as s
)
where size_prices = '{}'::jsonb and cardinality(products.sizes) > 0;
