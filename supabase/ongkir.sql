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
