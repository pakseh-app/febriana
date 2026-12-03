import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { requireSupabase } from '../lib/supabase'
import { rupiah } from '../lib/format'

// Notifikasi pelanggan: pesanan yang dibuat dari perangkat ini disimpan
// di localStorage (kode + status terakhir). Saat halaman dimuat, status
// terbaru dicek lewat fungsi lacak_pesanan — kalau status berubah sejak
// terakhir dilihat, lonceng berbunyi (badge merah berisi jumlahnya).
// Kalau SQL payment-and-resi.sql belum dijalankan, RPC gagal dan lonceng
// diam saja (tidak menampilkan apa-apa), supaya toko tetap jalan normal.

export type MyOrder = { code: string; status: string; total: number; created_at: string }
export type OrderUpdate = MyOrder & { currentStatus: string }

const KEY = 'febriana-my-orders'

export function loadMyOrders(): MyOrder[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch { return [] }
}

export function saveMyOrder(o: MyOrder) {
  try {
    const list = loadMyOrders().filter((x) => x.code !== o.code)
    list.unshift(o)
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)))
  } catch { /* abaikan */ }
}

export function useOrderUpdates() {
  const [updates, setUpdates] = useState<OrderUpdate[]>([])
  useEffect(() => {
    let alive = true
    const mine = loadMyOrders()
    if (mine.length === 0) return
    ;(async () => {
      try {
        const sb = requireSupabase()
        const rows: OrderUpdate[] = []
        for (const m of mine) {
          const { data, error } = await sb.rpc('lacak_pesanan', { p_wa: m.code })
          if (error || !data || data.length === 0) continue
          rows.push({ ...m, currentStatus: String(data[0].status) })
        }
        if (alive) setUpdates(rows)
      } catch { /* SQL belum dijalankan / offline: diam saja */ }
    })()
    return () => { alive = false }
  }, [])
  const unread = updates.filter((u) => u.currentStatus !== u.status).length
  function markAllRead() {
    try {
      const next = loadMyOrders().map((m) => {
        const u = updates.find((x) => x.code === m.code)
        return u ? { ...m, status: u.currentStatus } : m
      })
      localStorage.setItem(KEY, JSON.stringify(next))
      setUpdates((prev) => prev.map((u) => ({ ...u, status: u.currentStatus })))
    } catch { /* abaikan */ }
  }
  return { updates, unread, markAllRead }
}

export default function NotifBell({ updates, unread, onMarkRead }: { updates: OrderUpdate[]; unread: number; onMarkRead: () => void }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const changed = updates.filter((u) => u.currentStatus !== u.status)
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative border border-sand rounded-full w-9 h-9 flex items-center justify-center text-lg" title="Notifikasi pesanan" aria-label="Notifikasi pesanan">
        🔔
        {unread > 0 && <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs rounded-full h-5 min-w-5 px-1 flex items-center justify-center">{unread}</span>}
      </button>
      {open && (
        <>
          <button aria-label="Tutup notifikasi" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-sand rounded-2xl shadow-lg z-50 overflow-hidden">
            <div className="px-4 py-3 font-bold border-b border-beige flex justify-between items-center gap-2">
              <span>Notifikasi Pesanan</span>
              {unread > 0 && <button className="text-xs font-normal text-gold underline" onClick={onMarkRead}>Tandai sudah dibaca</button>}
            </div>
            {updates.length === 0 && <p className="px-4 py-4 text-sm text-gray-500">Belum ada pesanan dari perangkat ini. Pesanan yang kamu buat di sini akan muncul di sini kalau statusnya berubah.</p>}
            {updates.length > 0 && changed.length === 0 && <p className="px-4 py-4 text-sm text-gray-500">Tidak ada perubahan status. Pesananmu masih diproses seperti terakhir kamu lihat.</p>}
            {changed.map((u) => (
              <button key={u.code} className="block w-full text-left px-4 py-3 border-b border-beige hover:bg-beige/50" onClick={() => { setOpen(false); navigate('/lacak') }}>
                <div className="text-sm font-medium">{u.code}</div>
                <div className="text-xs text-gray-600">Status berubah: {u.status} → <b>{u.currentStatus}</b></div>
                <div className="text-xs text-gray-500">{rupiah(u.total)} · ketuk untuk lacak</div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
