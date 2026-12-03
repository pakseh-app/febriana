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
