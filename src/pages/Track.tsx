import { useState } from 'react'
import { requireSupabase } from '../lib/supabase'
import { rupiah } from '../lib/format'
import { ORDER_STATUSES, type OrderItem } from '../lib/types'

type TrackedOrder = {
  id: string
  order_code: string | null
  status: string
  total: number
  resi: string | null
  payment_method: string | null
  shipping_cost: number | null
  shipping_bearer: string | null
  courier: string | null
  created_at: string
  items: OrderItem[]
}

export default function Track() {
  const [phone, setPhone] = useState('')
  const [orders, setOrders] = useState<TrackedOrder[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  async function search(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setOrders(null)
    if (!phone.trim()) { setError('Isi nomor WhatsApp yang dipakai saat checkout.'); return }
    setLoading(true)
    try {
      const { data, error: rpcError } = await requireSupabase().rpc('lacak_pesanan', { p_wa: phone.trim() })
      if (rpcError) throw rpcError
      setOrders((data || []) as TrackedOrder[])
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : 'Gagal melacak. Pastikan supabase/payment-and-resi.sql sudah dijalankan di SQL Editor.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="font-display text-3xl font-bold mb-2">Lacak Pesanan</h1>
      <p className="text-sm text-gray-500 mb-4">Masukkan nomor WhatsApp yang kamu pakai saat checkout, atau kode pesanan (misal FEB-20261123-AB12), untuk melihat status pesanan dan nomor resinya.</p>
      <form onSubmit={search} className="card space-y-3">
        <div><label className="label">Nomor WhatsApp / Kode Pesanan</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx atau FEB-20261123-AB12" /></div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary w-full" disabled={loading}>{loading ? 'Mencari…' : 'Lacak Pesanan'}</button>
      </form>

      {orders && orders.length === 0 && <p className="card mt-4">Tidak ada pesanan dengan nomor WhatsApp itu. Periksa lagi nomornya (boleh dengan atau tanpa kode +62).</p>}
      <div className="space-y-3 mt-4">
        {orders?.map((o) => {
          const step = o.status === 'Dibatalkan' ? -1 : ORDER_STATUSES.indexOf(o.status)
          return (
            <div key={o.id} className="card">
              <div className="flex justify-between flex-wrap gap-2">
                <div>
                  <div className="font-bold">{o.items.map((it) => `${it.name} x${it.qty}`).join(', ')}</div>
                  {o.order_code && <div className="text-xs font-mono bg-beige rounded px-2 py-0.5 inline-block mt-1">{o.order_code}</div>}
                  <div className="text-xs text-gray-500">{new Date(o.created_at).toLocaleString('id-ID')}</div>
                  {o.payment_method && <div className="text-xs text-gray-500">Pembayaran: {o.payment_method}</div>}
                  {(o.shipping_cost ?? 0) > 0 && <div className="text-xs text-gray-500">Ongkir: {rupiah(Number(o.shipping_cost))}{o.shipping_bearer === 'toko' ? ' (gratis, ditanggung toko)' : ' (ditanggung pembeli)'}</div>}
                </div>
                <div className="font-bold text-right">Total dibayar<br />{rupiah(Number(o.total) + (o.shipping_bearer === 'pembeli' ? Number(o.shipping_cost ?? 0) : 0))}</div>
              </div>
              {o.status === 'Dibatalkan' ? (
                <p className="text-sm text-red-600 mt-3 font-medium">Pesanan ini dibatalkan.</p>
              ) : (
                <div className="mt-3 space-y-1">
                  {ORDER_STATUSES.map((s, i) => (
                    <div key={s} className={`flex items-center gap-2 text-sm ${i <= step ? 'text-ink font-medium' : 'text-gray-400'}`}>
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${i <= step ? 'bg-ink text-white' : 'bg-beige'}`}>{i < step ? '✓' : i + 1}</span>
                      {s}
                    </div>
                  ))}
                </div>
              )}
              {o.resi && (
                <div className="mt-3 bg-beige rounded-xl px-4 py-3 text-sm">
                  <div>Nomor resi: <b>{o.resi}</b>{o.courier ? ` · Kurir ${o.courier.toUpperCase()}` : ''}</div>
                  <div className="flex gap-2 mt-2 flex-wrap">
                    <button
                      className="btn-outline !py-1 !px-3 text-sm"
                      onClick={async () => {
                        try { await navigator.clipboard.writeText(o.resi || ''); setCopied(o.id); setTimeout(() => setCopied(''), 2000) } catch { /* clipboard tidak tersedia */ }
                      }}
                    >
                      {copied === o.id ? 'Resi disalin ✓' : 'Salin Resi'}
                    </button>
                    <a className="btn-outline !py-1 !px-3 text-sm" target="_blank" rel="noreferrer" href={`https://cekresi.com/?resi=${encodeURIComponent(o.resi)}&courier=${o.courier || 'jne'}`}>
                      Cek di CekResi
                    </a>
                  </div>
                </div>
              )}
              {o.status === 'Dikirim' && !o.resi && <p className="text-sm text-gray-500 mt-3">Pesananmu sudah dikirim — nomor resi akan muncul di sini setelah admin mengisinya.</p>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
