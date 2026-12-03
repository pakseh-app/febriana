import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { StoreProvider } from './context/StoreContext'
import Layout from './components/Layout'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Track from './pages/Track'
import PrintLabel from './pages/PrintLabel'
import FormulirPengiriman from './pages/FormulirPengiriman'
import { About, Contact } from './pages/Info'
import Admin from './pages/Admin'

// Situs bisa dibuka dari dua alamat: pakseh-app.github.io/febriana/
// (path diawali /febriana/) dan domain sendiri febriana.web.id
// (path mulai dari /). Basename harus mengikuti alamat yang dipakai,
// kalau tidak router tidak menemukan rute apa pun dan halaman putih kosong.
// Di laptop (npm run dev) tetap "/".
const basename = import.meta.env.DEV
  ? '/'
  : window.location.pathname.startsWith('/febriana')
    ? '/febriana'
    : '/'
export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter basename={basename}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/katalog" element={<Catalog />} />
            <Route path="/produk/:id" element={<ProductDetail />} />
            <Route path="/keranjang" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/lacak" element={<Track />} />
            <Route path="/cetak-label/:id" element={<PrintLabel />} />
            <Route path="/formulir-pengiriman/:id" element={<FormulirPengiriman />} />
            <Route path="/tentang" element={<About />} />
            <Route path="/kontak" element={<Contact />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  )
}
