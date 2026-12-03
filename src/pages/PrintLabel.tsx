import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { requireSupabase } from '../lib/supabase'
import { useStore } from '../context/StoreContext'
import { rupiah } from '../lib/format'
import type { Order } from '../lib/types'

// Label pengiriman untuk dicetak dan ditempel di paket — seperti label
// resi di Shopee: kode pesanan + QR, pengirim, penerima, isi paket, resi.
export default function PrintLabel() {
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
  if (!order) return <p className="card">Memuat label…</p>

  return (
    <div className="max-w-lg mx-auto">
      <div className="no-print flex gap-2 mb-4">
        <button className="btn-primary" onClick={() => window.print()}>🖨️ Cetak Label</button>
        <button className="btn-outline" onClick={() => window.close()}>Tutup</button>
        <p className="text-sm text-gray-500 self-center">Label ini hanya untuk admin — jangan dibagikan ke publik.</p>
      </div>
      <div className="border-2 border-dashed border-ink rounded-xl p-5 bg-white">
        <div className="flex justify-between items-start gap-3">
          <div>
            <div className="font-display text-2xl font-bold tracking-widest">{storeName}</div>
            <div className="text-xs text-gray-500">Label Pengiriman</div>
          </div>
          {order.order_code && (
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(order.order_code)}`}
              alt={`QR ${order.order_code}`}
              className="w-24 h-24"
            />
          )}
        </div>
        <div className="mt-3 text-center">
          <div className="font-mono font-bold text-xl tracking-wider">{order.order_code || order.id.slice(0, 8)}</div>
          <div className="text-xs text-gray-500">Kode Pesanan</div>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
          <div className="border rounded-lg p-3">
            <div className="font-bold text-xs text-gray-500">PENGIRIM</div>
            <div className="font-medium mt-1">{storeName}</div>
            <div className="text-gray-600">{settings?.whatsapp ? `WA ${settings.whatsapp}` : ''}</div>
          </div>
          <div className="border rounded-lg p-3">
            <div className="font-bold text-xs text-gray-500">PENERIMA</div>
            <div className="font-medium mt-1">{order.customer_name}</div>
            <div className="text-gray-600">{order.customer_whatsapp}</div>
            <div className="text-gray-600 whitespace-pre-line">{order.address}</div>
          </div>
        </div>
        <div className="mt-3 text-sm border rounded-lg p-3">
          <div className="font-bold text-xs text-gray-500">ISI PAKET</div>
          {order.items.map((it, i) => (
            <div key={i} className="flex justify-between"><span>{it.name} {[it.size, it.color].filter(Boolean).join(' / ')} x{it.qty}</span><span>{rupiah(it.price * it.qty)}</span></div>
          ))}
          <div className="flex justify-between font-bold border-t mt-2 pt-2"><span>Total produk</span><span>{rupiah(Number(order.total))}</span></div>
          {(order.shipping_cost ?? 0) > 0 && <div className="flex justify-between text-sm"><span>Ongkir{order.shipping_bearer === 'toko' ? ' (ditanggung toko)' : ''}</span><span>{rupiah(Number(order.shipping_cost))}</span></div>}
          <div className="flex justify-between font-bold"><span>Total dibayar</span><span>{rupiah(Number(order.total) + (order.shipping_bearer === 'pembeli' ? Number(order.shipping_cost ?? 0) : 0))}</span></div>
          {order.payment_method && <div className="text-gray-600 mt-1">Pembayaran: {order.payment_method}</div>}
          {order.courier && <div className="text-gray-600 mt-1">Kurir: {order.courier.toUpperCase()}</div>}
        </div>
        <div className="mt-3 text-sm border rounded-lg p-3 flex justify-between items-center">
          <div>
            <div className="font-bold text-xs text-gray-500">NOMOR RESI</div>
            <div className="font-mono font-bold text-lg">{order.resi || '— belum diisi —'}</div>
          </div>
          <div className="text-right">
            <div className="font-bold text-xs text-gray-500">STATUS</div>
            <div className="font-medium">{order.status}</div>
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-3 text-center">Ditempel di paket · {new Date(order.created_at || Date.now()).toLocaleString('id-ID')}</p>
      </div>
    </div>
  )
}
