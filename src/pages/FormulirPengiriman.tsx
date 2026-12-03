import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { requireSupabase } from '../lib/supabase'
import { useStore } from '../context/StoreContext'
import { rupiah } from '../lib/format'
import type { Order } from '../lib/types'

// Formulir Pengiriman — lembar yang dicetak dan diserahkan ke tim ekspedisi.
// Berisi data pengirim (toko) dan penerima, isi paket, dan kolom kosong
// untuk kurir mengisi nomor resi. Setelah resi didapat, admin memasukkannya
// di dashboard, barulah pembeli bisa melacak di halaman Lacak Pesanan.
export default function FormulirPengiriman() {
  const { id } = useParams()
  const { settings, storeName } = useStore()
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    requireSupabase().from('orders').select('*').eq('id', id).maybeSingle()
      .then(({ data, error: e }) => {
        if (e) setError(e.message)
        else if (data) setOrder(data as Order)
        else setError('Pesanan tidak ditemukan.')
      })
  }, [id])

  if (error) return <p className="card">{error}</p>
  if (!order) return <p className="card">Memuat formulir…</p>

  const totalBayar = Number(order.total) + (order.shipping_bearer === 'pembeli' ? Number(order.shipping_cost ?? 0) : 0)

  return (
    <div className="max-w-2xl mx-auto">
      <div className="no-print flex gap-2 mb-4 flex-wrap">
        <button className="btn-primary" onClick={() => window.print()}>🖨️ Cetak Formulir</button>
        <button className="btn-outline" onClick={() => window.close()}>Tutup</button>
        <p className="text-sm text-gray-500 self-center">Cetak lembar ini dan serahkan ke kurir. Kolom resi diisi kurir, lalu admin memasukkan nomornya ke dashboard.</p>
      </div>
      <div className="bg-white rounded-xl p-6 border">
        <div className="text-center border-b pb-4">
          <div className="font-display text-2xl font-bold tracking-widest">{storeName}</div>
          <div className="font-bold mt-1">FORMULIR PENGIRIMAN</div>
          <div className="text-sm text-gray-500">Kode pesanan: <span className="font-mono font-bold text-ink">{order.order_code || order.id.slice(0, 8)}</span> · {new Date(order.created_at || Date.now()).toLocaleString('id-ID')}</div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
          <div className="border rounded-lg p-4">
            <div className="font-bold text-xs text-gray-500">PENGIRIM</div>
            <div className="font-medium mt-1">{storeName}</div>
            <div className="text-gray-600 whitespace-pre-line">{settings?.address || '— alamat pengirim belum diisi (Admin → Pengaturan Toko) —'}</div>
            <div className="text-gray-600 mt-1">WA: {settings?.whatsapp || '—'}</div>
          </div>
          <div className="border rounded-lg p-4">
            <div className="font-bold text-xs text-gray-500">PENERIMA</div>
            <div className="font-medium mt-1">{order.customer_name}</div>
            <div className="text-gray-600">{order.customer_whatsapp}</div>
            <div className="text-gray-600 whitespace-pre-line">{order.address}</div>
          </div>
        </div>

        <table className="w-full text-sm mt-4">
          <thead><tr className="border-b text-left text-gray-500"><th className="py-2">Isi Paket</th><th className="py-2 text-center">Qty</th><th className="py-2 text-right">Harga</th></tr></thead>
          <tbody>
            {order.items.map((it, i) => (
              <tr key={i} className="border-b"><td className="py-2">{it.name} {[it.size, it.color].filter(Boolean).join(' / ')}</td><td className="py-2 text-center">{it.qty}</td><td className="py-2 text-right">{rupiah(it.price * it.qty)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="text-sm mt-3 space-y-1">
          <div className="flex justify-between"><span>Total produk</span><span>{rupiah(Number(order.total))}</span></div>
          {(order.shipping_cost ?? 0) > 0 && <div className="flex justify-between"><span>Ongkir {order.shipping_bearer === 'toko' ? '(ditanggung toko)' : '(ditanggung pembeli)'}</span><span>{rupiah(Number(order.shipping_cost))}</span></div>}
          <div className="flex justify-between font-bold text-base border-t pt-2"><span>Total dibayar</span><span>{rupiah(totalBayar)}</span></div>
          {order.payment_method && <div className="text-gray-600">Pembayaran: {order.payment_method}</div>}
        </div>

        <div className="grid grid-cols-2 gap-4 mt-5 text-sm">
          <div className="border rounded-lg p-4">
            <div className="font-bold text-xs text-gray-500">DIISI KURIR</div>
            <div className="mt-3">Kurir: <b>{order.courier ? order.courier.toUpperCase() : '________________'}</b></div>
            <div className="mt-3">Nomor resi: <b>{order.resi || '________________'}</b></div>
          </div>
          <div className="border rounded-lg p-4">
            <div className="font-bold text-xs text-gray-500">CATATAN</div>
            <div className="mt-2 text-gray-600">{order.note || '—'}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-8 text-sm text-center">
          <div><div className="border-t pt-1 mt-16">Pengirim ({storeName})</div></div>
          <div><div className="border-t pt-1 mt-16">Penerima / Kurir</div></div>
        </div>
      </div>
    </div>
  )
}
