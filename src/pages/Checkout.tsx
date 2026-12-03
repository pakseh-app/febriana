import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { buildOrderMessage, rupiah, waLink } from '../lib/format'
import { requireSupabase } from '../lib/supabase'
import { saveMyOrder } from '../components/NotifBell'
import { sellPrice } from '../lib/types'
import type { OrderItem } from '../lib/types'

export default function Checkout() {
  const { cart, clearCart, storeName, whatsapp, refresh, paymentMethods } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [payId, setPayId] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const total = cart.reduce((n, l) => n + sellPrice(l.product, l.size) * l.qty, 0)
  const payMethod = paymentMethods.find((m) => m.id === payId) || paymentMethods[0]

  if (cart.length === 0) return <p className="card">Keranjang kosong — isi dulu dari katalog.</p>

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim() || !phone.trim() || !address.trim()) { setError('Isi nama, nomor WhatsApp, dan alamat lengkap.'); return }
    if (paymentMethods.length > 0 && !payMethod) { setError('Pilih metode pembayaran dulu.'); return }
    setSaving(true)
    try {
      const items: OrderItem[] = cart.map((l) => ({
        product_id: l.product.id,
        name: l.product.name,
        size: l.size || undefined,
        color: l.color || undefined,
        qty: l.qty,
        price: sellPrice(l.product, l.size),
      }))
      const sb = requireSupabase()
      // Kode pesanan otomatis, misal FEB-20261123-AB12 — tampil di admin,
      // pesan WhatsApp, label cetak, dan halaman Lacak Pesanan.
      const orderCode = `FEB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
      // Simpan pesanan dulu (status Menunggu Konfirmasi), baru buka WhatsApp.
      const { error: insertError } = await sb.from('orders').insert({
        order_code: orderCode,
        customer_name: name.trim(),
        customer_whatsapp: phone.trim(),
        address: address.trim(),
        items,
        total,
        note: note.trim() || null,
        payment_method: payMethod?.name || null,
        status: 'Menunggu Konfirmasi',
      })
      if (insertError) throw insertError
      // Simpan kode pesanan di perangkat ini supaya lonceng notifikasi di
      // header bisa memberi tahu kalau status pesanan berubah.
      saveMyOrder({ code: orderCode, status: 'Menunggu Konfirmasi', total, created_at: new Date().toISOString() })
      const message = buildOrderMessage(storeName, { customer_name: name.trim(), customer_whatsapp: phone.trim(), address: address.trim(), items, total, note })
        + `\nKode pesanan: ${orderCode}`
        + (payMethod ? `\nPembayaran: ${payMethod.name}` : '')
      clearCart()
      await refresh()
      window.open(waLink(whatsapp, message), '_blank')
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pesanan. Coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="font-display text-3xl font-bold mb-4">Checkout</h1>
      <div className="card mb-4">
        {cart.map((l) => (
          <div key={`${l.product.id}-${l.size}-${l.color}`} className="flex justify-between text-sm py-1">
            <span>{l.product.name} x{l.qty}</span>
            <span>{rupiah(sellPrice(l.product, l.size) * l.qty)}</span>
          </div>
        ))}
        <div className="flex justify-between font-bold border-t mt-2 pt-2"><span>Total produk</span><span>{rupiah(total)}</span></div>
        <p className="text-xs text-gray-500 mt-2">Ongkir dihitung admin setelah konfirmasi (tiap alamat beda biayanya) dan diinfokan lewat WhatsApp — admin bisa menanggung ongkirnya atau membebankannya ke pembeli.</p>
      </div>
      <form onSubmit={submit} className="card space-y-4">
        <div><label className="label">Nama pelanggan</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">Nomor WhatsApp</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" /></div>
        <div><label className="label">Alamat lengkap</label><textarea className="input" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} /></div>
        <div><label className="label">Catatan (opsional)</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        {paymentMethods.length > 0 && (
          <div>
            <label className="label">Metode pembayaran</label>
            <div className="space-y-2">
              {paymentMethods.map((m) => (
                <label key={m.id} className={`flex items-start gap-3 border rounded-xl px-4 py-3 cursor-pointer ${payMethod?.id === m.id ? 'border-gold bg-beige' : 'border-sand bg-white'}`}>
                  <input type="radio" name="pay" className="mt-1" checked={payMethod?.id === m.id} onChange={() => setPayId(m.id)} />
                  <span className="flex-1">
                    <span className="font-medium block">{m.name}</span>
                    {(m.type === 'bank' || m.type === 'ewallet') && m.account_number && (
                      <span className="text-sm text-gray-600 block">{m.bank_name} · {m.account_number} a.n. {m.account_holder}</span>
                    )}
                    {m.type === 'qris' && <span className="text-sm text-gray-600 block">Scan kode QRIS di bawah</span>}
                    {m.type === 'cod' && <span className="text-sm text-gray-600 block">Bayar saat barang diterima</span>}
                    {m.note && <span className="text-xs text-gray-500 block">{m.note}</span>}
                  </span>
                </label>
              ))}
            </div>
            {payMethod && (payMethod.type === 'bank' || payMethod.type === 'ewallet') && payMethod.account_number && (
              <div className="mt-3 bg-beige rounded-xl px-4 py-3 text-sm">
                <div>Transfer <b>{rupiah(total)}</b> ke:</div>
                <div className="font-bold text-lg mt-1">{payMethod.bank_name} — {payMethod.account_number}</div>
                <div className="text-gray-600">a.n. {payMethod.account_holder}</div>
                <button
                  type="button"
                  className="btn-outline !py-1 !px-3 text-sm mt-2"
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(payMethod.account_number || ''); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard tidak tersedia */ }
                  }}
                >
                  {copied ? 'Nomor disalin ✓' : 'Salin Nomor Rekening'}
                </button>
              </div>
            )}
            {payMethod && payMethod.type === 'qris' && payMethod.qris_image_url && (
              <div className="mt-3 bg-beige rounded-xl px-4 py-3 text-sm text-center">
                <div>Scan kode QRIS sebesar <b>{rupiah(total)}</b>:</div>
                <img src={payMethod.qris_image_url} alt="Kode QRIS" className="w-48 h-48 object-contain mx-auto mt-2 bg-white rounded-xl" />
              </div>
            )}
            {payMethod && payMethod.type === 'cod' && (
              <p className="text-sm text-gray-600 mt-2">Siapkan uang pas sebesar <b>{rupiah(total)}</b> saat kurir tiba.</p>
            )}
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary w-full" disabled={saving}>{saving ? 'Menyimpan pesanan…' : 'Pesan via WhatsApp'}</button>
        <p className="text-xs text-gray-500">Pesanan disimpan dulu dengan status “Menunggu Konfirmasi”, lalu WhatsApp admin terbuka dengan pesan otomatis terisi. Tekan kirim di WhatsApp.</p>
      </form>
    </div>
  )
}
