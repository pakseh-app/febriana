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
