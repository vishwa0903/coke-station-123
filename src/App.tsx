import React, { useState, useEffect } from 'react'
import { supabase, studentFromUser, type AuthenticatedStudent } from './lib/supabase'
import spriteBottleImg from './imports/imgbin_904daed808a2e97dee6e150ac6335f2c.png'

// ── Item icon helpers ──────────────────────────────────────────────────
// Some items (like Sprite) use a real picture instead of an emoji.
// normalizeEmoji maps any old saved path to the bundled image URL, and
// ItemEmoji renders a small <img> for pictures and plain text for emojis.
function normalizeEmoji(value: string): string {
  if (!value) return '🥤'
  if (value.includes('imgbin_904daed808a2e97dee6e150ac6335f2c')) return spriteBottleImg
  return value
}
function isEmojiImage(value: string): boolean {
  return value.startsWith('/') || value.startsWith('http') || value.startsWith('data:')
}
function ItemEmoji({ value, size = 16 }: { value: string; size?: number }) {
  const v = normalizeEmoji(value)
  if (isEmojiImage(v)) {
    return <img src={v} alt="" style={{ width: size, height: size, objectFit: 'contain', display: 'inline-block', verticalAlign: 'middle', borderRadius: 4 }} />
  }
  return <>{v}</>
}


// ── Types ──────────────────────────────────────────────────────────────
type Size = { label: string; price: number }
type MenuItem = { id: string; name: string; emoji: string; category: string; sizes: Size[]; inStock?: boolean }
type NewMenuItemInput = { name: string; emoji: string; category: string; sizeLabel: string; price: number }
type CartItem = { id: string; name: string; size: string; price: number; qty: number; emoji: string }
type PaymentMethod = 'online' | 'cod'
type OrderStatus = 'new' | 'preparing' | 'done' | 'delivered' | 'cancelled'
type Order = {
  id: string
  shopSessionId: string | null
  hostel: string
  studentUserId: string | null
  studentName: string
  studentPhone: string
  items: CartItem[]
  total: number
  payment: PaymentMethod
  paymentReference: string | null
  note: string
  status: OrderStatus
  time: Date
  amountReceived: number | null   // null = not yet confirmed
  deliveryPaymentMethod: 'cash' | 'upi' | null   // how a COD order was paid at delivery
  deliveryPaymentStatus: 'paid' | null           // paid status of the delivery-time payment
}

type ShopPaymentSettings = { upiId: string; qrCode: string }

type ShopSession = {
  id: string
  openedAt: Date
  closedAt: Date | null
}

// ── Data ───────────────────────────────────────────────────────────────
const DEFAULT_MENU: MenuItem[] = [
  { id: 'maggie', name: 'Maggie', emoji: '🍜', category: 'Maggie', sizes: [{ label: 'Regular', price: 35 }] },
  { id: 'cheese-maggie', name: 'Cheese Maggie', emoji: '🧀', category: 'Maggie', sizes: [{ label: 'Regular', price: 40 }] },
  { id: 'chicken-maggie', name: 'Chicken Maggie', emoji: '🍜', category: 'Maggie', sizes: [{ label: 'Regular', price: 45 }] },
  { id: 'cheese-chicken-maggie', name: 'Cheese Chicken Maggie', emoji: '🍜', category: 'Maggie', sizes: [{ label: 'Regular', price: 50 }] },
  { id: 'bread-omelette', name: 'Bread Omelette', emoji: '🍳', category: 'Eggs', sizes: [{ label: 'Regular', price: 35 }] },
  { id: 'double-omelette', name: 'Double Omelette', emoji: '🥚', category: 'Eggs', sizes: [{ label: 'Regular', price: 25 }] },
  { id: 'tea', name: 'Tea', emoji: '🍵', category: 'Hot Drinks', sizes: [{ label: 'Cup', price: 10 }] },
  { id: 'coffee', name: 'Coffee', emoji: '☕', category: 'Hot Drinks', sizes: [{ label: 'Cup', price: 10 }] },
  { id: 'double-coffee', name: 'Double Coffee', emoji: '☕', category: 'Hot Drinks', sizes: [{ label: 'Cup', price: 20 }] },
  { id: 'cold-coffee', name: 'Cold Coffee', emoji: '🥤', category: 'Hot Drinks', sizes: [{ label: 'Glass', price: 25 }] },
  { id: 'veg-sandwich', name: 'Veg Sandwich', emoji: '🥪', category: 'Sandwiches', sizes: [{ label: 'Regular', price: 35 }] },
  { id: 'paneer-sandwich', name: 'Paneer Sandwich', emoji: '🧀', category: 'Sandwiches', sizes: [{ label: 'Regular', price: 40 }] },
  { id: 'chicken-sandwich', name: 'Chicken Sandwich', emoji: '🥪', category: 'Sandwiches', sizes: [{ label: 'Regular', price: 45 }] },
  { id: 'lays', name: 'Lays', emoji: '🥔', category: 'Snacks', sizes: [{ label: 'Pack', price: 40 }] },
  { id: 'mad-angles', name: 'Mad Angles', emoji: '🔺', category: 'Snacks', sizes: [{ label: 'Pack', price: 20 }] },
  { id: 'milkmist', name: 'Malkmist Biscuit', emoji: '🍪', category: 'Snacks', sizes: [{ label: 'Small', price: 20 }, { label: 'Large', price: 50 }] },
  { id: 'dark-fantasy', name: 'Dark Fantasy Biscuit', emoji: '🍫', category: 'Snacks', sizes: [{ label: 'Pack', price: 30 }] },
  { id: 'coke', name: 'Coke', emoji: '🥤', category: 'Cold Drinks', sizes: [{ label: '250ml', price: 20 }, { label: '500ml', price: 40 }] },
  { id: 'sprite', name: 'Sprite', emoji: spriteBottleImg, category: 'Cold Drinks', sizes: [{ label: '250ml', price: 20 }, { label: '500ml', price: 40 }] },
  { id: 'tata-glucose', name: 'Tata Glucose', emoji: '🧃', category: 'Cold Drinks', sizes: [{ label: 'Bottle', price: 10 }] },
]

const HOSTELS: { group: string; names: string[] }[] = [
  {
    group: "🧑 Boys Hostel",
    names: [
      'Agate', 'Garnet A', 'Garnet B', 'Garnet C',
      'Zircon A', 'Zircon B', 'Zircon C',
      'Amber A', 'Amber B', 'Coral',
      'Aquamarine A', 'Aquamarine B',
      'Ruby', 'Emerald', 'Pearl', 'Sapphire', 'Topaz',
      'Lapse', 'Diamond', 'Jade', 'Jasper', 'Amethyst',
    ],
  },
  {
    group: "👧 Girls Hostel",
    names: ['Opal A', 'Opal B', 'Opal C', 'Opal D', 'Opal E', 'Opal F', 'Beryl'],
  },
]

const CATEGORIES = ['All', 'Maggie', 'Eggs', 'Sandwiches', 'Hot Drinks', 'Cold Drinks', 'Snacks']
const CAT_ICONS: Record<string, string> = {
  All: '🌙', Maggie: '🍜', Eggs: '🍳', Sandwiches: '🥪',
  'Hot Drinks': '☕', 'Cold Drinks': '🥤', Snacks: '🍟',
}

const HOSTEL_COORDS: Record<string, [number, number] | null> = {
  'Agate':         [10.761972329341848, 78.81344710553711],
  'Garnet A':      [10.762477663774742, 78.8116940022908],
  'Garnet B':      [10.763116412513945, 78.81154359153844],
  'Garnet C':      [10.763765944253219, 78.81257403719225],
  'Zircon A':      [10.76611561182894,  78.81766942670703],
  'Zircon B':      [10.766827060027667, 78.8176882021708],
  'Zircon C':      [10.766571465868802, 78.81645170377682],
  'Amber A':       [10.767455653085474, 78.81372756403573],
  'Amber B':       [10.768155893576875, 78.8137727409353],
  'Coral':         null,
  'Aquamarine A':  [10.76768611455801,  78.81850166360299],
  'Aquamarine B':  [10.76833654651372,  78.81854994101829],
  'Ruby':          [10.76446802441282,  78.81730781944076],
  'Emerald':       null,
  'Pearl':         [10.764369780909952, 78.81530430672512],
  'Sapphire':      null,
  'Topaz':         [10.765409805279175, 78.81628364855764],
  'Lapse':         [10.7644172088081,   78.81388012298368],
  'Diamond':       [10.763509230636153, 78.81429704240408],
  'Jade':          [10.763469977977124, 78.81793070098591],
  'Jasper':        [10.76904011281244,  78.81851530816624],
  'Amethyst':      [10.76644465631129,  78.81455796707907],
  'Opal A':        [10.758153826296763, 78.82075127997778],
  'Opal B':        [10.758153826296763, 78.82075127997778],
  'Opal C':        [10.758153826296763, 78.82075127997778],
  'Opal D':        [10.758153826296763, 78.82075127997778],
  'Opal E':        [10.758153826296763, 78.82075127997778],
  'Opal F':        [10.758153826296763, 78.82075127997778],
  'Beryl':         [10.758153826296763, 78.82075127997778],
}

function mapsUrl(coords: [number, number]) {
  return `https://www.google.com/maps?q=${coords[0]},${coords[1]}`
}

const OWNER_PIN = 'coke123'

function cartKey(id: string, size: string) { return `${id}__${size}` }
function fmt(n: number) { return n.toLocaleString('en-IN') }
function timeStr(d: Date) {
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
}

function indiaDayKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}-${value('day')}`
}

function fullDateStr(date: Date) {
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  })
}

function shortDateStr(date: Date) {
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
  })
}

async function loadXlsxLibrary(): Promise<any> {
  // Try local module first (works offline / in strict CSP)
  try {
    const mod = await import('xlsx')
    return (mod && (mod.default || mod)) as any
  } catch (err) {
    // fallback to CDN if dynamic import fails
  }

  const globalWindow = window as typeof window & { XLSX?: any }
  if (globalWindow.XLSX) return globalWindow.XLSX

  return new Promise((resolve, reject) => {
    const scriptId = 'owner-history-xlsx-script'
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', () => resolve(globalWindow.XLSX), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load Excel library.')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.id = scriptId
    script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
    script.async = true
    script.onload = () => resolve(globalWindow.XLSX)
    script.onerror = () => reject(new Error('Failed to load Excel library.'))
    document.head.appendChild(script)
  })
}

type SupabaseOrderRow = {
  id: string
  shop_session_id: string | null
  student_user_id: string | null
  hostel: string
  student_name: string
  student_phone: string
  items: CartItem[]
  total: number
  payment: PaymentMethod
  payment_reference: string | null
  note: string
  status: OrderStatus
  created_at: string
  amount_received: number | null
  delivery_payment_method: string | null
  delivery_payment_status: string | null
}

function ordersFromRows(value: unknown): Order[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(row => row && typeof row === 'object')
    .map(value => {
      const row = value as SupabaseOrderRow
      return {
        id: row.id,
        shopSessionId: row.shop_session_id ?? null,
        studentUserId: row.student_user_id ?? null,
        hostel: row.hostel,
        studentName: row.student_name,
        studentPhone: row.student_phone,
        items: Array.isArray(row.items)
          ? (row.items as unknown[]).filter(it => it && typeof it === 'object').map(raw => {
              const it = raw as Partial<CartItem>
              return {
                id: String(it.id ?? ''),
                name: String(it.name ?? ''),
                size: String(it.size ?? ''),
                price: Number(it.price ?? 0),
                qty: Number(it.qty ?? 1),
                emoji: typeof it.emoji === 'string' ? it.emoji : '🥤',
              }
            })
          : [],
        total: Number(row.total),
        payment: row.payment,
        paymentReference: row.payment_reference,
        note: row.note ?? '',
        status: row.status,
        time: new Date(row.created_at),
        amountReceived: row.amount_received === null ? null : Number(row.amount_received),
        deliveryPaymentMethod: (row.delivery_payment_method === 'cash' || row.delivery_payment_method === 'upi')
          ? (row.delivery_payment_method as 'cash' | 'upi')
          : null,
        deliveryPaymentStatus: row.delivery_payment_status === 'paid' ? ('paid' as const) : null,
      }
    })
    .filter(order => !Number.isNaN(order.time.getTime()))
}

type SupabaseSessionRow = {
  id: string
  opened_at: string
  closed_at: string | null
}

function sessionsFromRows(value: unknown): ShopSession[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(row => row && typeof row === 'object')
    .map(value => {
      const row = value as SupabaseSessionRow
      return {
        id: row.id,
        openedAt: new Date(row.opened_at),
        closedAt: row.closed_at ? new Date(row.closed_at) : null,
      }
    })
    .filter(session => !Number.isNaN(session.openedAt.getTime()) && (!session.closedAt || !Number.isNaN(session.closedAt.getTime())))
}

type SupabaseMenuRow = {
  id: string
  name: string
  emoji: string
  category: string
  sizes: Size[]
  in_stock: boolean
}

function menuFromRows(value: unknown): MenuItem[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(row => row && typeof row === 'object')
    .map(value => {
      const row = value as SupabaseMenuRow
      return {
        id: row.id,
        name: row.name,
        emoji: normalizeEmoji(row.emoji),
        category: row.category,
        sizes: Array.isArray(row.sizes) ? row.sizes.map(size => ({ label: String(size.label), price: Number(size.price) })) : [],
        inStock: row.in_stock,
      }
    })
    .filter(item => item.id && item.name && item.sizes.length > 0)
}


// Student accounts are stored securely in Supabase Auth. Supabase keeps the
// signed-in session in the browser and restores it when the app is reopened.

// ── Direct UPI payment ─────────────────────────────────────────────────
// Public merchant address only. Never put a UPI PIN or banking secret here.
const UPI_ID = 'vishwashanmugam09032008@okaxis'

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', scheme: 'tez://upi/pay', bg: '#1a73e8', text: 'white', icon: 'G' },
  { id: 'phonepe', name: 'PhonePe', scheme: 'phonepe://pay', bg: '#5f259f', text: 'white', icon: 'P' },
  { id: 'paytm', name: 'Paytm', scheme: 'paytmmp://pay', bg: '#00BAF2', text: '#00274a', icon: 'Pt' },
  { id: 'upi', name: 'Other UPI', scheme: 'upi://pay', bg: '#16826c', text: 'white', icon: '₹' },
]

function directUpiUrl(scheme: string, amount: number, transactionRef: string, upiId: string) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: 'Coke Station',
    am: amount.toFixed(2),
    cu: 'INR',
    tr: transactionRef,
    tn: `Coke Station order ${transactionRef}`,
  })
  return `${scheme}?${params.toString()}`
}

function UpiModal({ amount, transactionRef, upiId, onPaymentStarted, onClose }: {
  amount: number
  transactionRef: string
  upiId: string
  onPaymentStarted: () => Promise<boolean>
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [openingApp, setOpeningApp] = useState(false)
  const [saveError, setSaveError] = useState('')

  async function openUpiApp(scheme: string) {
    if (openingApp) return
    setOpeningApp(true)
    setSaveError('')
    // Selecting a UPI app only starts the payment flow. The real order is created only after
    // the payment is successfully verified in the payment gateway response.
    const saved = await onPaymentStarted()
    if (!saved) {
      setOpeningApp(false)
      setSaveError('The payment session could not be started. Please try again.')
      return
    }
    window.location.href = directUpiUrl(scheme, amount, transactionRef, upiId)
  }

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(upiId)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(6px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 440, backgroundColor: '#13121a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '24px 24px 0 0', padding: '20px 20px 30px', animation: 'slideUp 0.25s ease', fontFamily: "'Outfit', system-ui, sans-serif", maxHeight: '92vh', overflowY: 'auto' }}
        onClick={e => e.stopPropagation()}>
        <style>{`@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <div style={{ width: 32, height: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 4 }} />
        </div>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: '13px', color: '#9996a8', marginBottom: 4 }}>Pay directly to Coke Station</div>
          <div style={{ fontWeight: 900, fontSize: '30px', color: '#f0ece4' }}>₹{amount}</div>
          <button onClick={copyUpiId} style={{ marginTop: 7, background: 'none', border: 'none', color: '#60a5fa', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {upiId} · {copied ? 'Copied!' : 'Copy UPI ID'}
          </button>
          <div style={{ fontSize: '11px', color: '#6b6880', marginTop: 4 }}>Order reference: {transactionRef}</div>
        </div>

        <div style={{ fontSize: '12px', fontWeight: 700, color: '#9996a8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Choose an installed UPI app</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
          {UPI_APPS.map(app => (
            <button key={app.id} onClick={() => openUpiApp(app.scheme)} disabled={openingApp}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.09)', backgroundColor: '#1a1822', cursor: openingApp ? 'wait' : 'pointer', opacity: openingApp ? 0.6 : 1, fontFamily: 'inherit' }}>
              <div style={{ width: 40, height: 40, borderRadius: '11px', backgroundColor: app.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '14px', color: app.text, flexShrink: 0 }}>{app.icon}</div>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#f0ece4', textAlign: 'left' }}>{app.name}</span>
            </button>
          ))}
        </div>
        {openingApp && <div style={{ textAlign: 'center', color: '#60a5fa', fontSize: '12px', fontWeight: 700, marginBottom: 10 }}>Saving order and opening payment app…</div>}
        {saveError && <div style={{ color: '#e8332a', fontSize: '12px', fontWeight: 700, marginBottom: 10 }}>⚠ {saveError}</div>}

        <div style={{ backgroundColor: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.22)', borderRadius: '12px', padding: '11px 12px', color: '#9996a8', fontSize: '12px', lineHeight: 1.55 }}>
          Selecting a UPI app only opens the payment flow. No food order is created or confirmed until the payment is successfully verified.
        </div>
        <div style={{ color: '#6b6880', fontSize: '11px', lineHeight: 1.5, marginTop: 9, textAlign: 'center' }}>
          Check the receiver and amount before entering your UPI PIN. Coke Station never asks for your PIN or OTP.
        </div>

        <button onClick={onClose} style={{ width: '100%', background: 'none', border: 'none', color: '#6b6880', fontSize: '13px', marginTop: 10, cursor: 'pointer', fontFamily: 'inherit', padding: '6px' }}>Cancel</button>
      </div>
    </div>
  )
}

// ── Image helper: read a QR/UPI image file and shrink it to a small data URL ──
function resizeImageToDataUrl(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the image file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Could not load the image.'))
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale))
          const h = Math.max(1, Math.round(img.height * scale))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) { resolve(String(reader.result)); return }
          ctx.drawImage(img, 0, 0, w, h)
          resolve(canvas.toDataURL('image/png'))
        } catch { resolve(String(reader.result)) }
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

// ── Owner: Online Payment Update (UPI ID + QR code) ───────────────────
function OnlinePaymentUpdateModal({ settings, onSave, onClose }: {
  settings: ShopPaymentSettings
  onSave: (upiId: string, qrCode: string) => Promise<boolean>
  onClose: () => void
}) {
  const [tab, setTab] = useState<'upi' | 'qr'>('upi')
  const [upiInput, setUpiInput] = useState(settings.upiId)
  const [qrDataUrl, setQrDataUrl] = useState(settings.qrCode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    setUpiInput(settings.upiId)
    setQrDataUrl(settings.qrCode)
    setError('')
    setSaved('')
  }, [settings])

  async function handleSave() {
    if (busy) return
    setBusy(true)
    setError('')
    setSaved('')
    const nextUpiId = tab === 'upi' ? upiInput.trim() : (upiInput.trim() || settings.upiId)
    const nextQrCode = tab === 'qr' ? qrDataUrl : (qrDataUrl || settings.qrCode)
    if (tab === 'upi' && !nextUpiId) {
      setError('Enter the UPI ID.')
      setBusy(false)
      return
    }
    const ok = await onSave(nextUpiId, nextQrCode)
    setBusy(false)
    if (!ok) {
      setError('Could not save. Run ONLINE_PAYMENT_UPDATE.sql in Supabase and try again.')
      return
    }
    setSaved(tab === 'upi' ? 'UPI ID saved ✓' : 'QR code saved ✓')
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setSaved('')
    if (!file.type.startsWith('image/')) { setError('Please choose an image file (PNG or JPG).'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Image is too large. Choose an image under 5 MB.'); return }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 640)
      setQrDataUrl(dataUrl)
    } catch {
      setError('Could not read that image. Try another file.')
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.7)' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '15px 17px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: '19px', color: '#f0ece4' }}>💳 Online Payment Update</div>
            <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>UPI ID and QR code used for delivery-time payments</div>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px', flexShrink: 0 }}>✕</button>
        </div>

        <div style={{ padding: '16px 16px 22px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
            <button onClick={() => { setTab('upi'); setError(''); setSaved('') }}
              style={{ padding: '12px', borderRadius: '12px', border: '1px solid', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: '13px',
                backgroundColor: tab === 'upi' ? 'rgba(96,165,250,0.14)' : '#17151f',
                borderColor: tab === 'upi' ? 'rgba(96,165,250,0.5)' : 'rgba(255,255,255,0.1)',
                color: tab === 'upi' ? '#60a5fa' : '#9996a8' }}>
              📝 UPI Update
            </button>
            <button onClick={() => { setTab('qr'); setError(''); setSaved('') }}
              style={{ padding: '12px', borderRadius: '12px', border: '1px solid', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: '13px',
                backgroundColor: tab === 'qr' ? 'rgba(34,197,94,0.14)' : '#17151f',
                borderColor: tab === 'qr' ? 'rgba(34,197,94,0.5)' : 'rgba(255,255,255,0.1)',
                color: tab === 'qr' ? '#22c55e' : '#9996a8' }}>
              🖼️ QR Code Update
            </button>
          </div>

          {tab === 'upi' ? (
            <div>
              <label style={{ display: 'block', color: '#9996a8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Food Stall UPI ID</label>
              <input value={upiInput} onChange={e => { setUpiInput(e.target.value); setSaved('') }} placeholder="yourupi@bank"
                style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', padding: '13px 15px', color: '#f0ece4', fontSize: '14px', fontFamily: 'inherit', outline: 'none' }} />
              <div style={{ color: '#6b6880', fontSize: '11px', marginTop: 6, lineHeight: 1.5 }}>This UPI ID is shown to the student when they pay at delivery time.</div>
            </div>
          ) : (
            <div>
              <div style={{ color: '#9996a8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Food Stall UPI QR Code</div>
              {qrDataUrl ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <img src={qrDataUrl} alt="UPI QR code" style={{ width: '100%', maxWidth: 260, borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', background: '#fff' }} />
                  <div style={{ color: '#22c55e', fontSize: '12px', fontWeight: 700 }}>✓ Current QR code preview</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, backgroundColor: '#17151f', border: '1px dashed rgba(255,255,255,0.25)', borderRadius: '14px', padding: '26px 14px', color: '#6b6880', textAlign: 'center' }}>
                  <div style={{ fontSize: '34px' }}>🖼️</div>
                  <div style={{ fontSize: '12px' }}>No QR code saved yet.<br />Upload your UPI QR code below.</div>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
              <button onClick={() => fileRef.current?.click()} style={{ width: '100%', marginTop: 12, backgroundColor: qrDataUrl ? '#1e1c28' : '#22c55e', color: qrDataUrl ? '#f0ece4' : '#07130c', border: 'none', borderRadius: '12px', padding: '13px', fontWeight: 800, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit' }}>
                {qrDataUrl ? '🔄 Replace QR Code' : '📤 Upload QR Code'}
              </button>
              {qrDataUrl && (
                <button onClick={() => { setQrDataUrl(''); setSaved('') }} style={{ width: '100%', marginTop: 8, background: 'none', border: 'none', color: '#ff7060', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', padding: '6px' }}>Remove QR code</button>
              )}
            </div>
          )}

          {error && <div style={{ marginTop: 12, backgroundColor: 'rgba(232,51,42,0.1)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '10px', padding: '10px 12px', color: '#ff7060', fontSize: '12px', fontWeight: 700 }}>⚠ {error}</div>}
          {saved && <div style={{ marginTop: 12, backgroundColor: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: '10px', padding: '10px 12px', color: '#22c55e', fontSize: '12px', fontWeight: 800 }}>✓ {saved}</div>}

          <button onClick={handleSave} disabled={busy}
            style={{ width: '100%', marginTop: 16, backgroundColor: tab === 'upi' ? '#60a5fa' : '#22c55e', color: tab === 'upi' ? '#08111f' : '#07130c', border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 900, fontSize: '15px', cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.68 : 1, fontFamily: 'inherit' }}>
            {busy ? 'Saving…' : tab === 'upi' ? '💾 Save UPI ID' : '💾 Save QR Code'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Delivery Partner: Pay Online screen (QR + UPI ID) ─────────────────
function PayOnlineModal({ order, settings, busy, error, onConfirm, onBack, onClose }: {
  order: Order
  settings: ShopPaymentSettings
  busy: boolean
  error: string
  onConfirm: () => void
  onBack: () => void
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(settings.upiId)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { setCopied(false) }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(8px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 440, maxHeight: '94vh', overflowY: 'auto', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.75)' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '15px 17px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: '19px', color: '#f0ece4' }}>📱 Pay Online</div>
            <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>Delivery-time UPI payment</div>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px', flexShrink: 0 }}>✕</button>
        </div>

        <div style={{ padding: '16px 18px 22px', textAlign: 'center' }}>
          <div style={{ backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '13px', padding: '11px 13px', marginBottom: 16, textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: '13px', color: '#9996a8', flexWrap: 'wrap' }}>
              <span>🏠 {order.hostel}</span>
              <span>👤 {order.studentName}</span>
            </div>
            <div style={{ fontSize: '13px', color: '#9996a8', marginTop: 4 }}>Order reference: {order.paymentReference || order.id.slice(0, 8)}</div>
          </div>

          <div style={{ fontSize: '13px', color: '#9996a8', marginBottom: 4 }}>Ask the student to pay</div>
          <div style={{ fontWeight: 900, fontSize: '34px', color: '#f0ece4', marginBottom: 16 }}>₹{fmt(order.total)}</div>

          {settings.qrCode ? (
            <img src={settings.qrCode} alt="Scan to pay" style={{ width: '100%', maxWidth: 280, borderRadius: '16px', border: '1px solid rgba(255,255,255,0.14)', background: '#fff', margin: '0 auto 12px', display: 'block' }} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, backgroundColor: '#17151f', border: '1px dashed rgba(255,255,255,0.25)', borderRadius: '14px', padding: '24px 14px', color: '#6b6880', marginBottom: 12 }}>
              <div style={{ fontSize: '34px' }}>🖼️</div>
              <div style={{ fontSize: '12px', lineHeight: 1.5 }}>No QR code uploaded yet.<br />Ask the student to pay to the UPI ID below.</div>
            </div>
          )}

          <div style={{ backgroundColor: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.25)', borderRadius: '12px', padding: '11px 13px', marginBottom: 12 }}>
            <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Food Stall UPI ID</div>
            <div style={{ color: '#60a5fa', fontSize: '15px', fontWeight: 800, wordBreak: 'break-all' }}>{settings.upiId || 'Not set — add it in Online Payment Update'}</div>
            {settings.upiId && (
              <button onClick={copyUpiId} style={{ marginTop: 8, background: 'none', border: 'none', color: '#60a5fa', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                {copied ? 'Copied!' : '📋 Copy UPI ID'}
              </button>
            )}
          </div>

          <div style={{ color: '#9996a8', fontSize: '11px', lineHeight: 1.6, marginBottom: 14 }}>
            The student scans this QR code (or pays to the UPI ID above) with GPay, PhonePe or Paytm. Confirm only after you see the payment success on their phone.
          </div>

          {error && <div style={{ backgroundColor: 'rgba(232,51,42,0.1)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '10px', padding: '10px 12px', color: '#ff7060', fontSize: '12px', fontWeight: 700, marginBottom: 12 }}>⚠ {error}</div>}

          <button onClick={onConfirm} disabled={busy}
            style={{ width: '100%', backgroundColor: '#22c55e', color: '#07130c', border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 900, fontSize: '15px', cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.68 : 1, fontFamily: 'inherit' }}>
            {busy ? 'Confirming…' : '✓ Payment Received — Confirm'}
          </button>
          <button onClick={onBack} disabled={busy} style={{ width: '100%', background: 'none', border: 'none', color: '#9996a8', fontSize: '13px', cursor: 'pointer', padding: '11px', fontFamily: 'inherit', marginTop: 4 }}>← Back</button>
        </div>
      </div>
    </div>
  )
}


function localIndianMobile(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(2, 12)
  return digits.slice(0, 10)
}

function isIndianMobile(phone: string) {
  return /^[6-9]\d{9}$/.test(localIndianMobile(phone))
}

function toE164(phone: string) {
  return `+91${localIndianMobile(phone)}`
}

function phoneAuthMessage(message: string) {
  const text = message.toLowerCase()
  if (
    text.includes('unsupported phone provider') ||
    text.includes('phone provider is disabled') ||
    text.includes('phone signups are disabled')
  ) {
    return 'Phone signups are disabled in Supabase. Enable Phone signups and turn Phone confirmations off.'
  }
  if (text.includes('rate limit') || text.includes('too many')) {
    return 'Too many OTP requests. Please wait a few minutes and try again.'
  }
  if (text.includes('already registered') || text.includes('already exists')) {
    return 'An account with this mobile number already exists.'
  }
  if (text.includes('not confirmed')) {
    return 'This mobile number is not verified. Register again to receive a new OTP.'
  }
  return message
}

function getStoredStudentProfiles(): Record<string, { name: string; phone: string }> {
  try {
    const raw = localStorage.getItem('coke_student_profiles')
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveStudentProfile(student: AuthenticatedStudent) {
  const profiles = getStoredStudentProfiles()
  const key = localIndianMobile(student.phone)
  profiles[key] = { name: student.name.trim(), phone: localIndianMobile(student.phone) }
  localStorage.setItem('coke_student_profiles', JSON.stringify(profiles))
}

function clearStudentProfile(studentPhone: string) {
  const profiles = getStoredStudentProfiles()
  delete profiles[localIndianMobile(studentPhone)]
  localStorage.setItem('coke_student_profiles', JSON.stringify(profiles))
}

// ── Input helper ───────────────────────────────────────────────────────
function Field({ label, type = 'text', value, onChange, placeholder, error }: {
  label: string; type?: string; value: string
  onChange: (v: string) => void; placeholder?: string; error?: string
}) {
  return (
    <div>
      <label style={{ fontSize: '12px', fontWeight: 700, color: '#9996a8', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ width: '100%', backgroundColor: '#1a1822', border: `1px solid ${error ? '#e8332a' : 'rgba(255,255,255,0.12)'}`, borderRadius: '12px', padding: '13px 15px', color: '#f0ece4', fontSize: '14px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }}
      />
      {error && <div style={{ fontSize: '11px', color: '#e8332a', fontWeight: 600, marginTop: 4 }}>⚠ {error}</div>}
    </div>
  )
}

// ── Login Screen ───────────────────────────────────────────────────────
function LoginScreen({ onStudent, onOwner }: { onStudent: (student: AuthenticatedStudent) => void; onOwner: (pin: string) => void }) {
  const [screen, setScreen] = useState<'role' | 'student-login' | 'student-register' | 'student-forgot' | 'student-reset' | 'owner-pin'>('role')

  // Student login
  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)

  // Student forgotten password
  const [recoverName, setRecoverName] = useState('')
  const [recoverPhone, setRecoverPhone] = useState('')
  const [recoverError, setRecoverError] = useState('')
  const [recoverBusy, setRecoverBusy] = useState(false)
  const [recoverVerified, setRecoverVerified] = useState(false)
  const [resetPassword, setResetPassword] = useState('')
  const [resetConfirm, setResetConfirm] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetDone, setResetDone] = useState(false)

  // Student registration
  const [regName, setRegName] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')
  const [regErrors, setRegErrors] = useState<Record<string, string>>({})
  const [registerBusy, setRegisterBusy] = useState(false)

  // Owner
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState(false)

  async function handleStudentLogin() {
    setLoginError('')
    if (!isIndianMobile(loginPhone)) {
      setLoginError('Enter a valid 10-digit Indian mobile number.')
      return
    }
    if (!loginPassword) {
      setLoginError('Enter your password.')
      return
    }

    setLoginBusy(true)
    const { data, error } = await supabase.auth.signInWithPassword({
      phone: toE164(loginPhone),
      password: loginPassword,
    })
    setLoginBusy(false)

    if (error || !data.user) {
      setLoginError(error ? phoneAuthMessage(error.message) : 'Incorrect mobile number or password.')
      return
    }

    onStudent(studentFromUser(data.user))
  }

  async function handleRegister() {
    const errs: Record<string, string> = {}
    if (!regName.trim()) errs.name = 'Full name is required'
    if (!isIndianMobile(regPhone)) errs.phone = 'Enter a valid 10-digit Indian mobile number'
    if (!regPassword) errs.password = 'Password is required'
    else if (regPassword.length < 6) errs.password = 'Minimum 6 characters'
    if (regConfirm !== regPassword) errs.confirm = 'Passwords do not match'
    if (Object.keys(errs).length > 0) { setRegErrors(errs); return }

    setRegisterBusy(true)
    setRegErrors({})
    const { data, error } = await supabase.auth.signUp({
      phone: toE164(regPhone),
      password: regPassword,
      options: {
        data: {
          full_name: regName.trim(),
          phone: localIndianMobile(regPhone),
          role: 'student',
        },
      },
    })
    setRegisterBusy(false)

    if (error) {
      setRegErrors({ phone: phoneAuthMessage(error.message) })
      return
    }

    if (!data.session || !data.user) {
      setRegErrors({
        phone: 'Phone confirmation is still enabled in Supabase. Turn Phone confirmations off, then register again.',
      })
      return
    }

    const account = studentFromUser(data.user)
    saveStudentProfile(account)
    onStudent(account)
  }

  async function handleForgotPasswordVerify() {
    setRecoverError('')
    if (!recoverName.trim()) {
      setRecoverError('Enter the student name.')
      return
    }
    if (!isIndianMobile(recoverPhone)) {
      setRecoverError('Enter a valid 10-digit mobile number.')
      return
    }

    setRecoverBusy(true)
    const profiles = getStoredStudentProfiles()
    const key = localIndianMobile(recoverPhone)
    const match = profiles[key] && profiles[key].name.trim().toLowerCase() === recoverName.trim().toLowerCase()
    setRecoverBusy(false)

    if (!match) {
      setRecoverError('We could not verify that name and phone number match a student account.')
      setRecoverVerified(false)
      return
    }

    setRecoverVerified(true)
    setRecoverError('')
  }

  async function handleResetPassword() {
    setResetError('')
    if (!resetPassword || resetPassword.length < 6) {
      setResetError('New password must be at least 6 characters.')
      return
    }
    if (resetPassword !== resetConfirm) {
      setResetError('New password and confirm password must match.')
      return
    }

    const { data: sessionData } = await supabase.auth.getSession()
    if (sessionData.session) {
      const { error } = await supabase.auth.updateUser({ password: resetPassword })
      if (error) {
        setResetError(error.message || 'Could not update the password right now.')
        return
      }
    }

    setResetDone(true)
    setTimeout(() => {
      setScreen('student-login')
      setRecoverName('')
      setRecoverPhone('')
      setRecoverVerified(false)
      setResetPassword('')
      setResetConfirm('')
      setRecoverError('')
      setResetError('')
      setResetDone(false)
    }, 1800)
  }

  const Brand = () => (
    <div style={{ textAlign: 'center', marginBottom: 36 }}>
      <div style={{ fontSize: '48px', marginBottom: 10 }}>🥤</div>
      <h1 style={{ fontWeight: 900, fontSize: '30px', letterSpacing: '-0.03em', margin: 0, background: 'linear-gradient(135deg, #e8332a, #ff6b35)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Coke Station</h1>
      <p style={{ color: '#6b6880', fontSize: '13px', marginTop: 4, marginBottom: 10 }}>Hostel Night Canteen · Open 7PM onwards</p>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, backgroundColor: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)', color: '#22c55e', borderRadius: '100px', padding: '5px 11px', fontSize: '11px', fontWeight: 700 }}>
        📱 Phone + Password Login
      </div>
    </div>
  )

  const base: React.CSSProperties = { minHeight: '100vh', backgroundColor: '#0a0a0f', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: "'Outfit', system-ui, sans-serif", color: '#f0ece4' }
  const card: React.CSSProperties = { width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14 }
  const primaryBtn: React.CSSProperties = { backgroundColor: '#e8332a', color: 'white', fontWeight: 800, fontSize: '15px', padding: '15px', borderRadius: '13px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', transition: 'background 0.15s' }
  const ghostBtn: React.CSSProperties = { backgroundColor: 'transparent', border: 'none', color: '#9996a8', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', padding: '6px' }
  const secondaryBtn: React.CSSProperties = { backgroundColor: '#1a1822', color: '#f0ece4', fontWeight: 700, fontSize: '15px', padding: '15px', borderRadius: '13px', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', fontFamily: 'inherit' }

  if (screen === 'role') return (
    <div style={base}>
      <Brand />
      <div style={card}>
        <p style={{ textAlign: 'center', color: '#9996a8', fontSize: '14px', margin: '0 0 4px' }}>Who are you?</p>
        <button style={primaryBtn} onClick={() => setScreen('student-login')}
          onMouseOver={e => (e.currentTarget.style.backgroundColor = '#c42820')}
          onMouseOut={e => (e.currentTarget.style.backgroundColor = '#e8332a')}>
          🎓 Student Login
        </button>
        <button style={secondaryBtn} onClick={() => setScreen('owner-pin')}>
          🏪 Shop Owner Login
        </button>
      </div>
    </div>
  )

  if (screen === 'student-login') return (
    <div style={base}>
      <Brand />
      <div style={card}>
        <div style={{ fontWeight: 800, fontSize: '20px', letterSpacing: '-0.02em', marginBottom: 2 }}>Student Login</div>
        <Field label="Mobile Number" type="tel" value={loginPhone} onChange={v => { setLoginPhone(localIndianMobile(v)); setLoginError('') }} placeholder="10-digit mobile number" />
        <Field label="Password" type="password" value={loginPassword} onChange={v => { setLoginPassword(v); setLoginError('') }} placeholder="••••••••" />
        <div style={{ textAlign: 'right' }}>
          <button style={{ ...ghostBtn, color: '#e8332a', fontWeight: 700 }} onClick={() => { setRecoverName(''); setRecoverPhone(''); setRecoverVerified(false); setRecoverError(''); setResetDone(false); setScreen('student-forgot') }}>Forgot Password?</button>
        </div>
        {loginError && <div style={{ fontSize: '12px', color: '#e8332a', fontWeight: 600, lineHeight: 1.5 }}>⚠ {loginError}</div>}
        <button style={{ ...primaryBtn, opacity: loginBusy ? 0.7 : 1 }} onClick={handleStudentLogin} disabled={loginBusy}
          onMouseOver={e => { if (!loginBusy) e.currentTarget.style.backgroundColor = '#c42820' }}
          onMouseOut={e => (e.currentTarget.style.backgroundColor = '#e8332a')}>
          {loginBusy ? 'Logging in…' : 'Login →'}
        </button>
        <div style={{ textAlign: 'center', fontSize: '13px', color: '#9996a8' }}>
          No account?{' '}
          <span style={{ color: '#e8332a', cursor: 'pointer', fontWeight: 700 }} onClick={() => setScreen('student-register')}>Register here</span>
        </div>
        <button style={ghostBtn} onClick={() => setScreen('role')}>← Back</button>
      </div>
    </div>
  )

  if (screen === 'student-forgot') return (
    <div style={{ ...base, justifyContent: 'flex-start', padding: '40px 24px 24px', overflowY: 'auto' }}>
      <Brand />
      <div style={card}>
        <div style={{ fontWeight: 800, fontSize: '20px', letterSpacing: '-0.02em', marginBottom: 2 }}>Forgot Password</div>
        <div style={{ color: '#6b6880', fontSize: '12px', lineHeight: 1.5, marginBottom: 8 }}>Enter your details</div>
        <Field label="Student Name" value={recoverName} onChange={v => { setRecoverName(v); setRecoverError('') }} placeholder="Your full name" />
        <Field label="Registered Phone Number" type="tel" value={recoverPhone} onChange={v => { setRecoverPhone(localIndianMobile(v)); setRecoverError('') }} placeholder="10-digit mobile number" />
        {recoverError && <div style={{ fontSize: '12px', color: '#e8332a', fontWeight: 600, lineHeight: 1.5 }}>⚠ {recoverError}</div>}
        {!recoverVerified ? (
          <button style={{ ...primaryBtn, opacity: recoverBusy ? 0.7 : 1 }} onClick={handleForgotPasswordVerify} disabled={recoverBusy}>
            {recoverBusy ? 'Verifying…' : 'Verify Details'}
          </button>
        ) : (
          <>
            <Field label="New Password" type="password" value={resetPassword} onChange={v => { setResetPassword(v); setResetError('') }} placeholder="Minimum 6 characters" />
            <Field label="Confirm New Password" type="password" value={resetConfirm} onChange={v => { setResetConfirm(v); setResetError('') }} placeholder="Re-enter new password" />
            {resetError && <div style={{ fontSize: '12px', color: '#e8332a', fontWeight: 600, lineHeight: 1.5 }}>⚠ {resetError}</div>}
            {resetDone && <div style={{ fontSize: '12px', color: '#22c55e', fontWeight: 700 }}>✅ Password reset successfully. You can now log in with your new password.</div>}
            <button style={{ ...primaryBtn, opacity: recoverBusy ? 0.7 : 1 }} onClick={handleResetPassword} disabled={recoverBusy || resetDone}>
              {recoverBusy ? 'Resetting…' : 'Reset Password'}
            </button>
          </>
        )}
        <button style={ghostBtn} onClick={() => setScreen('student-login')}>← Back</button>
      </div>
    </div>
  )

  if (screen === 'student-register') return (
    <div style={{ ...base, justifyContent: 'flex-start', padding: '40px 24px 24px', overflowY: 'auto' }}>
      <Brand />
      <div style={card}>
        <div style={{ fontWeight: 800, fontSize: '20px', letterSpacing: '-0.02em', marginBottom: 2 }}>Create Account</div>
        <Field label="Full Name" value={regName} onChange={v => { setRegName(v); setRegErrors(e => ({ ...e, name: '' })) }} placeholder="Your full name" error={regErrors.name} />
        <Field label="Mobile Number" type="tel" value={regPhone} onChange={v => { setRegPhone(localIndianMobile(v)); setRegErrors(e => ({ ...e, phone: '' })) }} placeholder="10-digit mobile number" error={regErrors.phone} />
        <Field label="Password" type="password" value={regPassword} onChange={v => { setRegPassword(v); setRegErrors(e => ({ ...e, password: '' })) }} placeholder="Min. 6 characters" error={regErrors.password} />
        <Field label="Confirm Password" type="password" value={regConfirm} onChange={v => { setRegConfirm(v); setRegErrors(e => ({ ...e, confirm: '' })) }} placeholder="Re-enter password" error={regErrors.confirm} />
        <button style={{ ...primaryBtn, opacity: registerBusy ? 0.7 : 1 }} onClick={handleRegister} disabled={registerBusy}
          onMouseOver={e => { if (!registerBusy) e.currentTarget.style.backgroundColor = '#c42820' }}
          onMouseOut={e => (e.currentTarget.style.backgroundColor = '#e8332a')}>
          {registerBusy ? 'Creating Account…' : 'Create Account →'}
        </button>
        <div style={{ textAlign: 'center', fontSize: '13px', color: '#9996a8' }}>
          Already have an account?{' '}
          <span style={{ color: '#e8332a', cursor: 'pointer', fontWeight: 700 }} onClick={() => { setLoginPhone(regPhone); setScreen('student-login') }}>Login</span>
        </div>
        <button style={ghostBtn} onClick={() => setScreen('role')}>← Back</button>
      </div>
    </div>
  )

  // Owner PIN
  return (
    <div style={base}>
      <Brand />
      <div style={{ ...card, maxWidth: 320 }}>
        <div style={{ fontWeight: 800, fontSize: '20px', textAlign: 'center' }}>Owner PIN</div>
        <input type="password" value={pin} onChange={e => { setPin(e.target.value); setPinError(false) }}
          onKeyDown={e => { if (e.key === 'Enter') { if (pin === OWNER_PIN) onOwner(pin); else { setPinError(true); setPin('') } } }}
          placeholder="Enter PIN" autoFocus
          style={{ width: '100%', backgroundColor: '#1a1822', border: `1px solid ${pinError ? '#e8332a' : 'rgba(255,255,255,0.12)'}`, borderRadius: '13px', padding: '15px', color: '#f0ece4', fontSize: '20px', fontFamily: 'inherit', outline: 'none', textAlign: 'center', letterSpacing: '0.25em', boxSizing: 'border-box' }}
        />
        {pinError && <div style={{ textAlign: 'center', fontSize: '12px', color: '#e8332a', fontWeight: 600 }}>❌ Wrong PIN</div>}
        <button style={primaryBtn} onClick={() => { if (pin === OWNER_PIN) onOwner(pin); else { setPinError(true); setPin('') } }}>Login →</button>
        <button style={ghostBtn} onClick={() => setScreen('role')}>← Back</button>
      </div>
    </div>
  )
}

// ── Owner Dashboard ────────────────────────────────────────────────────
function OwnerDashboard({ orders, shopSessions, menuItems, shopOpen, syncError, menuSyncError, shiftStartedAt, onSetShopOpen, onStartNewShift, onClearHistory, onDeleteHistoryEntry, onToggleStock, onAddMenuItem, onUpdateStatus, onConfirmAmount, onLoadPaymentSettings, onSavePaymentSettings, onCompleteDeliveryPayment, onLogout }: {
  orders: Order[]
  shopSessions: ShopSession[]
  menuItems: MenuItem[]
  shopOpen: boolean
  syncError: string
  menuSyncError: string
  shiftStartedAt: Date | null
  onSetShopOpen: (isOpen: boolean) => Promise<boolean>
  onStartNewShift: () => Promise<boolean>
  onClearHistory: () => Promise<boolean>
  onDeleteHistoryEntry: (historyKey: string) => Promise<boolean>
  onToggleStock: (itemId: string, inStock: boolean) => Promise<boolean>
  onAddMenuItem: (item: NewMenuItemInput) => Promise<boolean>
  onUpdateStatus: (id: string, status: OrderStatus) => void
  onConfirmAmount: (id: string, amount: number) => void
  onLoadPaymentSettings: () => Promise<ShopPaymentSettings | null>
  onSavePaymentSettings: (upiId: string, qrCode: string) => Promise<boolean>
  onCompleteDeliveryPayment: (id: string, method: 'cash' | 'upi', amount: number) => Promise<boolean>
  onLogout: () => void
}) {
  const [showHistory, setShowHistory] = useState(false)
  const [historyDeleteTarget, setHistoryDeleteTarget] = useState<null | { key: string; label: string }>(null)
  const [historyDeleteBusy, setHistoryDeleteBusy] = useState(false)
  const [historyDeleteError, setHistoryDeleteError] = useState('')
  const [showShopConfirm, setShowShopConfirm] = useState(false)
  const [shopStatusBusy, setShopStatusBusy] = useState(false)
  const [shopStatusError, setShopStatusError] = useState('')
  const [showMenuList, setShowMenuList] = useState(false)
  const [showAddMenuItem, setShowAddMenuItem] = useState(false)
  const [menuActionBusy, setMenuActionBusy] = useState('')
  const [menuActionError, setMenuActionError] = useState('')
  const [newItemName, setNewItemName] = useState('')
  const [newItemEmoji, setNewItemEmoji] = useState('🍽️')
  const [newItemCategory, setNewItemCategory] = useState('Snacks')
  const [newItemSize, setNewItemSize] = useState('Regular')
  const [newItemPrice, setNewItemPrice] = useState('')
  const [showScratchConfirm, setShowScratchConfirm] = useState(false)
  const [showHeaderMenu, setShowHeaderMenu] = useState(false)
  const [scratchBusy, setScratchBusy] = useState(false)
  const [scratchError, setScratchError] = useState('')
  const shiftOrders = shiftStartedAt
    ? orders.filter(order => order.time.getTime() >= shiftStartedAt.getTime())
    : orders

  // Dashboard cards show the current shift, even when it crosses midnight.
  const onlineTotal = shiftOrders
    .filter(o => o.payment === 'online' && o.amountReceived !== null)
    .reduce((s, o) => s + (o.amountReceived ?? 0), 0)
  const codTotal = shiftOrders
    .filter(o => o.payment === 'cod' && o.amountReceived !== null)
    .reduce((s, o) => s + (o.amountReceived ?? 0), 0)
  const grandTotal = onlineTotal + codTotal
  const newCount = shiftOrders.filter(o => o.status === 'new').length

  const shiftHistory = React.useMemo(() => {
    type ShiftSummary = {
      key: string
      openedAt: Date
      closedAt: Date | null
      legacy: boolean
      orders: number
      onlineReceived: number
      onlineConfirmed: number
      codReceived: number
      codConfirmed: number
      grandTotal: number
      pending: number
    }

    const summaries = new Map<string, ShiftSummary>()
    for (const session of shopSessions) {
      summaries.set(session.id, {
        key: session.id,
        openedAt: session.openedAt,
        closedAt: session.closedAt,
        legacy: false,
        orders: 0,
        onlineReceived: 0,
        onlineConfirmed: 0,
        codReceived: 0,
        codConfirmed: 0,
        grandTotal: 0,
        pending: 0,
      })
    }

    for (const order of orders) {
      const sessionKey = order.shopSessionId && summaries.has(order.shopSessionId)
        ? order.shopSessionId
        : `previous-${indiaDayKey(order.time)}`
      const summary = summaries.get(sessionKey) ?? {
        key: sessionKey,
        openedAt: order.time,
        closedAt: order.time,
        legacy: true,
        orders: 0,
        onlineReceived: 0,
        onlineConfirmed: 0,
        codReceived: 0,
        codConfirmed: 0,
        grandTotal: 0,
        pending: 0,
      }
      if (order.time < summary.openedAt) summary.openedAt = order.time
      if (summary.legacy && (!summary.closedAt || order.time > summary.closedAt)) summary.closedAt = order.time
      summary.orders += 1
      if (order.amountReceived === null) {
        summary.pending += 1
      } else if (order.payment === 'online') {
        summary.onlineReceived += order.amountReceived
        summary.onlineConfirmed += 1
        summary.grandTotal += order.amountReceived
      } else {
        summary.codReceived += order.amountReceived
        summary.codConfirmed += 1
        summary.grandTotal += order.amountReceived
      }
      summaries.set(sessionKey, summary)
    }

    return [...summaries.values()].sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime())
  }, [orders, shopSessions])

  const historyOnlineTotal = shiftHistory.reduce((sum, shift) => sum + shift.onlineReceived, 0)
  const historyCodTotal = shiftHistory.reduce((sum, shift) => sum + shift.codReceived, 0)
  const historyGrandTotal = historyOnlineTotal + historyCodTotal

  async function exportCurrentOrderHistoryToExcel(ordersToExport: Order[]) {
    const XLSX = await loadXlsxLibrary()
    const rows = ordersToExport.map(order => ({
      'Order ID': order.id,
      'Student Name': order.studentName ?? '',
      'Phone Number': order.studentPhone ?? '',
      'Ordered Items': order.items.map(item => `${item.name}${item.size ? ` (${item.size})` : ''} x ${item.qty}`).join('; '),
      'Quantity': order.items.map(item => String(item.qty)).join('; '),
      'Total Amount': order.total ?? '',
      'Payment Method': order.payment === 'online' ? 'Online' : order.payment === 'cod' ? 'Cash on Delivery' : '',
      'Payment Status': order.amountReceived !== null ? 'Paid' : 'Pending',
      'Order Status': order.status ?? '',
      'Delivery Partner': '',
      'Order Date': fullDateStr(order.time),
      'Order Time': timeStr(order.time),
    }))

    const worksheet = XLSX.utils.json_to_sheet(rows)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Owner Current History')

    const now = new Date()
    const stamp = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now)
    const getPart = (type: string) => stamp.find(part => part.type === type)?.value ?? '00'
    const datePart = `${getPart('year')}-${getPart('month')}-${getPart('day')}`
    const timePart = `${getPart('hour')}-${getPart('minute')}`
    const fileName = `Food_Stall_Order_History_${datePart}_${timePart}.xlsx`

    const workbookBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
    const blob = new Blob([workbookBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    setTimeout(() => {
      link.remove()
      URL.revokeObjectURL(url)
    }, 1000)
  }

  async function downloadOrderHistoryExcel() {
    try {
      if (!ownerPin) return

      let exportData: unknown = null
      let exportError: { message: string } | null = null

      const rpcResult = await supabase.rpc('owner_export_coke_orders', { p_pin: ownerPin })
      if (!rpcResult.error) {
        exportData = rpcResult.data
      } else {
        exportError = rpcResult.error
      }

      if (exportError || !Array.isArray(exportData)) {
        const fallback = await supabase
          .from('coke_orders')
          .select('*')
          .order('created_at', { ascending: true })
        exportData = fallback.data
        exportError = fallback.error
      }

      if (exportError || !Array.isArray(exportData)) {
        throw new Error(exportError?.message ?? 'Could not load permanent order records.')
      }

      const permanentOrders = ordersFromRows(exportData)
      const XLSX = await loadXlsxLibrary()
      const rows = permanentOrders.map(order => ({
        'Order ID': order.id,
        'Student Name': order.studentName ?? '',
        'Phone Number': order.studentPhone ?? '',
        'Ordered Items': order.items.map(item => `${item.name}${item.size ? ` (${item.size})` : ''} x ${item.qty}`).join('; '),
        'Quantity': order.items.map(item => String(item.qty)).join('; '),
        'Total Amount': order.total ?? '',
        'Payment Method': order.payment === 'online' ? 'Online' : order.payment === 'cod' ? 'Cash on Delivery' : '',
        'Payment Status': order.amountReceived !== null ? 'Paid' : 'Pending',
        'Order Status': order.status ?? '',
        'Delivery Partner': '',
        'Order Date': fullDateStr(order.time),
        'Order Time': timeStr(order.time),
      }))

      const worksheet = XLSX.utils.json_to_sheet(rows)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Order History')
      const fileName = `Food_Stall_Order_History_${new Date().toISOString().slice(0, 10)}.xlsx`
      XLSX.writeFile(workbook, fileName)
      setOrderSyncError('')
    } catch (error) {
      console.error('Excel export failed', error)
      setOrderSyncError(error instanceof Error ? error.message : 'Could not download the Excel file. Please try again.')
    }
  }

  const [amountErrors, setAmountErrors] = useState<Record<string, string>>({})
  const [codDeliveryInput, setCodDeliveryInput] = useState<Record<string, string>>({})

  // ── Online Payment Update (UPI ID + QR code) ──
  const [showPaymentUpdate, setShowPaymentUpdate] = useState(false)
  const [paymentSettings, setPaymentSettings] = useState<ShopPaymentSettings>({ upiId: UPI_ID, qrCode: '' })

  // ── Delivery-time payment flow for COD orders ──
  const [deliveryStep, setDeliveryStep] = useState<Record<string, 'menu' | 'cash' | 'confirm'>>({})
  const [deliveryPaid, setDeliveryPaid] = useState<Record<string, { method: 'cash' | 'upi'; amount: number }>>({})
  const [deliveryBusy, setDeliveryBusy] = useState('')
  const [payOnlineOrderId, setPayOnlineOrderId] = useState<string | null>(null)
  const [payOnlineSettings, setPayOnlineSettings] = useState<ShopPaymentSettings | null>(null)
  const [payOnlineBusy, setPayOnlineBusy] = useState(false)
  const [payOnlineError, setPayOnlineError] = useState('')

  const statusColors: Record<OrderStatus, string> = {
    new: '#e8332a', preparing: '#f59e0b', done: '#22c55e', delivered: '#a78bfa', cancelled: '#6b6880',
  }
  const statusLabels: Record<OrderStatus, string> = {
    new: '🔴 New', preparing: '🟡 Preparing', done: '🟢 Ready', delivered: '🚚 Delivered', cancelled: '❌ Cancelled',
  }

  async function confirmHistoryDelete() {
    if (!historyDeleteTarget || historyDeleteBusy) return
    setHistoryDeleteBusy(true)
    setHistoryDeleteError('')
    const success = historyDeleteTarget.key === 'all'
      ? await onClearHistory()
      : await onDeleteHistoryEntry(historyDeleteTarget.key)
    setHistoryDeleteBusy(false)
    if (!success) {
      setHistoryDeleteError(orderSyncError || 'Could not clear this history. Run the updated Supabase SQL setup and try again.')
      return
    }
    setHistoryDeleteTarget(null)
  }

  async function confirmShopStatusChange() {
    if (shopStatusBusy) return
    setShopStatusBusy(true)
    setShopStatusError('')
    const success = await onSetShopOpen(!shopOpen)
    setShopStatusBusy(false)
    if (!success) {
      setShopStatusError('Could not update the shop status. Run the updated Supabase SQL setup and try again.')
      return
    }
    setShowShopConfirm(false)
  }

  async function toggleMenuStock(item: MenuItem) {
    if (menuActionBusy) return
    setMenuActionBusy(item.id)
    setMenuActionError('')
    const success = await onToggleStock(item.id, item.inStock === false)
    setMenuActionBusy('')
    if (!success) setMenuActionError('Could not update stock. Run the updated Supabase SQL setup and try again.')
  }

  async function addNewMenuItem() {
    const price = Number(newItemPrice)
    if (!newItemName.trim()) {
      setMenuActionError('Enter the food item name.')
      return
    }
    if (!Number.isFinite(price) || price <= 0 || price > 10000) {
      setMenuActionError('Enter a valid price greater than zero.')
      return
    }
    if (menuActionBusy) return
    setMenuActionBusy('add')
    setMenuActionError('')
    const success = await onAddMenuItem({
      name: newItemName.trim(),
      emoji: newItemEmoji.trim() || '🍽️',
      category: newItemCategory,
      sizeLabel: newItemSize.trim() || 'Regular',
      price,
    })
    setMenuActionBusy('')
    if (!success) {
      setMenuActionError('Could not add the item. Run the updated Supabase SQL setup and try again.')
      return
    }
    setNewItemName('')
    setNewItemEmoji('🍽️')
    setNewItemSize('Regular')
    setNewItemPrice('')
    setShowAddMenuItem(false)
  }

  async function confirmScratch() {
    if (scratchBusy) return
    setScratchBusy(true)
    setScratchError('')
    const success = await onStartNewShift()
    setScratchBusy(false)
    if (!success) {
      setScratchError('Could not start a new shift. Run the updated Supabase SQL setup and try again.')
      return
    }
    setShowScratchConfirm(false)
  }

  async function openPaymentUpdate() {
    const settings = await onLoadPaymentSettings()
    setPaymentSettings(settings ?? { upiId: UPI_ID, qrCode: '' })
    setShowPaymentUpdate(true)
  }

  async function handleSavePaymentSettings(upiId: string, qrCode: string): Promise<boolean> {
    const ok = await onSavePaymentSettings(upiId, qrCode)
    if (ok) {
      const nextSettings = { upiId: upiId || paymentSettings.upiId, qrCode: qrCode || paymentSettings.qrCode }
      setPaymentSettings(nextSettings)
    }
    return ok
  }

  async function openPayOnline(order: Order) {
    setPayOnlineError('')
    setPayOnlineBusy(false)
    const settings = await onLoadPaymentSettings()
    setPayOnlineSettings(settings ?? { upiId: UPI_ID, qrCode: '' })
    setPayOnlineOrderId(order.id)
  }

  function cancelDelivery(orderId: string) {
    setDeliveryStep(s => { const next = { ...s }; delete next[orderId]; return next })
    setDeliveryPaid(p => { const next = { ...p }; delete next[orderId]; return next })
    setCodDeliveryInput(s => { const next = { ...s }; delete next[orderId]; return next })
    setAmountErrors(e => { const next = { ...e }; delete next[orderId]; return next })
  }

  async function confirmCashPayment(order: Order) {
    const raw = codDeliveryInput[order.id] ?? ''
    const num = parseFloat(raw)
    if (!raw || isNaN(num) || num <= 0) {
      setAmountErrors(e => ({ ...e, [order.id]: 'Enter cash amount received' }))
      return
    }
    // The collected cash must match the bill exactly.
    if (num !== order.total) {
      const diff = Math.abs(order.total - num)
      setAmountErrors(e => ({
        ...e,
        [order.id]: num < order.total
          ? `Bill is ₹${fmt(order.total)} — entered amount is ₹${fmt(diff)} SHORT. Collect the full amount.`
          : `Bill is ₹${fmt(order.total)} — entered amount is ₹${fmt(diff)} EXTRA. Enter the exact bill amount.`,
      }))
      return
    }
    setAmountErrors(e => ({ ...e, [order.id]: '' }))
    setDeliveryBusy(order.id)
    const ok = await onCompleteDeliveryPayment(order.id, 'cash', num)
    setDeliveryBusy('')
    if (!ok) {
      setAmountErrors(e => ({ ...e, [order.id]: 'Could not record the payment. Run ONLINE_PAYMENT_UPDATE.sql in Supabase and try again.' }))
      return
    }
    setDeliveryPaid(p => ({ ...p, [order.id]: { method: 'cash', amount: num } }))
    setDeliveryStep(s => ({ ...s, [order.id]: 'confirm' }))
  }

  async function confirmUpiPayment(order: Order) {
    if (payOnlineBusy) return
    setPayOnlineBusy(true)
    setPayOnlineError('')
    const ok = await onCompleteDeliveryPayment(order.id, 'upi', order.total)
    setPayOnlineBusy(false)
    if (!ok) {
      setPayOnlineError('Could not record the payment. Run ONLINE_PAYMENT_UPDATE.sql in Supabase and try again.')
      return
    }
    setPayOnlineOrderId(null)
    setPayOnlineSettings(null)
    setDeliveryPaid(p => ({ ...p, [order.id]: { method: 'upi', amount: order.total } }))
    setDeliveryStep(s => ({ ...s, [order.id]: 'confirm' }))
  }

  function finalizeDelivery(order: Order) {
    onUpdateStatus(order.id, 'delivered')
    cancelDelivery(order.id)
  }

  function renderCodDelivery(order: Order) {
    const step = deliveryStep[order.id]
    const paid = deliveryPaid[order.id]
    const busy = deliveryBusy === order.id

    if (paid && step === 'confirm') {
      return (
        <div style={{ backgroundColor: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.35)', borderRadius: '12px', padding: '12px 14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#22c55e', marginBottom: 10 }}>
            ✓ ₹{fmt(paid.amount)} received via {paid.method === 'cash' ? '💵 Cash' : '📱 UPI/Online'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={() => finalizeDelivery(order)}
              style={{ backgroundColor: '#a78bfa', color: 'white', fontWeight: 800, fontSize: '13px', padding: '10px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
              🚚 Complete Mark as Delivered
            </button>
            <button onClick={() => cancelDelivery(order.id)} style={{ background: 'none', border: 'none', color: '#6b6880', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', padding: '6px' }}>Cancel</button>
          </div>
        </div>
      )
    }

    if (step === 'cash') {
      return (
        <div style={{ backgroundColor: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '12px', padding: '12px 14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#f59e0b', marginBottom: 10 }}>💵 Cash Received — enter the exact amount</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#1a1822', border: `1px solid ${amountErrors[order.id] ? '#e8332a' : 'rgba(255,255,255,0.1)'}`, borderRadius: '10px', overflow: 'hidden' }}>
                <span style={{ padding: '0 10px', color: '#6b6880', fontSize: '15px', fontWeight: 700 }}>₹</span>
                <input type="number" placeholder={String(order.total)}
                  value={codDeliveryInput[order.id] ?? ''}
                  onChange={e => { setCodDeliveryInput(s => ({ ...s, [order.id]: e.target.value })); setAmountErrors(e2 => ({ ...e2, [order.id]: '' })) }}
                  style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: '#f0ece4', fontSize: '15px', fontWeight: 700, padding: '10px 10px 10px 0', fontFamily: 'inherit' }}
                />
              </div>
              {amountErrors[order.id] && <div style={{ fontSize: '11px', color: '#e8332a', marginTop: 4, fontWeight: 600 }}>⚠ {amountErrors[order.id]}</div>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button onClick={() => confirmCashPayment(order)} disabled={busy}
                style={{ backgroundColor: '#22c55e', color: 'white', fontWeight: 800, fontSize: '13px', padding: '10px 14px', borderRadius: '10px', border: 'none', cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.65 : 1, fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
                {busy ? 'Saving…' : '✓ Confirm Cash Received'}
              </button>
              <button onClick={() => setDeliveryStep(s => ({ ...s, [order.id]: 'menu' }))} style={{ background: 'none', border: 'none', color: '#6b6880', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', padding: '4px' }}>← Back</button>
            </div>
          </div>
        </div>
      )
    }

    if (step === 'menu') {
      return (
        <div style={{ backgroundColor: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '12px', padding: '12px 14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#a78bfa', marginBottom: 10 }}>💳 Collect payment from the student first</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button onClick={() => setDeliveryStep(s => ({ ...s, [order.id]: 'cash' }))}
              style={{ backgroundColor: '#f59e0b', color: '#17120a', fontWeight: 800, fontSize: '14px', padding: '12px 16px', borderRadius: '11px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
              💵 Cash Received
            </button>
            <button onClick={() => openPayOnline(order)}
              style={{ backgroundColor: '#60a5fa', color: '#08111f', fontWeight: 800, fontSize: '14px', padding: '12px 16px', borderRadius: '11px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
              📱 Pay Online (UPI / QR)
            </button>
            <button onClick={() => cancelDelivery(order.id)} style={{ background: 'none', border: 'none', color: '#6b6880', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', padding: '4px' }}>Cancel</button>
          </div>
        </div>
      )
    }

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={() => setDeliveryStep(s => ({ ...s, [order.id]: 'menu' }))}
          style={{ backgroundColor: '#a78bfa', color: 'white', fontWeight: 700, fontSize: '13px', padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
          🚚 Mark as Delivered
        </button>
        {HOSTEL_COORDS[order.hostel] ? (
          <a href={mapsUrl(HOSTEL_COORDS[order.hostel]!)} target="_blank" rel="noopener noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: 6, backgroundColor: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.35)', borderRadius: '10px', padding: '8px 14px', textDecoration: 'none', color: '#22c55e', fontWeight: 700, fontSize: '13px' }}>
            📍 Navigate to {order.hostel}
          </a>
        ) : (
          <span style={{ fontSize: '12px', color: '#6b6880' }}>📍 No location for {order.hostel}</span>
        )}
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a0a0f', fontFamily: "'Outfit', system-ui, sans-serif", color: '#f0ece4' }}>
      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 40, backgroundColor: 'rgba(10,10,15,0.95)', backdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: '22px' }}>🏪</span>
          <div>
            <div style={{ fontWeight: 800, fontSize: '17px', background: 'linear-gradient(135deg, #e8332a, #ff6b35)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Coke Station</div>
            <div style={{ fontSize: '11px', color: '#6b6880', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Owner Dashboard</div>
            <div style={{ fontSize: '11px', color: '#9996a8', marginTop: 2 }}>📅 {fullDateStr(new Date())}</div>
            <div style={{ fontSize: '10px', color: '#60a5fa', marginTop: 2 }}>
              {shiftStartedAt ? `Shift started ${shortDateStr(shiftStartedAt)} · ${timeStr(shiftStartedAt)}` : 'Shift includes all orders'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 7, position: 'relative' }}>
          {newCount > 0 && (
            <div style={{ backgroundColor: '#e8332a', color: 'white', fontWeight: 700, fontSize: '13px', padding: '4px 12px', borderRadius: '100px' }}>
              {newCount} new order{newCount > 1 ? 's' : ''}
            </div>
          )}
          <span style={{ fontSize: '12px', fontWeight: 900, color: shopOpen ? '#22c55e' : '#ff7060' }}>{shopOpen ? '🟢' : '🔴'}</span>
          <button onClick={() => setShowHeaderMenu(v => !v)} aria-label="Options menu" style={{ background: showHeaderMenu ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', color: '#f0ece4', fontSize: '20px', fontWeight: 900, width: 42, height: 42, borderRadius: '12px', cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1 }}>
            ⋮
          </button>
          {showHeaderMenu && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 45 }} onClick={() => setShowHeaderMenu(false)} />
              <div style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 46, backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '14px', padding: '8px', minWidth: 190, boxShadow: '0 18px 42px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button onClick={() => { setShowHeaderMenu(false); setShopStatusError(''); setShowShopConfirm(true) }} style={{ background: shopOpen ? 'rgba(34,197,94,0.13)' : 'rgba(232,51,42,0.13)', border: `1px solid ${shopOpen ? 'rgba(34,197,94,0.4)' : 'rgba(232,51,42,0.42)'}`, color: shopOpen ? '#22c55e' : '#ff7060', fontSize: '13px', fontWeight: 900, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  {shopOpen ? '🟢 Shop Open' : '🔴 Shop Closed'}
                </button>
                <button onClick={() => { setShowHeaderMenu(false); setMenuActionError(''); setShowMenuList(true) }} style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: '#22c55e', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  🍽️ Menu List
                </button>
                <button onClick={() => { setShowHeaderMenu(false); openPaymentUpdate() }} style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: '#60a5fa', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  💳 Online Payment Update
                </button>
                <button onClick={() => { setShowHeaderMenu(false); setScratchError(''); setShowScratchConfirm(true) }} style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.32)', color: '#f59e0b', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  🧹 Scratch
                </button>
                <button onClick={() => { setShowHeaderMenu(false); setShowHistory(true) }} style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: '#60a5fa', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  📊 History
                </button>
                <button onClick={() => { setShowHeaderMenu(false); onLogout() }} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', fontSize: '13px', fontWeight: 600, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  🚪 Logout
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div style={{ maxWidth: 800, margin: '0 auto', padding: '20px 16px 60px' }}>

        {syncError && (
          <div style={{ backgroundColor: 'rgba(232,51,42,0.1)', border: '1px solid rgba(232,51,42,0.35)', borderRadius: '14px', padding: '12px 14px', color: '#ff7060', fontSize: '12px', fontWeight: 700, lineHeight: 1.55, marginBottom: 16 }}>
            ⚠ {syncError}
          </div>
        )}

        {/* Stats — only confirmed money */}
        <div className="cs-stats-grid" style={{ marginBottom: 28 }}>
          {[
            { label: 'Shift Orders', value: String(shiftOrders.length), icon: '📋', color: '#9996a8', sub: shiftStartedAt ? `since ${timeStr(shiftStartedAt)}` : 'all orders' },
            { label: 'Online Received', value: `₹${fmt(onlineTotal)}`, icon: '💳', color: '#60a5fa', sub: `${shiftOrders.filter(o => o.payment === 'online' && o.amountReceived !== null).length} confirmed this shift` },
            { label: 'COD Received', value: `₹${fmt(codTotal)}`, icon: '💵', color: '#f59e0b', sub: `${shiftOrders.filter(o => o.payment === 'cod' && o.amountReceived !== null).length} confirmed this shift` },
            { label: 'Grand Total', value: `₹${fmt(grandTotal)}`, icon: '💰', color: '#22c55e', big: true, sub: 'current shift · confirmed only' },
          ].map(stat => (
            <div key={stat.label} style={{ backgroundColor: stat.big ? 'rgba(34,197,94,0.08)' : '#13121a', border: `1px solid ${stat.big ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.07)'}`, borderRadius: '16px', padding: '18px 16px' }}>
              <div style={{ fontSize: '22px', marginBottom: 8 }}>{stat.icon}</div>
              <div style={{ fontSize: '11px', color: '#6b6880', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>{stat.label}</div>
              <div style={{ fontWeight: 800, fontSize: stat.big ? '22px' : '20px', color: stat.color }}>{stat.value}</div>
              {stat.sub && <div style={{ fontSize: '11px', color: '#6b6880', marginTop: 3 }}>{stat.sub}</div>}
            </div>
          ))}
        </div>

        {/* Orders list */}
        <div style={{ fontWeight: 800, fontSize: '18px', marginBottom: 14, letterSpacing: '-0.02em' }}>
          Current Shift Orders {shiftOrders.length > 0 && <span style={{ color: '#6b6880', fontWeight: 500, fontSize: '14px' }}>({shiftOrders.length} total)</span>}
        </div>

        {shiftOrders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#6b6880' }}>
            <div style={{ fontSize: '40px', marginBottom: 12 }}>📭</div>
            <div style={{ fontSize: '16px', fontWeight: 600, color: '#9996a8' }}>No orders yet</div>
            <div style={{ fontSize: '13px', marginTop: 4 }}>Orders from students will appear here</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[...shiftOrders].reverse().map(order => (
              <div key={order.id} style={{ backgroundColor: '#13121a', border: `1px solid ${order.status === 'new' ? 'rgba(232,51,42,0.4)' : 'rgba(255,255,255,0.07)'}`, borderRadius: '16px', padding: '16px', transition: 'border-color 0.3s' }}>

                {/* Order header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, fontSize: '15px' }}>🏠 {order.hostel}</span>
                      <span style={{ fontSize: '11px', backgroundColor: order.payment === 'online' ? 'rgba(96,165,250,0.15)' : 'rgba(245,158,11,0.15)', color: order.payment === 'online' ? '#60a5fa' : '#f59e0b', padding: '2px 8px', borderRadius: '100px', fontWeight: 600 }}>
                        {order.payment === 'online' ? '💳 Online' : '💵 COD'}
                      </span>
                      <span style={{ fontSize: '11px', color: statusColors[order.status], fontWeight: 700 }}>{statusLabels[order.status]}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#6b6880' }}>👤 {order.studentName} · {shortDateStr(order.time)} · {timeStr(order.time)}</div>
                    {order.studentPhone && (
                      <div style={{ fontSize: '12px', color: '#9996a8', marginTop: 3 }}>📞 +91 {order.studentPhone.replace(/^\+?91/, '')}</div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                    <div style={{ fontWeight: 800, fontSize: '17px', color: '#f0ece4' }}>₹{fmt(order.total)}</div>
                    {order.amountReceived !== null && (
                      <div style={{ fontSize: '11px', color: '#22c55e', fontWeight: 600 }}>
                        ✓ ₹{fmt(order.amountReceived)} received{order.deliveryPaymentMethod ? (order.deliveryPaymentMethod === 'upi' ? ' · 📱 UPI' : ' · 💵 Cash') : ''}
                      </div>
                    )}
                    {order.status === 'delivered' ? (
                      <span style={{ backgroundColor: '#1e1c28', color: '#6b6880', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '9px', padding: '7px 9px', fontSize: '10px', fontWeight: 800 }}>✓ DELIVERED</span>
                    ) : order.studentPhone ? (
                      <a href={`tel:+91${order.studentPhone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')}`}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#22c55e', color: '#07130c', border: '2px solid #4ade80', borderRadius: '10px', padding: '9px 12px', textDecoration: 'none', fontWeight: 900, fontSize: '12px', boxShadow: '0 4px 14px rgba(34,197,94,0.28)' }}>
                        📞 CALL NOW
                      </a>
                    ) : (
                      <span style={{ backgroundColor: '#26181b', color: '#ff7060', borderRadius: '9px', padding: '7px 9px', fontSize: '10px', fontWeight: 800 }}>NO PHONE</span>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {order.items.map(item => (
                    <span key={item.id} style={{ backgroundColor: '#1e1c28', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '4px 10px', fontSize: '13px' }}>
                      <ItemEmoji value={item.emoji} size={15} /> {item.name} × {item.qty}
                    </span>
                  ))}
                </div>

                {/* Contact action is available only until delivery is completed. */}
                {order.status !== 'delivered' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    {order.studentPhone ? (
                      <a href={`tel:+91${order.studentPhone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')}`}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#22c55e', color: '#07130c', borderRadius: '10px', padding: '9px 14px', textDecoration: 'none', fontWeight: 900, fontSize: '13px' }}>
                        📞 Call Student
                      </a>
                    ) : (
                      <span style={{ display: 'inline-flex', backgroundColor: '#1e1c28', color: '#6b6880', borderRadius: '10px', padding: '9px 12px', fontSize: '12px', fontWeight: 700 }}>📞 Phone unavailable</span>
                    )}
                    <span style={{ color: '#9996a8', fontSize: '12px', fontWeight: 700 }}>+91 {order.studentPhone.replace(/^\+?91/, '') || '—'}</span>
                  </div>
                )}

                {order.note && (
                  <div style={{ fontSize: '12px', color: '#9996a8', backgroundColor: '#1a1822', borderRadius: '8px', padding: '8px 10px', marginBottom: 10 }}>
                    📝 {order.note}
                  </div>
                )}

                {order.status === 'done' && (
                  <div style={{ backgroundColor: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '12px', padding: '12px 13px', marginBottom: 10 }}>
                    <div style={{ color: '#a78bfa', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>🚚 Delivery Details</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 7, color: '#f0ece4', fontSize: '12px', marginBottom: 10 }}>
                      <div>🏠 <strong>{order.hostel}</strong></div>
                      <div>👤 <strong>{order.studentName}</strong></div>
                      <div>📞 <strong>+91 {order.studentPhone.replace(/^\+?91/, '') || '—'}</strong></div>
                      <div>{order.payment === 'online' ? '💳 Online Payment' : '💵 Cash on Delivery'}</div>
                    </div>
                  </div>
                )}

                {/* ── ONLINE: owner manually verifies the UPI reference ── */}
                {order.payment === 'online' && order.status === 'new' && order.amountReceived === null && (
                  <div style={{ backgroundColor: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.3)', borderRadius: '12px', padding: '12px 14px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#60a5fa', marginBottom: 6 }}>🔎 Payment pending — verify before preparing</div>
                    <div style={{ fontSize: '12px', color: '#9996a8', marginBottom: 10, lineHeight: 1.5 }}>
                      Order reference: <strong style={{ color: '#f0ece4', letterSpacing: '0.05em' }}>{order.paymentReference || 'Not provided'}</strong><br />
                      Check your bank or merchant UPI app for ₹{fmt(order.total)} received at approximately {timeStr(order.time)}.
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button onClick={() => onConfirmAmount(order.id, order.total)}
                        style={{ backgroundColor: '#22c55e', color: 'white', fontWeight: 800, fontSize: '13px', padding: '10px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                        ✓ Payment Received — Accept Order
                      </button>
                      <button onClick={() => { if (window.confirm(`Cancel this order?\n\nNo ₹${fmt(order.total)} payment was received from ${order.studentName}. The student will be notified that the order was cancelled.`)) onUpdateStatus(order.id, 'cancelled') }}
                        style={{ backgroundColor: 'rgba(232,51,42,0.13)', color: '#ff7060', fontWeight: 800, fontSize: '13px', padding: '10px 16px', borderRadius: '10px', border: '1px solid rgba(232,51,42,0.42)', cursor: 'pointer', fontFamily: 'inherit' }}>
                        ✕ Payment Not Received — Cancel Order
                      </button>
                    </div>
                  </div>
                )}
                {order.payment === 'online' && order.status === 'new' && order.amountReceived !== null && (
                  <button onClick={() => onUpdateStatus(order.id, 'preparing')}
                    style={{ backgroundColor: '#e8332a', color: 'white', fontWeight: 700, fontSize: '13px', padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                    → Mark as Preparing
                  </button>
                )}
                {order.payment === 'online' && order.status === 'preparing' && (
                  <button onClick={() => onUpdateStatus(order.id, 'done')}
                    style={{ backgroundColor: '#f59e0b', color: 'white', fontWeight: 700, fontSize: '13px', padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', marginRight: 8 }}>
                    → Mark as Ready
                  </button>
                )}
                {order.payment === 'online' && order.status === 'done' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={() => onUpdateStatus(order.id, 'delivered')}
                      style={{ backgroundColor: '#a78bfa', color: 'white', fontWeight: 700, fontSize: '13px', padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                      🚚 Mark as Delivered
                    </button>
                    {HOSTEL_COORDS[order.hostel] ? (
                      <a href={mapsUrl(HOSTEL_COORDS[order.hostel]!)} target="_blank" rel="noopener noreferrer"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, backgroundColor: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.35)', borderRadius: '10px', padding: '8px 14px', textDecoration: 'none', color: '#22c55e', fontWeight: 700, fontSize: '13px' }}>
                        📍 Navigate to {order.hostel}
                      </a>
                    ) : (
                      <span style={{ fontSize: '12px', color: '#6b6880' }}>📍 No location for {order.hostel}</span>
                    )}
                  </div>
                )}

                {/* ── COD: normal preparing / ready flow ── */}
                {order.payment === 'cod' && order.status === 'new' && (
                  <button onClick={() => onUpdateStatus(order.id, 'preparing')}
                    style={{ backgroundColor: '#e8332a', color: 'white', fontWeight: 700, fontSize: '13px', padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                    → Mark as Preparing
                  </button>
                )}
                {order.payment === 'cod' && order.status === 'preparing' && (
                  <button onClick={() => onUpdateStatus(order.id, 'done')}
                    style={{ backgroundColor: '#f59e0b', color: 'white', fontWeight: 700, fontSize: '13px', padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                    → Mark as Ready
                  </button>
                )}

                {/* ── COD: delivery — payment first, then delivered ── */}
                {order.payment === 'cod' && order.status === 'done' && renderCodDelivery(order)}
              </div>
            ))}
          </div>
        )}

      </div>
      {historyDeleteTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(8px)' }} onClick={() => { if (!historyDeleteBusy) setHistoryDeleteTarget(null) }} />
          <div style={{ position: 'relative', width: '100%', maxWidth: 430, backgroundColor: '#15131c', border: '1px solid rgba(232,51,42,0.4)', borderRadius: '20px', padding: '22px 20px', boxShadow: '0 24px 80px rgba(0,0,0,0.75)', textAlign: 'center' }}>
            <div style={{ fontSize: '46px', marginBottom: 10 }}>🗑️</div>
            <div style={{ color: '#f0ece4', fontWeight: 900, fontSize: '21px' }}>{historyDeleteTarget.key === 'all' ? 'Clear owner history?' : 'Clear this owner history?'}</div>
            <div style={{ color: '#9996a8', fontSize: '13px', lineHeight: 1.65, marginTop: 9 }}>
              {historyDeleteTarget.key === 'all'
                ? 'This immediately clears all history from the owner dashboard. Student order history is preserved. If the shop is open, a new empty session starts automatically.'
                : `This clears ${historyDeleteTarget.label} from the owner dashboard only. Student order history is preserved.`}
            </div>
            {historyDeleteError && <div style={{ marginTop: 13, color: '#e8332a', fontSize: '12px', fontWeight: 700 }}>⚠ {historyDeleteError}</div>}
            <button onClick={confirmHistoryDelete} disabled={historyDeleteBusy} style={{ width: '100%', marginTop: 17, backgroundColor: '#e8332a', color: 'white', border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 900, fontSize: '15px', cursor: historyDeleteBusy ? 'wait' : 'pointer', opacity: historyDeleteBusy ? 0.68 : 1, fontFamily: 'inherit' }}>
              {historyDeleteBusy ? 'Clearing…' : 'Yes, Clear Owner History'}
            </button>
            <button onClick={() => setHistoryDeleteTarget(null)} disabled={historyDeleteBusy} style={{ width: '100%', background: 'none', border: 'none', color: '#9996a8', fontSize: '13px', cursor: 'pointer', padding: '11px', fontFamily: 'inherit' }}>Cancel</button>
          </div>
        </div>
      )}

      {showShopConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }} onClick={() => { if (!shopStatusBusy) setShowShopConfirm(false) }} />
          <div style={{ position: 'relative', width: '100%', maxWidth: 430, backgroundColor: '#15131c', border: `1px solid ${shopOpen ? 'rgba(232,51,42,0.38)' : 'rgba(34,197,94,0.38)'}`, borderRadius: '20px', padding: '22px 20px', boxShadow: '0 24px 80px rgba(0,0,0,0.72)', textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: 10 }}>{shopOpen ? '🔴' : '🟢'}</div>
            <div style={{ color: '#f0ece4', fontWeight: 900, fontSize: '21px' }}>{shopOpen ? 'Close Coke Station?' : 'Open Coke Station?'}</div>
            <div style={{ color: '#9996a8', fontSize: '13px', lineHeight: 1.65, marginTop: 9 }}>
              {shopOpen
                ? 'Students will immediately see the Shop Closed screen and will not be able to browse the menu or place an order.'
                : 'Students will immediately get access to the menu and can start placing orders.'}
            </div>
            {shopStatusError && <div style={{ marginTop: 13, color: '#e8332a', fontSize: '12px', fontWeight: 700 }}>⚠ {shopStatusError}</div>}
            <button onClick={confirmShopStatusChange} disabled={shopStatusBusy} style={{ width: '100%', marginTop: 17, backgroundColor: shopOpen ? '#e8332a' : '#22c55e', color: shopOpen ? 'white' : '#07130c', border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 900, fontSize: '15px', cursor: shopStatusBusy ? 'wait' : 'pointer', opacity: shopStatusBusy ? 0.68 : 1, fontFamily: 'inherit' }}>
              {shopStatusBusy ? 'Updating…' : shopOpen ? 'Yes, Close Shop' : 'Yes, Open Shop'}
            </button>
            <button onClick={() => setShowShopConfirm(false)} disabled={shopStatusBusy} style={{ width: '100%', background: 'none', border: 'none', color: '#9996a8', fontSize: '13px', cursor: 'pointer', padding: '11px', fontFamily: 'inherit' }}>Cancel</button>
          </div>
        </div>
      )}

      {showMenuList && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 105, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.84)', backdropFilter: 'blur(8px)' }} onClick={() => setShowMenuList(false)} />
          <div style={{ position: 'relative', width: '100%', maxWidth: 760, maxHeight: '92vh', overflowY: 'auto', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.7)' }}>
            <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '15px 17px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: '20px', color: '#f0ece4' }}>🍽️ Menu List</div>
                <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>{menuItems.filter(item => item.inStock !== false).length} available · {menuItems.filter(item => item.inStock === false).length} out of stock</div>
              </div>
              <button onClick={() => setShowMenuList(false)} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px' }}>✕</button>
            </div>

            <div style={{ padding: '16px 16px 24px' }}>
              {(menuSyncError || menuActionError) && (
                <div style={{ backgroundColor: 'rgba(232,51,42,0.1)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '11px', padding: '10px 12px', color: '#ff7060', fontSize: '12px', fontWeight: 700, lineHeight: 1.5, marginBottom: 12 }}>
                  ⚠ {menuActionError || menuSyncError}
                </div>
              )}

              <button onClick={() => { setMenuActionError(''); setShowAddMenuItem(value => !value) }} style={{ width: '100%', backgroundColor: showAddMenuItem ? '#1e1c28' : '#22c55e', color: showAddMenuItem ? '#9996a8' : '#07130c', border: 'none', borderRadius: '12px', padding: '13px', fontWeight: 900, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', marginBottom: 13 }}>
                {showAddMenuItem ? '✕ Close Add Item Form' : '＋ Add New Food Item'}
              </button>

              {showAddMenuItem && (
                <div style={{ backgroundColor: '#17151f', border: '1px solid rgba(34,197,94,0.25)', borderRadius: '15px', padding: '14px', marginBottom: 15 }}>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#22c55e', marginBottom: 12 }}>New Food Item</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', color: '#9996a8', fontSize: '10px', fontWeight: 700, marginBottom: 5 }}>ITEM NAME</label>
                      <input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="Chicken Roll" style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '11px', color: '#f0ece4', fontFamily: 'inherit', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', color: '#9996a8', fontSize: '10px', fontWeight: 700, marginBottom: 5 }}>EMOJI</label>
                      <input value={newItemEmoji} onChange={e => setNewItemEmoji(e.target.value.slice(0, 12))} placeholder="🍽️" style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '11px', color: '#f0ece4', fontFamily: 'inherit', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', color: '#9996a8', fontSize: '10px', fontWeight: 700, marginBottom: 5 }}>CATEGORY</label>
                      <select value={newItemCategory} onChange={e => setNewItemCategory(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '11px', color: '#f0ece4', fontFamily: 'inherit', outline: 'none' }}>
                        {CATEGORIES.filter(category => category !== 'All').map(category => <option key={category} value={category}>{category}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', color: '#9996a8', fontSize: '10px', fontWeight: 700, marginBottom: 5 }}>SIZE / SERVING</label>
                      <input value={newItemSize} onChange={e => setNewItemSize(e.target.value)} placeholder="Regular" style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '11px', color: '#f0ece4', fontFamily: 'inherit', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', color: '#9996a8', fontSize: '10px', fontWeight: 700, marginBottom: 5 }}>PRICE (₹)</label>
                      <input type="number" min="1" value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} placeholder="50" style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '11px', color: '#f0ece4', fontFamily: 'inherit', outline: 'none' }} />
                    </div>
                  </div>
                  <button onClick={addNewMenuItem} disabled={menuActionBusy === 'add'} style={{ width: '100%', marginTop: 12, backgroundColor: '#22c55e', color: '#07130c', border: 'none', borderRadius: '11px', padding: '12px', fontWeight: 900, fontSize: '14px', cursor: menuActionBusy === 'add' ? 'wait' : 'pointer', opacity: menuActionBusy === 'add' ? 0.65 : 1, fontFamily: 'inherit' }}>
                    {menuActionBusy === 'add' ? 'Adding item…' : 'Add Item to Student Menu'}
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {menuItems.map(item => {
                  const available = item.inStock !== false
                  return (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, backgroundColor: '#15131c', border: `1px solid ${available ? 'rgba(34,197,94,0.16)' : 'rgba(232,51,42,0.28)'}`, borderRadius: '13px', padding: '11px 12px', opacity: available ? 1 : 0.76 }}>
                      <div style={{ width: 42, height: 42, borderRadius: '10px', backgroundColor: '#1e1c28', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', overflow: 'hidden', flexShrink: 0 }}>
                        {isEmojiImage(normalizeEmoji(item.emoji)) ? <img src={normalizeEmoji(item.emoji)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : item.emoji}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ color: '#f0ece4', fontWeight: 800, fontSize: '14px' }}>{item.name}</div>
                        <div style={{ color: '#6b6880', fontSize: '11px', marginTop: 2 }}>{item.category} · {item.sizes.map(size => `${size.label} ₹${size.price}`).join(' / ')}</div>
                      </div>
                      <button onClick={() => toggleMenuStock(item)} disabled={Boolean(menuActionBusy)} style={{ flexShrink: 0, minWidth: 105, backgroundColor: available ? 'rgba(34,197,94,0.12)' : 'rgba(232,51,42,0.12)', border: `1px solid ${available ? 'rgba(34,197,94,0.35)' : 'rgba(232,51,42,0.4)'}`, color: available ? '#22c55e' : '#ff7060', borderRadius: '10px', padding: '9px 10px', fontSize: '11px', fontWeight: 800, cursor: menuActionBusy ? 'wait' : 'pointer', fontFamily: 'inherit' }}>
                        {menuActionBusy === item.id ? 'Updating…' : available ? '✓ Available' : '✕ Out of Stock'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {showScratchConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.84)', backdropFilter: 'blur(8px)' }} onClick={() => { if (!scratchBusy) setShowScratchConfirm(false) }} />
          <div style={{ position: 'relative', width: '100%', maxWidth: 430, backgroundColor: '#15131c', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '20px', padding: '22px 20px', boxShadow: '0 24px 80px rgba(0,0,0,0.7)' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '46px', marginBottom: 10 }}>🧹</div>
              <div style={{ fontWeight: 900, fontSize: '21px', color: '#f0ece4' }}>Scratch and start a new shift?</div>
              <div style={{ color: '#9996a8', fontSize: '13px', lineHeight: 1.65, marginTop: 9 }}>
                Shift orders, Online Received, COD Received and Grand Total will all return to zero. Previous orders and money records will remain safely available in History.
              </div>
            </div>
            {scratchError && <div style={{ marginTop: 14, backgroundColor: 'rgba(232,51,42,0.1)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '10px', padding: '10px 11px', color: '#e8332a', fontSize: '12px', fontWeight: 700 }}>⚠ {scratchError}</div>}
            <button onClick={confirmScratch} disabled={scratchBusy} style={{ width: '100%', backgroundColor: '#f59e0b', color: '#17120a', border: 'none', borderRadius: '12px', padding: '14px', marginTop: 17, fontWeight: 900, fontSize: '15px', cursor: scratchBusy ? 'wait' : 'pointer', opacity: scratchBusy ? 0.7 : 1, fontFamily: 'inherit' }}>
              {scratchBusy ? 'Starting new shift…' : 'Yes, Scratch Everything to Zero'}
            </button>
            <button onClick={() => setShowScratchConfirm(false)} disabled={scratchBusy} style={{ width: '100%', background: 'none', border: 'none', color: '#9996a8', fontSize: '13px', cursor: 'pointer', padding: '11px', fontFamily: 'inherit' }}>Cancel</button>
          </div>
        </div>
      )}

      {showHistory && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(8px)' }} onClick={() => setShowHistory(false)} />
          <div style={{ position: 'relative', width: '100%', maxWidth: 760, maxHeight: '92vh', overflowY: 'auto', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.65)' }}>
            <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.96)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: '20px', color: '#f0ece4' }}>📊 Sales History</div>
                <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>One history record for every Shop Open → Shop Closed session</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button onClick={() => setShowHistory(false)} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px' }}>✕</button>
              </div>
            </div>

            <div style={{ padding: '16px 16px 24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 10, marginBottom: 18 }}>
                {[
                  { label: 'All Orders', value: String(orders.length), color: '#f0ece4' },
                  { label: 'Online Received', value: `₹${fmt(historyOnlineTotal)}`, color: '#60a5fa' },
                  { label: 'COD Received', value: `₹${fmt(historyCodTotal)}`, color: '#f59e0b' },
                  { label: 'Grand Total', value: `₹${fmt(historyGrandTotal)}`, color: '#22c55e' },
                ].map(item => (
                  <div key={item.label} style={{ backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '13px', padding: '13px 12px' }}>
                    <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</div>
                    <div style={{ color: item.color, fontSize: '18px', fontWeight: 900, marginTop: 4 }}>{item.value}</div>
                  </div>
                ))}
              </div>

              {shiftHistory.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#6b6880', padding: '54px 10px' }}>
                  <div style={{ fontSize: '42px', marginBottom: 10 }}>📅</div>
                  <div style={{ color: '#9996a8', fontWeight: 700 }}>No shop-session history yet</div>
                  <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 5 }}>History starts when the owner opens the shop.</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  {shiftHistory.map(shift => {
                    const running = !shift.closedAt && !shift.legacy
                    return (
                      <div key={shift.key} style={{ backgroundColor: running ? 'rgba(34,197,94,0.055)' : '#15131c', border: `1px solid ${running ? 'rgba(34,197,94,0.28)' : 'rgba(255,255,255,0.07)'}`, borderRadius: '15px', overflow: 'hidden' }}>
                        <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '14px', color: '#f0ece4' }}>
                              {shift.legacy ? '📁 Previous Orders' : running ? '🟢 Current Open Session' : '🔒 Completed Shop Session'}
                            </div>
                            <div style={{ color: '#9996a8', fontSize: '11px', marginTop: 4 }}>
                              Opened: {shortDateStr(shift.openedAt)} · {timeStr(shift.openedAt)}
                            </div>
                            <div style={{ color: running ? '#22c55e' : '#6b6880', fontSize: '11px', marginTop: 2 }}>
                              {running ? 'Running now — closes when owner presses Shop Closed' : `Closed: ${shortDateStr(shift.closedAt ?? shift.openedAt)} · ${timeStr(shift.closedAt ?? shift.openedAt)}`}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <div style={{ color: '#f0ece4', fontSize: '13px', fontWeight: 800, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '100px', padding: '5px 10px' }}>{shift.orders} order{shift.orders === 1 ? '' : 's'}</div>
                            {!running && (
                              <button title="Delete this history only" onClick={() => { setHistoryDeleteError(''); setHistoryDeleteTarget({ key: shift.key, label: shift.legacy ? `previous orders from ${shortDateStr(shift.openedAt)}` : `the shop session opened ${shortDateStr(shift.openedAt)} at ${timeStr(shift.openedAt)}` }) }} style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', backgroundColor: 'rgba(232,51,42,0.12)', border: '1px solid rgba(232,51,42,0.35)', color: '#ff7060', cursor: 'pointer', fontWeight: 900, fontSize: '13px' }}>✕</button>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, backgroundColor: 'rgba(255,255,255,0.05)' }}>
                          <div style={{ backgroundColor: '#15131c', padding: '13px 10px' }}>
                            <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700 }}>ONLINE</div>
                            <div style={{ color: '#60a5fa', fontSize: '16px', fontWeight: 900, marginTop: 3 }}>₹{fmt(shift.onlineReceived)}</div>
                            <div style={{ color: '#6b6880', fontSize: '10px', marginTop: 2 }}>{shift.onlineConfirmed} confirmed</div>
                          </div>
                          <div style={{ backgroundColor: '#15131c', padding: '13px 10px' }}>
                            <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700 }}>COD</div>
                            <div style={{ color: '#f59e0b', fontSize: '16px', fontWeight: 900, marginTop: 3 }}>₹{fmt(shift.codReceived)}</div>
                            <div style={{ color: '#6b6880', fontSize: '10px', marginTop: 2 }}>{shift.codConfirmed} confirmed</div>
                          </div>
                          <div style={{ backgroundColor: '#15131c', padding: '13px 10px' }}>
                            <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700 }}>TOTAL</div>
                            <div style={{ color: '#22c55e', fontSize: '16px', fontWeight: 900, marginTop: 3 }}>₹{fmt(shift.grandTotal)}</div>
                            <div style={{ color: shift.pending > 0 ? '#e8332a' : '#6b6880', fontSize: '10px', marginTop: 2 }}>{shift.pending} pending</div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showPaymentUpdate && (
        <OnlinePaymentUpdateModal
          settings={paymentSettings}
          onSave={handleSavePaymentSettings}
          onClose={() => setShowPaymentUpdate(false)}
        />
      )}

      {payOnlineOrderId && (() => {
        const order = shiftOrders.find(o => o.id === payOnlineOrderId)
        if (!order) return null
        return (
          <PayOnlineModal
            order={order}
            settings={payOnlineSettings ?? { upiId: UPI_ID, qrCode: '' }}
            busy={payOnlineBusy}
            error={payOnlineError}
            onConfirm={() => confirmUpiPayment(order)}
            onBack={() => { setDeliveryStep(s => ({ ...s, [order.id]: 'menu' })); setPayOnlineOrderId(null) }}
            onClose={() => setPayOnlineOrderId(null)}
          />
        )
      })()}

    </div>
  )
}

function StudentHistoryModal({ orders, onClose }: { orders: Order[]; onClose: () => void }) {
  const sortedOrders = [...orders].sort((a, b) => b.time.getTime() - a.time.getTime())
  const totalSpent = orders.reduce((sum, order) => sum + (order.amountReceived ?? 0), 0)
  const onlineSpent = orders.filter(order => order.payment === 'online').reduce((sum, order) => sum + (order.amountReceived ?? 0), 0)
  const codSpent = orders.filter(order => order.payment === 'cod').reduce((sum, order) => sum + (order.amountReceived ?? 0), 0)
  const statusLabel: Record<OrderStatus, string> = {
    new: '🛒 Order received',
    preparing: '👨‍🍳 Preparing',
    done: '🛵 Out for delivery',
    delivered: '✅ Delivered',
    cancelled: '❌ Cancelled — payment not received',
  }
  const statusColor: Record<OrderStatus, string> = {
    new: '#e8332a', preparing: '#f59e0b', done: '#a78bfa', delivered: '#22c55e', cancelled: '#6b6880',
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, fontFamily: "'Outfit', system-ui, sans-serif" }}>
      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.84)', backdropFilter: 'blur(8px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 720, maxHeight: '92vh', overflowY: 'auto', backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.72)', color: '#f0ece4' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: '20px' }}>🧾 My Order History</div>
            <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>What you ordered, when you ordered and how much you spent</div>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px' }}>✕</button>
        </div>

        <div style={{ padding: '16px 16px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 18 }}>
            {[
              { label: 'Total Orders', value: String(orders.length), color: '#f0ece4' },
              { label: 'Total Spent', value: `₹${fmt(totalSpent)}`, color: '#22c55e' },
              { label: 'Online Paid', value: `₹${fmt(onlineSpent)}`, color: '#60a5fa' },
              { label: 'COD Paid', value: `₹${fmt(codSpent)}`, color: '#f59e0b' },
            ].map(stat => (
              <div key={stat.label} style={{ backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '13px', padding: '13px 12px' }}>
                <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</div>
                <div style={{ color: stat.color, fontSize: '19px', fontWeight: 900, marginTop: 4 }}>{stat.value}</div>
              </div>
            ))}
          </div>

          <div style={{ color: '#6b6880', fontSize: '11px', marginBottom: 12 }}>Spending totals include only payments confirmed by the shop owner.</div>

          {sortedOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 10px', color: '#6b6880' }}>
              <div style={{ fontSize: '44px', marginBottom: 10 }}>🛍️</div>
              <div style={{ color: '#9996a8', fontWeight: 700 }}>You have not ordered anything yet</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {sortedOrders.map(order => (
                <div key={order.id} style={{ backgroundColor: '#15131c', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '15px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ color: '#f0ece4', fontWeight: 800, fontSize: '14px' }}>🏠 {order.hostel}</div>
                      <div style={{ color: '#6b6880', fontSize: '11px', marginTop: 3 }}>📅 {shortDateStr(order.time)} · {timeStr(order.time)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: '#f0ece4', fontWeight: 900, fontSize: '17px' }}>₹{fmt(order.total)}</div>
                      <div style={{ color: order.amountReceived !== null ? '#22c55e' : '#f59e0b', fontSize: '10px', fontWeight: 800, marginTop: 2 }}>{order.amountReceived !== null ? 'PAID' : 'PAYMENT PENDING'}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 11 }}>
                    {order.items.map(item => (
                      <span key={item.id} style={{ backgroundColor: '#1e1c28', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '5px 9px', color: '#f0ece4', fontSize: '12px' }}><ItemEmoji value={item.emoji} size={14} /> {item.name} × {item.qty}</span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 11 }}>
                    <span style={{ color: order.payment === 'online' ? '#60a5fa' : '#f59e0b', backgroundColor: order.payment === 'online' ? 'rgba(96,165,250,0.1)' : 'rgba(245,158,11,0.1)', borderRadius: '100px', padding: '4px 9px', fontSize: '10px', fontWeight: 800 }}>{order.payment === 'online' ? '💳 Online' : '💵 Cash on Delivery'}</span>
                    <span style={{ color: statusColor[order.status], fontSize: '11px', fontWeight: 800 }}>{statusLabel[order.status]}</span>
                  </div>
                  {order.note && <div style={{ color: '#9996a8', fontSize: '11px', backgroundColor: '#1a1822', borderRadius: '8px', padding: '7px 9px', marginTop: 9 }}>📝 {order.note}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StudentProfileModal({ student, onClose, onChangePassword }: { student: AuthenticatedStudent; onClose: () => void; onChangePassword: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, fontFamily: "'Outfit', system-ui, sans-serif" }}>
      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.84)', backdropFilter: 'blur(8px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 420, backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.72)', color: '#f0ece4' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: '20px' }}>👤 Profile</div>
            <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>Your account details</div>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px' }}>✕</button>
        </div>

        <div style={{ padding: '18px 18px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '12px 14px' }}>
            <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Student Name</div>
            <div style={{ fontWeight: 800, fontSize: '16px' }}>{student.name}</div>
          </div>
          <div style={{ backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '12px 14px' }}>
            <div style={{ color: '#6b6880', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Phone Number</div>
            <div style={{ fontWeight: 800, fontSize: '16px' }}>+91 {student.phone}</div>
          </div>
          <button onClick={() => { onClose(); onChangePassword() }} style={{ width: '100%', backgroundColor: '#e8332a', color: 'white', border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 900, fontSize: '15px', cursor: 'pointer', fontFamily: 'inherit' }}>
            Change Password
          </button>
        </div>
      </div>
    </div>
  )
}

function ChangePasswordModal({ student, onClose }: { student: AuthenticatedStudent; onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleUpdatePassword() {
    setError('')
    setSuccess('')
    if (!currentPassword) {
      setError('Enter your current password.')
      return
    }
    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password must match.')
      return
    }

    setBusy(true)
    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
      phone: toE164(student.phone),
      password: currentPassword,
    })
    if (loginError || !loginData.user) {
      setBusy(false)
      setError('Current password is incorrect.')
      return
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
    setBusy(false)
    if (updateError) {
      setError(updateError.message || 'Could not update the password.')
      return
    }

    setSuccess('Password updated successfully.')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setTimeout(() => onClose(), 1200)
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, fontFamily: "'Outfit', system-ui, sans-serif" }}>
      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.84)', backdropFilter: 'blur(8px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 420, backgroundColor: '#0f0e15', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', boxShadow: '0 24px 80px rgba(0,0,0,0.72)', color: '#f0ece4' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'rgba(15,14,21,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: '20px' }}>🔒 Change Password</div>
            <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 3 }}>Keep your account secure</div>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: '50%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.1)', color: '#9996a8', cursor: 'pointer', fontSize: '16px' }}>✕</button>
        </div>

        <div style={{ padding: '18px 18px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Field label="Current Password" type="password" value={currentPassword} onChange={setCurrentPassword} placeholder="Enter current password" />
          <Field label="New Password" type="password" value={newPassword} onChange={setNewPassword} placeholder="Minimum 6 characters" />
          <Field label="Confirm New Password" type="password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Re-enter new password" />
          {error && <div style={{ fontSize: '12px', color: '#e8332a', fontWeight: 600, lineHeight: 1.5 }}>⚠ {error}</div>}
          {success && <div style={{ fontSize: '12px', color: '#22c55e', fontWeight: 700 }}>✅ {success}</div>}
          <button disabled={busy} onClick={handleUpdatePassword} style={{ width: '100%', backgroundColor: '#22c55e', color: '#07130c', border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 900, fontSize: '15px', cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' }}>
            {busy ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Student App ────────────────────────────────────────────────────────
function StudentApp({ student, orders, menuItems, shopOpen, onPlaceOrder, onLogout }: {
  student: AuthenticatedStudent
  orders: Order[]
  menuItems: MenuItem[]
  shopOpen: boolean
  onPlaceOrder: (order: Omit<Order, 'id' | 'shopSessionId' | 'time' | 'status' | 'amountReceived' | 'deliveryPaymentMethod' | 'deliveryPaymentStatus'>) => Promise<boolean>
  onLogout: () => void
}) {
  const studentName = student.name
  const [activeCategory, setActiveCategory] = useState('All')
  const [showStudentHistory, setShowStudentHistory] = useState(false)
  const [showStudentProfile, setShowStudentProfile] = useState(false)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [showHeaderMenu, setShowHeaderMenu] = useState(false)
  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({})
  const [ordered, setOrdered] = useState(false)
  const [orderError, setOrderError] = useState('')
  const orderingRef = React.useRef(false)
  const [note, setNote] = useState('')
  const [hostel, setHostel] = useState('')
  const [hostelError, setHostelError] = useState(false)
  const [payment, setPayment] = useState<PaymentMethod>('cod')
  const [showUpiModal, setShowUpiModal] = useState(false)
  const [paymentOrderRef, setPaymentOrderRef] = useState('')
  const [studentUpiId, setStudentUpiId] = useState(UPI_ID)
  const [pendingOnlineOrder, setPendingOnlineOrder] = useState<null | {
    studentUserId: string
    hostel: string
    studentName: string
    studentPhone: string
    items: CartItem[]
    total: number
    payment: PaymentMethod
    paymentReference: string
    note: string
  }>(null)

  const myOrders = orders.filter(order => order.studentUserId === student.id || (order.studentName === student.name && order.studentPhone === student.phone))

  const cartCount = cart.reduce((s, i) => s + i.qty, 0)
  const cartTotal = cart.reduce((s, i) => s + i.price * i.qty, 0)
  const platformFee = 2
  const totalPayable = cartTotal + platformFee
  const hour = new Date().getHours()
  const isNight = hour >= 19 || hour < 6
  const studentPhone = student.phone

  // If the owner marks an item out of stock, remove it from open student carts.
  useEffect(() => {
    const availableIds = new Set(menuItems.filter(item => item.inStock !== false).map(item => item.id))
    setCart(previous => previous.filter(item => availableIds.has(item.id.split('__')[0])))
  }, [menuItems])

  // In-app notification toasts for all status changes
  type StatusToast = { id: string; orderId: string; status: OrderStatus; hostel: string }
  const [toasts, setToasts] = useState<StatusToast[]>([])

  function dismissToast(orderId: string) {
    setToasts(prev => prev.filter(t => t.orderId !== orderId))
  }

  function getSizeForItem(item: MenuItem): Size {
    const label = selectedSizes[item.id] ?? item.sizes[0].label
    return item.sizes.find(s => s.label === label) ?? item.sizes[0]
  }

  function addToCart(item: MenuItem) {
    if (item.inStock === false) return
    const size = getSizeForItem(item)
    const key = cartKey(item.id, size.label)
    setCart(prev => {
      const existing = prev.find(c => c.id === key)
      if (existing) return prev.map(c => c.id === key ? { ...c, qty: c.qty + 1 } : c)
      return [...prev, { id: key, name: item.name, size: size.label, price: size.price, qty: 1, emoji: item.emoji }]
    })
  }

  function updateQty(id: string, delta: number) {
    setCart(prev => prev.map(c => c.id === id ? { ...c, qty: c.qty + delta } : c).filter(c => c.qty > 0))
  }

  function getCartQty(item: MenuItem) {
    const size = getSizeForItem(item)
    return cart.find(c => c.id === cartKey(item.id, size.label))?.qty ?? 0
  }

  const MIN_ORDER = 80

  async function loadStudentPaymentUpiId(): Promise<string> {
    try {
      const { data, error } = await supabase.rpc('owner_get_shop_payment_settings', { p_pin: 'coke123' })
      if (error || !Array.isArray(data)) return UPI_ID
      const row = data[0] as { upi_id?: string | null } | undefined
      const nextUpiId = (row?.upi_id || '').trim() || UPI_ID
      setStudentUpiId(nextUpiId)
      return nextUpiId
    } catch {
      return UPI_ID
    }
  }

  function placeOrder() {
    if (!shopOpen) {
      setOrderError('The shop is closed. Please wait for the owner to open Coke Station.')
      return
    }
    if (!hostel) { setHostelError(true); return }
    setHostelError(false)
    if (cartTotal < MIN_ORDER) return
    if (payment === 'online') {
      const ref = `CS${Date.now().toString().slice(-10)}`
      const nextPendingOrder = {
        studentUserId: student.id,
        hostel,
        studentName,
        studentPhone,
        items: cart,
        total: totalPayable,
        payment: 'online' as const,
        paymentReference: ref,
        note,
      }
      setPendingOnlineOrder(nextPendingOrder)
      setPaymentOrderRef(ref)
      setOrderError('')
      void loadStudentPaymentUpiId().then(() => setShowUpiModal(true))
      return
    }
    confirmPlaceOrder(null)
  }

  async function confirmPlaceOrder(paymentReference: string | null): Promise<boolean> {
    if (orderingRef.current) return false
    orderingRef.current = true
    setOrderError('')
    if (payment === 'online' && !paymentReference) {
      orderingRef.current = false
      setOrderError('UPI payment must be verified before the order is created.')
      return false
    }
    const saved = await onPlaceOrder({ studentUserId: student.id, hostel, studentName, studentPhone, items: cart, total: totalPayable, payment, paymentReference, note })
    if (!saved) {
      orderingRef.current = false
      setOrderError('Could not save the order to the shared database. Make sure SUPABASE_ORDERS_SETUP.sql has been run.')
      return false
    }
    setOrdered(true)
    setCart([])
    setNote('')
    setPaymentOrderRef('')
    setPendingOnlineOrder(null)
    setTimeout(() => { setOrdered(false); setCartOpen(false); setHostel(''); orderingRef.current = false }, 4000)
    return true
  }

  // Request notification permission on mount and send browser notifications on status changes
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      try { Notification.requestPermission() } catch { /* not supported on this device */ }
    }
  }, [])

  const prevOrderStatuses = React.useRef<Record<string, OrderStatus>>(
    (() => { try { return JSON.parse(localStorage.getItem(`cs_notif_${student.id}`) ?? '{}') } catch { return {} } })()
  )
  const firstMount = React.useRef(true)

  useEffect(() => {
    const myOrders = orders.filter(o => o.studentUserId === student.id || (o.studentName === studentName && o.studentPhone === student.phone))

    const notify = (o: Order) => {
      const messages: Record<OrderStatus, string> = {
        new: '',
        preparing: '👨‍🍳 Your order is being prepared!',
        done: '🛵 Your order is ready — out for delivery!',
        delivered: '🚚 Delivered to ' + o.hostel + '! Enjoy your food! 🎉',
        cancelled: '❌ Your order was cancelled — the shop did not receive your payment. If money was debited, it will be refunded by your bank.',
      }
      const msg = messages[o.status]
      if (!msg) return
      if ('Notification' in window && Notification.permission === 'granted') {
        // Phones (Android) need the service-worker way; laptops use the direct way.
        // Both are wrapped in try/catch so a notification can NEVER crash the app.
        try {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready
              .then(reg => reg.showNotification('Coke Station 🥤', { body: msg, icon: '/icon-192.png' }))
              .catch(() => {})
          } else {
            new Notification('Coke Station 🥤', { body: msg, icon: '/icon-192.png' })
          }
        } catch {
          try { new Notification('Coke Station 🥤', { body: msg, icon: '/icon-192.png' }) } catch { /* in-app toast below still shows */ }
        }
      }
      setToasts(prev => [...prev.filter(t => t.orderId !== o.id), {
        id: Math.random().toString(36).slice(2), orderId: o.id, status: o.status, hostel: o.hostel,
      }])
    }

    const saved = prevOrderStatuses.current

    if (firstMount.current) {
      firstMount.current = false
      // On login: only notify for orders whose status changed since last seen
      myOrders.forEach(o => {
        const lastSeen = saved[o.id]
        if (lastSeen !== undefined && lastSeen !== o.status) notify(o)
        saved[o.id] = o.status
      })
      try { localStorage.setItem(`cs_notif_${student.id}`, JSON.stringify(saved)) } catch {}
      return
    }

    // While logged in: notify on every status change
    myOrders.forEach(o => {
      const prev = saved[o.id]
      if (prev !== undefined && prev !== o.status) notify(o)
      saved[o.id] = o.status
    })
    try { localStorage.setItem(`cs_notif_${student.id}`, JSON.stringify(saved)) } catch {}
  }, [orders, student.id, studentName])

  useEffect(() => {
    document.body.style.overflow = cartOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [cartOpen])

  const filteredItems = menuItems.filter(i => activeCategory === 'All' || i.category === activeCategory)

  if (!shopOpen) return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a0a0f', color: '#f0ece4', fontFamily: "'Outfit', system-ui, sans-serif", display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 420, textAlign: 'center' }}>
        <div style={{ fontSize: '60px', marginBottom: 14 }}>🌙</div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: '#ff7060', backgroundColor: 'rgba(232,51,42,0.11)', border: '1px solid rgba(232,51,42,0.32)', borderRadius: '100px', padding: '6px 13px', fontSize: '12px', fontWeight: 800, marginBottom: 18 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#e8332a' }} /> SHOP CLOSED
        </div>
        <h1 style={{ margin: 0, fontSize: '30px', fontWeight: 900, background: 'linear-gradient(135deg, #e8332a, #ff6b35)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Coke Station</h1>
        <div style={{ color: '#f0ece4', fontWeight: 800, fontSize: '21px', marginTop: 20 }}>We are closed right now</div>
        <div style={{ color: '#9996a8', fontSize: '14px', lineHeight: 1.7, marginTop: 9 }}>The owner will open the student menu when tonight's service begins. Usual service time is approximately 7:00 PM to 2:00 AM.</div>
        <div style={{ backgroundColor: '#15131c', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '13px 14px', color: '#6b6880', fontSize: '12px', lineHeight: 1.6, marginTop: 22 }}>This page checks the shop status automatically. The menu will open here when the owner presses <strong style={{ color: '#22c55e' }}>Shop Open</strong>.</div>
        <div style={{ color: '#6b6880', fontSize: '12px', marginTop: 14 }}>Logged in as {studentName}</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 16 }}>
          <button onClick={() => setShowStudentHistory(true)} style={{ backgroundColor: 'rgba(96,165,250,0.12)', color: '#60a5fa', border: '1px solid rgba(96,165,250,0.3)', borderRadius: '11px', padding: '10px 16px', fontSize: '13px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>🧾 My History</button>
        </div>
      </div>
      {showStudentHistory && <StudentHistoryModal orders={myOrders} onClose={() => setShowStudentHistory(false)} />}
    </div>
  )

  return (
    <div style={{ fontFamily: "'Outfit', system-ui, sans-serif", backgroundColor: '#0a0a0f', minHeight: '100vh', color: '#f0ece4' }}>

      {/* NAV */}
      <nav style={{ position: 'sticky', top: 0, zIndex: 40, backgroundColor: 'rgba(10,10,15,0.92)', backdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: '22px' }}>🥤</span>
          <div>
            <div style={{ fontWeight: 800, fontSize: '16px', letterSpacing: '-0.02em', background: 'linear-gradient(135deg, #e8332a, #ff6b35)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Coke Station</div>
            <div style={{ fontSize: '11px', color: '#6b6880', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {hostel ? `🏠 ${hostel}` : studentName ? `👋 ${studentName}` : isNight ? '🌙 Open now' : '⏰ Opens at 7PM'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, position: 'relative' }}>
          <button
            onClick={() => setCartOpen(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, backgroundColor: cartCount > 0 ? '#e8332a' : 'rgba(255,255,255,0.06)', border: '1px solid', borderColor: cartCount > 0 ? '#e8332a' : 'rgba(255,255,255,0.1)', borderRadius: '100px', padding: '8px 14px', cursor: 'pointer', color: '#f0ece4', fontWeight: 600, fontSize: '13px', fontFamily: 'inherit' }}
          >
            🛒 {cartCount > 0 ? `${cartCount} · ₹${cartTotal}` : <span style={{ color: '#6b6880' }}>Cart</span>}
          </button>
          <button aria-label="Student menu" onClick={() => setShowHeaderMenu(v => !v)} style={{ background: showHeaderMenu ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', color: '#f0ece4', fontSize: '20px', fontWeight: 900, width: 42, height: 42, borderRadius: '12px', cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1 }}>⋮</button>
          {showHeaderMenu && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 45 }} onClick={() => setShowHeaderMenu(false)} />
              <div style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 46, backgroundColor: '#17151f', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '14px', padding: '8px', minWidth: 190, boxShadow: '0 18px 42px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button onClick={() => { setShowHeaderMenu(false); setShowStudentHistory(true) }} style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: '#60a5fa', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>🧾 Order History</button>
                <button onClick={() => { setShowHeaderMenu(false); setShowStudentProfile(true) }} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#f0ece4', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>👤 Profile</button>
                <button onClick={() => { setShowHeaderMenu(false); onLogout() }} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#f0ece4', fontSize: '13px', fontWeight: 700, padding: '11px 14px', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>🚪 Logout</button>
              </div>
            </>
          )}
          {/* standalone Logout removed — use three-dot menu → Logout */}
        </div>
      </nav>

      {/* HOSTEL BAR */}
      <div style={{ backgroundColor: '#0d0d14', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: '16px' }}>🏠</span>
        <select
          value={hostel}
          onChange={e => { setHostel(e.target.value); setHostelError(false) }}
          style={{ flex: 1, maxWidth: 260, backgroundColor: '#1a1822', border: `1px solid ${hostelError && !hostel ? '#e8332a' : 'rgba(255,255,255,0.12)'}`, borderRadius: '10px', padding: '9px 14px', color: hostel ? '#f0ece4' : '#6b6880', fontSize: '14px', fontFamily: 'inherit', outline: 'none', appearance: 'none', backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b6880' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', cursor: 'pointer' }}
        >
          <option value="">Select your hostel</option>
          {HOSTELS.map(group => (
            <optgroup key={group.group} label={group.group}>
              {group.names.map(h => <option key={h} value={h} style={{ backgroundColor: '#1a1822' }}>{h}</option>)}
            </optgroup>
          ))}
        </select>
        {hostelError && <span style={{ fontSize: '12px', color: '#e8332a', fontWeight: 600 }}>⚠ Select hostel first</span>}
      </div>

      {/* HERO */}
      <div style={{ background: 'linear-gradient(135deg, #1a0a0a 0%, #0f0a1a 100%)', padding: '24px 16px 20px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, backgroundColor: 'rgba(232,51,42,0.15)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '100px', padding: '5px 14px', marginBottom: 12 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#e8332a', display: 'inline-block', boxShadow: '0 0 8px #e8332a' }} />
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#ff7060', letterSpacing: '0.05em' }}>LIVE · Hostel Night Canteen</span>
        </div>
        <h1 style={{ fontSize: 'clamp(24px, 6vw, 36px)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em', margin: '0 0 8px' }}>
          Late night hunger?<br />
          <span style={{ background: 'linear-gradient(135deg, #e8332a, #ff6b35)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>We've got you covered.</span>
        </h1>
        <p style={{ color: '#6b6880', fontSize: '14px', margin: 0 }}>Maggie, sandwiches, chai, cold drinks — straight to your hostel.</p>
      </div>

      {/* CATEGORY PILLS */}
      <div style={{ backgroundColor: '#0d0d14', borderBottom: '1px solid rgba(255,255,255,0.06)', overflowX: 'auto', scrollbarWidth: 'none' }}>
        <div style={{ display: 'flex', gap: 8, padding: '10px 16px', width: 'max-content' }}>
          {CATEGORIES.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: '100px', border: '1px solid', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '13px', fontWeight: 600, transition: 'all 0.15s', fontFamily: 'inherit',
                backgroundColor: activeCategory === cat ? '#e8332a' : 'rgba(255,255,255,0.04)',
                borderColor: activeCategory === cat ? '#e8332a' : 'rgba(255,255,255,0.1)',
                color: activeCategory === cat ? 'white' : '#9996a8' }}
            >
              {CAT_ICONS[cat]} {cat}
            </button>
          ))}
        </div>
      </div>

      {/* MENU */}
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '16px 12px 100px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>
          {filteredItems.map(item => {
            const selectedSize = getSizeForItem(item)
            const qty = getCartQty(item)
            const available = item.inStock !== false
            return (
              <div key={item.id}
                style={{ backgroundColor: '#13121a', border: `1px solid ${available ? 'rgba(255,255,255,0.07)' : 'rgba(232,51,42,0.25)'}`, borderRadius: '16px', padding: '14px', display: 'flex', alignItems: 'center', gap: 12, transition: 'border-color 0.15s', opacity: available ? 1 : 0.62 }}
                onMouseOver={e => { if (available) e.currentTarget.style.borderColor = 'rgba(232,51,42,0.3)' }}
                onMouseOut={e => (e.currentTarget.style.borderColor = available ? 'rgba(255,255,255,0.07)' : 'rgba(232,51,42,0.25)')}
              >
                <div style={{ width: 48, height: 48, borderRadius: '12px', backgroundColor: '#1e1c28', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', flexShrink: 0, overflow: 'hidden' }}>
                  {isEmojiImage(normalizeEmoji(item.emoji)) ? <img src={normalizeEmoji(item.emoji)} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : item.emoji}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: 3 }}>{item.name}</div>
                  {!available && <div style={{ display: 'inline-block', color: '#ff7060', backgroundColor: 'rgba(232,51,42,0.12)', borderRadius: '100px', padding: '2px 7px', fontSize: '10px', fontWeight: 800, marginBottom: 4 }}>OUT OF STOCK</div>}
                  {item.sizes.length > 1 ? (
                    <div style={{ display: 'flex', gap: 4, marginBottom: 3 }}>
                      {item.sizes.map(size => (
                        <button key={size.label} onClick={() => setSelectedSizes(s => ({ ...s, [item.id]: size.label }))}
                          style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '100px', border: '1px solid', cursor: 'pointer', fontFamily: 'inherit',
                            backgroundColor: selectedSize.label === size.label ? 'rgba(232,51,42,0.15)' : 'transparent',
                            borderColor: selectedSize.label === size.label ? 'rgba(232,51,42,0.6)' : 'rgba(255,255,255,0.12)',
                            color: selectedSize.label === size.label ? '#ff7060' : '#6b6880' }}
                        >{size.label}</button>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '12px', color: '#6b6880', marginBottom: 3 }}>{item.sizes[0].label}</div>
                  )}
                  <div style={{ fontWeight: 800, fontSize: '16px' }}>₹{selectedSize.price}</div>
                </div>
                {!available ? (
                  <button disabled style={{ backgroundColor: '#26181b', color: '#ff7060', fontWeight: 800, fontSize: '11px', padding: '8px 11px', borderRadius: '10px', border: '1px solid rgba(232,51,42,0.3)', cursor: 'not-allowed', fontFamily: 'inherit', flexShrink: 0 }}>Out of Stock</button>
                ) : qty > 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#1e1c28', borderRadius: '10px', border: '1px solid rgba(232,51,42,0.3)', overflow: 'hidden', flexShrink: 0 }}>
                    <button onClick={() => updateQty(cartKey(item.id, selectedSize.label), -1)} style={{ padding: '7px 12px', background: 'none', border: 'none', color: '#f0ece4', fontSize: '17px', cursor: 'pointer', fontFamily: 'inherit' }}>−</button>
                    <span style={{ fontWeight: 700, fontSize: '14px', minWidth: 20, textAlign: 'center', color: '#e8332a' }}>{qty}</span>
                    <button onClick={() => addToCart(item)} style={{ padding: '7px 12px', background: 'none', border: 'none', color: '#e8332a', fontSize: '17px', cursor: 'pointer', fontFamily: 'inherit' }}>+</button>
                  </div>
                ) : (
                  <button onClick={() => addToCart(item)}
                    style={{ backgroundColor: '#e8332a', color: 'white', fontWeight: 700, fontSize: '13px', padding: '8px 14px', borderRadius: '10px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}
                    onMouseOver={e => (e.currentTarget.style.backgroundColor = '#c42820')}
                    onMouseOut={e => (e.currentTarget.style.backgroundColor = '#e8332a')}
                  >+ Add</button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* UPI PAYMENT MODAL */}
      {showUpiModal && paymentOrderRef && (
        <UpiModal
          amount={totalPayable}
          transactionRef={paymentOrderRef}
          upiId={studentUpiId}
          onPaymentStarted={async () => {
            if (!pendingOnlineOrder) {
              setOrderError('No payment session is active. Please retry the order.')
              return false
            }
            setOrderError('')
            return true
          }}
          onClose={() => {
            setShowUpiModal(false)
            setPaymentOrderRef('')
            setPendingOnlineOrder(null)
            setOrderError('Payment was cancelled or not completed. No order was confirmed.')
          }}
        />
      )}

      {/* STATUS NOTIFICATIONS */}
      {toasts.length > 0 && (() => {
        const toast = toasts[toasts.length - 1]
        const cfg: Record<OrderStatus, { icon: string; title: string; body: string; color: string; border: string }> = {
          new:       { icon: '🛒', title: 'Order Placed!',        body: 'Your order has been sent to Coke Station.',           color: '#f0ece4', border: 'rgba(255,255,255,0.15)' },
          preparing: { icon: '👨‍🍳', title: 'Order Preparing!',    body: 'The kitchen is preparing your order.',               color: '#f59e0b', border: 'rgba(245,158,11,0.4)' },
          done:      { icon: '🛵', title: 'Out for Delivery!',    body: `Your order is on the way to ${toast.hostel}!`,       color: '#22c55e', border: 'rgba(34,197,94,0.4)' },
          delivered: { icon: '🎉', title: 'Order Delivered!',     body: `Delivered to ${toast.hostel}. Enjoy your food!`,     color: '#a78bfa', border: 'rgba(167,139,250,0.5)' },
          cancelled: { icon: '❌', title: 'Order Cancelled',      body: 'The shop did not receive your payment. If money was debited, your bank will refund it.', color: '#ff7060', border: 'rgba(232,51,42,0.45)' },
        }
        const c = cfg[toast.status]
        return (
          <div style={{ position: 'fixed', top: 16, left: 16, right: 16, zIndex: 60, animation: 'slideDown 0.35s ease' }}>
            <style>{`@keyframes slideDown { from { transform: translateY(-80px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }`}</style>
            <div style={{ backgroundColor: '#1a1822', border: `1px solid ${c.border}`, borderRadius: '16px', padding: '14px 16px', boxShadow: '0 8px 32px rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: '28px', lineHeight: 1, flexShrink: 0 }}>{c.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '14px', color: c.color, marginBottom: 2 }}>{c.title}</div>
                <div style={{ fontSize: '12px', color: '#9996a8', lineHeight: 1.5 }}>{c.body}</div>
              </div>
              <button onClick={() => dismissToast(toast.orderId)} style={{ background: 'none', border: 'none', color: '#6b6880', cursor: 'pointer', fontSize: '18px', lineHeight: 1, padding: 0, flexShrink: 0 }}>✕</button>
            </div>
          </div>
        )
      })()}

      {/* FLOATING CART */}
      {cartCount > 0 && !cartOpen && (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 30, padding: '10px 14px', background: 'linear-gradient(to top, #0a0a0f 60%, transparent)' }}>
          <button onClick={() => setCartOpen(true)}
            style={{ width: '100%', maxWidth: 480, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#e8332a', color: 'white', fontWeight: 700, fontSize: '16px', padding: '15px 20px', borderRadius: '14px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 8px 32px rgba(232,51,42,0.45)' }}
          >
            <span>{cartCount} item{cartCount > 1 ? 's' : ''} in cart</span>
            <span>₹{cartTotal} →</span>
          </button>
        </div>
      )}

      {/* CART DRAWER */}
      {cartOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50 }} onClick={() => setCartOpen(false)}>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }} />
          <div
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#13121a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px 24px 0 0', maxHeight: '88vh', display: 'flex', flexDirection: 'column', animation: 'slideUp 0.25s ease' }}
            onClick={e => e.stopPropagation()}
          >
            <style>{`@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 10 }}>
              <div style={{ width: 32, height: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 4 }} />
            </div>
            <div style={{ padding: '14px 18px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '18px' }}>Your Order</div>
                <div style={{ fontSize: '12px', color: '#6b6880', marginTop: 2 }}>Coke Station · {hostel || 'Select hostel above'}</div>
              </div>
              <button onClick={() => setCartOpen(false)} style={{ background: 'rgba(255,255,255,0.06)', border: 'none', color: '#9996a8', cursor: 'pointer', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px' }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 18px' }}>
              {ordered ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 0', gap: 14, textAlign: 'center' }}>
                  <div style={{ fontSize: '52px' }}>🎉</div>
                  <div style={{ fontWeight: 800, fontSize: '22px' }}>Order Placed!</div>
                  <div style={{ color: '#6b6880', fontSize: '14px', lineHeight: 1.6 }}>
                    Sent to Coke Station.<br />Delivering to <span style={{ color: '#f0ece4', fontWeight: 600 }}>{hostel}</span>
                  </div>
                  <div style={{ fontSize: '13px', backgroundColor: payment === 'online' ? 'rgba(96,165,250,0.1)' : 'rgba(245,158,11,0.1)', color: payment === 'online' ? '#60a5fa' : '#f59e0b', padding: '6px 14px', borderRadius: '100px', fontWeight: 600 }}>
                    {payment === 'online' ? '💳 UPI payment pending · Owner will verify' : '💵 Cash on Delivery'}
                  </div>
                </div>
              ) : cart.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 0', gap: 10, color: '#6b6880', textAlign: 'center' }}>
                  <span style={{ fontSize: '40px' }}>🛒</span>
                  <div style={{ fontSize: '15px', fontWeight: 600, color: '#9996a8' }}>Cart is empty</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {cart.map(item => (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', backgroundColor: '#1a1822', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize: '20px' }}><ItemEmoji value={item.emoji} size={22} /></span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '13px' }}>{item.name}</div>
                        <div style={{ fontSize: '11px', color: '#6b6880' }}>{item.size} · ₹{item.price} each</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#0d0d14', borderRadius: '8px', overflow: 'hidden' }}>
                        <button onClick={() => updateQty(item.id, -1)} style={{ padding: '5px 10px', background: 'none', border: 'none', color: '#f0ece4', fontSize: '15px', cursor: 'pointer', fontFamily: 'inherit' }}>−</button>
                        <span style={{ fontWeight: 700, fontSize: '13px', minWidth: 18, textAlign: 'center', color: '#e8332a' }}>{item.qty}</span>
                        <button onClick={() => updateQty(item.id, 1)} style={{ padding: '5px 10px', background: 'none', border: 'none', color: '#e8332a', fontSize: '15px', cursor: 'pointer', fontFamily: 'inherit' }}>+</button>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '14px', minWidth: 38, textAlign: 'right' }}>₹{item.price * item.qty}</div>
                    </div>
                  ))}

                  {/* Delivery details */}
                  <div style={{ backgroundColor: '#1a1822', border: `1px solid ${hostelError && !hostel ? 'rgba(232,51,42,0.5)' : 'rgba(255,255,255,0.07)'}`, borderRadius: '12px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#9996a8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>🏠 Delivery Hostel</div>
                      {hostel && <span style={{ fontSize: '12px', fontWeight: 700, color: '#e8332a', backgroundColor: 'rgba(232,51,42,0.12)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '100px', padding: '2px 10px' }}>{hostel}</span>}
                      {!hostel && <span style={{ fontSize: '11px', color: '#e8332a', fontWeight: 600 }}>Required</span>}
                    </div>
                    {HOSTELS.map(group => (
                      <div key={group.group}>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: '#6b6880', marginBottom: 6 }}>{group.group}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {group.names.map(h => (
                            <button key={h} onClick={() => { setHostel(h); setHostelError(false) }}
                              style={{ fontSize: '11px', fontWeight: 600, padding: '4px 10px', borderRadius: '100px', border: '1px solid', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.12s',
                                backgroundColor: hostel === h ? '#e8332a' : 'rgba(255,255,255,0.04)',
                                borderColor: hostel === h ? '#e8332a' : 'rgba(255,255,255,0.1)',
                                color: hostel === h ? 'white' : '#9996a8' }}>
                              {h}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)' }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '15px' }}>📞</span>
                      <div>
                        <div style={{ fontSize: '11px', color: '#6b6880', fontWeight: 600 }}>Phone</div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#f0ece4' }}>{studentPhone || '—'}</div>
                      </div>
                    </div>
                  </div>

                  {/* Payment method */}
                  <div style={{ marginTop: 6 }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#9996a8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Payment Method</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {(['cod', 'online'] as PaymentMethod[]).map(m => (
                        <button key={m} onClick={() => setPayment(m)}
                          style={{ padding: '12px', borderRadius: '12px', border: '1px solid', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700, fontSize: '13px', transition: 'all 0.15s',
                            backgroundColor: payment === m ? (m === 'online' ? 'rgba(96,165,250,0.12)' : 'rgba(245,158,11,0.12)') : 'transparent',
                            borderColor: payment === m ? (m === 'online' ? 'rgba(96,165,250,0.5)' : 'rgba(245,158,11,0.5)') : 'rgba(255,255,255,0.1)',
                            color: payment === m ? (m === 'online' ? '#60a5fa' : '#f59e0b') : '#9996a8' }}
                        >
                          {m === 'cod' ? '💵 Cash on Delivery' : '💳 Pay Online'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Note */}
                  <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Special instructions (optional)" rows={2}
                    style={{ width: '100%', backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '10px 12px', color: '#f0ece4', fontSize: '13px', fontFamily: 'inherit', resize: 'none', outline: 'none', marginTop: 2 }}
                  />

                  {hostelError && (
                    <div style={{ fontSize: '12px', color: '#e8332a', fontWeight: 600 }}>⚠ Please select your hostel first.</div>
                  )}
                </div>
              )}
            </div>

            {cart.length > 0 && !ordered && (
              <div style={{ padding: '14px 18px 20px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                {/* Bill summary */}
                <div style={{ backgroundColor: '#1a1822', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '12px 14px', marginBottom: 12 }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#9996a8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Bill Summary</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#9996a8' }}>
                      <span>Item Total ({cartCount} item{cartCount > 1 ? 's' : ''})</span>
                      <span>₹{cartTotal}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#9996a8' }}>
                      <span>Platform Fee</span>
                      <span>₹{platformFee}</span>
                    </div>
                    <div style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)', margin: '2px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 800, color: '#f0ece4' }}>
                      <span>To Pay</span>
                      <span style={{ color: '#e8332a' }}>₹{totalPayable}</span>
                    </div>
                  </div>
                </div>

                {cartTotal < MIN_ORDER && (
                  <div style={{ backgroundColor: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '10px', padding: '10px 14px', marginBottom: 10, fontSize: '13px', color: '#f59e0b', fontWeight: 600, textAlign: 'center' }}>
                    ⚠ Minimum order is ₹{MIN_ORDER}. Add ₹{MIN_ORDER - cartTotal} more to place order.
                  </div>
                )}
                {orderError && (
                  <div style={{ backgroundColor: 'rgba(232,51,42,0.1)', border: '1px solid rgba(232,51,42,0.3)', borderRadius: '10px', padding: '10px 12px', marginBottom: 10, color: '#e8332a', fontSize: '12px', fontWeight: 700 }}>⚠ {orderError}</div>
                )}
                <button onClick={placeOrder} disabled={cartTotal < MIN_ORDER}
                  style={{ width: '100%', backgroundColor: cartTotal < MIN_ORDER ? '#1e1c28' : '#e8332a', color: cartTotal < MIN_ORDER ? '#6b6880' : 'white', fontWeight: 800, fontSize: '16px', padding: '15px', borderRadius: '13px', border: 'none', cursor: cartTotal < MIN_ORDER ? 'not-allowed' : 'pointer', fontFamily: 'inherit', boxShadow: cartTotal >= MIN_ORDER ? '0 6px 24px rgba(232,51,42,0.4)' : 'none', transition: 'all 0.2s' }}
                  onMouseOver={e => { if (cartTotal >= MIN_ORDER) e.currentTarget.style.backgroundColor = '#c42820' }}
                  onMouseOut={e => { if (cartTotal >= MIN_ORDER) e.currentTarget.style.backgroundColor = '#e8332a' }}
                >
                  {cartTotal < MIN_ORDER ? `Minimum ₹${MIN_ORDER} required` : payment === 'online' ? `Pay ₹${totalPayable}` : `Place COD Order · ₹${totalPayable}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {showStudentProfile && <StudentProfileModal student={student} onClose={() => setShowStudentProfile(false)} onChangePassword={() => setShowChangePassword(true)} />}
      {showChangePassword && <ChangePasswordModal student={student} onClose={() => setShowChangePassword(false)} />}
      {showStudentHistory && <StudentHistoryModal orders={myOrders} onClose={() => setShowStudentHistory(false)} />}
    </div>
  )
}

// ── Root ───────────────────────────────────────────────────────────────
export default function App() {
  const [role, setRole] = useState<null | 'student' | 'owner'>(null)
  const [student, setStudent] = useState<AuthenticatedStudent | null>(null)
  const [ownerPin, setOwnerPin] = useState('')
  const [authLoading, setAuthLoading] = useState(true)
  const [orders, setOrders] = useState<Order[]>([])
  const [shopSessions, setShopSessions] = useState<ShopSession[]>([])
  const [shopOpen, setShopOpen] = useState(false)
  const [shopSyncError, setShopSyncError] = useState('')
  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEFAULT_MENU)
  const [menuSyncError, setMenuSyncError] = useState('')
  const [shiftStartedAt, setShiftStartedAt] = useState<Date | null>(null)
  const [orderSyncError, setOrderSyncError] = useState('')

  // Restore Supabase's persisted student session whenever the app is reopened.
  useEffect(() => {
    let mounted = true
    localStorage.removeItem('cs_students')

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      if (data.session?.user) {
        const userStudent = studentFromUser(data.session.user)
        saveStudentProfile(userStudent)
        setStudent(userStudent)
        setRole('student')
      }
      setAuthLoading(false)
    })

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      if (session?.user) {
        const userStudent = studentFromUser(session.user)
        saveStudentProfile(userStudent)
        setStudent(userStudent)
        setRole('student')
      } else if (event === 'SIGNED_OUT') {
        clearStudentProfile(student?.phone ?? '')
        setStudent(null)
        setRole(null)
      }
    })

    return () => {
      mounted = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  // Public status polling opens or closes every student dashboard together.
  useEffect(() => {
    let active = true
    async function loadShopStatus() {
      const { data, error } = await supabase
        .from('coke_shop_status')
        .select('is_open')
        .eq('id', 1)
        .single()
      if (!active) return
      if (error) {
        setShopSyncError(
          error.message.includes('coke_shop_status')
            ? 'Shop status is not installed. Run the updated SUPABASE_ORDERS_SETUP.sql in Supabase.'
            : error.message,
        )
        return
      }
      setShopOpen(Boolean(data?.is_open))
      setShopSyncError('')
    }
    void loadShopStatus()
    const timer = window.setInterval(loadShopStatus, 2500)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  // Public menu polling keeps stock and new items synchronized on every device.
  useEffect(() => {
    let active = true
    async function loadMenu() {
      const { data, error } = await supabase
        .from('coke_menu_items')
        .select('*')
        .order('sort_order', { ascending: true })
      if (!active) return
      if (error) {
        setMenuSyncError(
          error.message.includes('coke_menu_items')
            ? 'Cloud menu is not installed. Run the updated SUPABASE_ORDERS_SETUP.sql in Supabase.'
            : error.message,
        )
        return
      }
      const parsed = menuFromRows(data)
      if (parsed.length > 0) setMenuItems(parsed)
      setMenuSyncError('')
    }
    void loadMenu()
    const timer = window.setInterval(loadMenu, 3000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  // Cloud order polling: every browser and device reads the same Supabase table.
  useEffect(() => {
    if (role !== 'owner' && (role !== 'student' || !student)) return
    let active = true

    async function loadOrders() {
      let data: unknown = null
      let error: { message: string } | null = null

      if (role === 'owner') {
        if (!ownerPin) return
        const [ordersResult, shiftResult, sessionsResult] = await Promise.all([
          supabase.rpc('owner_list_coke_orders', { p_pin: ownerPin }),
          supabase.rpc('owner_get_coke_shift', { p_pin: ownerPin }),
          supabase.rpc('owner_list_coke_shop_sessions', { p_pin: ownerPin }),
        ])
        data = ordersResult.data
        error = ordersResult.error ?? shiftResult.error ?? sessionsResult.error
        if (!shiftResult.error && typeof shiftResult.data === 'string') {
          const parsedShift = new Date(shiftResult.data)
          if (!Number.isNaN(parsedShift.getTime())) setShiftStartedAt(parsedShift)
        }
        if (!sessionsResult.error) setShopSessions(sessionsFromRows(sessionsResult.data))
      } else {
        const result = await supabase
          .from('coke_orders')
          .select('*')
          .order('created_at', { ascending: true })
        data = result.data
        error = result.error
      }

      if (!active) return
      if (error) {
        setOrderSyncError(
          error.message.includes('coke_orders') || error.message.includes('function')
            ? 'Shared order or shop-session backend is not installed. Run the updated SUPABASE_ORDERS_SETUP.sql in Supabase.'
            : error.message,
        )
        return
      }
      setOrderSyncError('')
      setOrders(ordersFromRows(data))
    }

    void loadOrders()
    const timer = window.setInterval(loadOrders, 2000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [role, student?.id, ownerPin])

  async function handlePlaceOrder(data: Omit<Order, 'id' | 'shopSessionId' | 'time' | 'status' | 'amountReceived' | 'deliveryPaymentMethod' | 'deliveryPaymentStatus'>): Promise<boolean> {
    if (!student) return false
    const { data: savedRow, error } = await supabase
      .from('coke_orders')
      .insert({
        student_user_id: student.id,
        hostel: data.hostel,
        student_name: student.name,
        student_phone: student.phone,
        items: data.items,
        total: data.total,
        payment: data.payment,
        payment_reference: data.paymentReference,
        note: data.note,
      })
      .select('*')
      .single()

    if (error) {
      setOrderSyncError(error.message)
      return false
    }
    const saved = ordersFromRows([savedRow])[0]
    if (!saved) return false
    setOrderSyncError('')
    setOrders(prev => [...prev.filter(order => order.id !== saved.id), saved])
    return true
  }

  async function updateOwnerOrder(id: string, updates: { status?: OrderStatus; amountReceived?: number | null }) {
    if (!ownerPin) return null
    const { data, error } = await supabase.rpc('owner_update_coke_order', {
      p_pin: ownerPin,
      p_order_id: id,
      p_status: updates.status ?? null,
      p_amount_received: updates.amountReceived ?? null,
    })
    if (error) {
      setOrderSyncError(error.message)
      return null
    }
    setOrderSyncError('')
    return ordersFromRows(data)[0] ?? null
  }

  async function handleUpdateStatus(id: string, status: OrderStatus) {
    const updated = await updateOwnerOrder(id, { status })
    if (updated) setOrders(prev => prev.map(order => order.id === id ? updated : order))
  }

  async function handleConfirmAmount(id: string, amount: number) {
    const updated = await updateOwnerOrder(id, { amountReceived: amount })
    if (updated) setOrders(prev => prev.map(order => order.id === id ? updated : order))
  }

  async function handleStartNewShift(): Promise<boolean> {
    if (!ownerPin) return false
    const { data, error } = await supabase.rpc('owner_start_coke_shift', { p_pin: ownerPin })
    if (error || typeof data !== 'string') {
      setOrderSyncError(error?.message ?? 'Could not start a new shift.')
      return false
    }
    const startedAt = new Date(data)
    if (Number.isNaN(startedAt.getTime())) return false
    setShiftStartedAt(startedAt)
    setOrderSyncError('')
    return true
  }

  async function handleClearHistory(): Promise<boolean> {
    if (!ownerPin) return false

    try {
      await exportCurrentOrderHistoryToExcel(orders)
    } catch (error) {
      const message = 'Excel backup failed. Your order history has not been cleared.'
      setOrderSyncError(message)
      console.error('Owner history backup failed before clearing', error)
      return false
    }

    const { data, error } = await supabase.rpc('owner_clear_coke_shop_history', { p_pin: ownerPin })
    if (error || data !== true) {
      setOrderSyncError(error?.message ?? 'Could not clear history.')
      return false
    }
    setOrders([])
    setShopSessions([])
    if (shopOpen) setShiftStartedAt(new Date())
    setOrderSyncError('')
    return true
  }

  async function handleDeleteHistoryEntry(historyKey: string): Promise<boolean> {
    if (!ownerPin) return false
    let data: unknown = null
    let error: { message: string } | null = null

    if (historyKey.startsWith('previous-')) {
      const result = await supabase.rpc('owner_delete_coke_legacy_history', {
        p_pin: ownerPin,
        p_day: historyKey.slice('previous-'.length),
      })
      data = result.data
      error = result.error
    } else {
      const result = await supabase.rpc('owner_delete_coke_shop_session', {
        p_pin: ownerPin,
        p_session_id: historyKey,
      })
      data = result.data
      error = result.error
    }

    if (error || data !== true) {
      setOrderSyncError(error?.message ?? 'Could not delete history.')
      return false
    }
    if (historyKey.startsWith('previous-')) {
      const day = historyKey.slice('previous-'.length)
      setOrders(previous => previous.filter(order => order.shopSessionId !== null || indiaDayKey(order.time) !== day))
    } else {
      setOrders(previous => previous.filter(order => order.shopSessionId !== historyKey))
      setShopSessions(previous => previous.filter(session => session.id !== historyKey))
    }
    setOrderSyncError('')
    return true
  }

  async function handleSetShopOpen(isOpen: boolean): Promise<boolean> {
    if (!ownerPin) return false
    const { data, error } = await supabase.rpc('owner_set_coke_shop_status', {
      p_pin: ownerPin,
      p_is_open: isOpen,
    })
    if (error || typeof data !== 'boolean') {
      setShopSyncError(error?.message ?? 'Could not update shop status.')
      return false
    }
    setShopOpen(data)
    if (data) setShiftStartedAt(new Date())
    setShopSyncError('')
    return true
  }

  async function handleToggleStock(itemId: string, inStock: boolean): Promise<boolean> {
    if (!ownerPin) return false
    const { data, error } = await supabase.rpc('owner_set_coke_item_stock', {
      p_pin: ownerPin,
      p_item_id: itemId,
      p_in_stock: inStock,
    })
    if (error) {
      setMenuSyncError(error.message)
      return false
    }
    const updated = menuFromRows(data)[0]
    if (!updated) return false
    setMenuItems(previous => previous.map(item => item.id === updated.id ? updated : item))
    setMenuSyncError('')
    return true
  }

  async function handleAddMenuItem(item: NewMenuItemInput): Promise<boolean> {
    if (!ownerPin) return false
    const { data, error } = await supabase.rpc('owner_add_coke_menu_item', {
      p_pin: ownerPin,
      p_name: item.name,
      p_emoji: item.emoji,
      p_category: item.category,
      p_size_label: item.sizeLabel,
      p_price: item.price,
    })
    if (error) {
      setMenuSyncError(error.message)
      return false
    }
    const added = menuFromRows(data)[0]
    if (!added) return false
    setMenuItems(previous => [...previous.filter(menuItem => menuItem.id !== added.id), added])
    setMenuSyncError('')
    return true
  }

  async function handleLoadPaymentSettings(): Promise<ShopPaymentSettings | null> {
    if (!ownerPin) return null
    const { data, error } = await supabase.rpc('owner_get_shop_payment_settings', { p_pin: ownerPin })
    if (error) return null
    const rows = Array.isArray(data) ? data : []
    const row = rows[0] as { upi_id?: string | null; qr_code?: string | null } | undefined
    return { upiId: (row?.upi_id || UPI_ID), qrCode: (row?.qr_code || '') }
  }

  async function handleSavePaymentSettings(upiId: string, qrCode: string): Promise<boolean> {
    if (!ownerPin) return false
    const { data, error } = await supabase.rpc('owner_update_shop_payment_settings', {
      p_pin: ownerPin,
      p_upi_id: upiId,
      p_qr_code: qrCode,
    })
    if (error || data !== true) {
      setOrderSyncError(error?.message ?? 'Could not save payment settings.')
      return false
    }
    setOrderSyncError('')
    return true
  }

  async function handleCompleteDeliveryPayment(id: string, method: 'cash' | 'upi', amount: number): Promise<boolean> {
    if (!ownerPin) return false
    const { data, error } = await supabase.rpc('owner_complete_coke_delivery_payment', {
      p_pin: ownerPin,
      p_order_id: id,
      p_payment_method: method,
      p_amount: amount,
    })
    if (error) {
      setOrderSyncError(error.message)
      return false
    }
    const updated = ordersFromRows(data)[0]
    if (!updated) return false
    setOrders(prev => prev.map(order => order.id === id ? updated : order))
    setOrderSyncError('')
    return true
  }

  async function handleStudentLogout() {
    await supabase.auth.signOut()
    try { localStorage.removeItem('coke-station-student-session') } catch {}
    // Clear in-memory state
    setOrders([])
    setStudent(null)
    setRole(null)
    // Replace current history entry with the login page so Back cannot return
    try { window.location.replace('/') } catch {}
  }

  if (authLoading) return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a0a0f', color: '#f0ece4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Outfit', system-ui, sans-serif" }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '48px', marginBottom: 12 }}>🥤</div>
        <div style={{ fontWeight: 800, fontSize: '18px' }}>Opening Coke Station…</div>
        <div style={{ color: '#6b6880', fontSize: '13px', marginTop: 5 }}>Checking your student session</div>
      </div>
    </div>
  )

  if (role === null) return (
    <LoginScreen
      onStudent={authenticatedStudent => { setStudent(authenticatedStudent); setRole('student') }}
      onOwner={pin => { setOwnerPin(pin); setRole('owner') }}
    />
  )
  if (role === 'owner') return <OwnerDashboard orders={orders} shopSessions={shopSessions} menuItems={menuItems} shopOpen={shopOpen} syncError={orderSyncError || shopSyncError} menuSyncError={menuSyncError} shiftStartedAt={shiftStartedAt} onSetShopOpen={handleSetShopOpen} onStartNewShift={handleStartNewShift} onClearHistory={handleClearHistory} onDeleteHistoryEntry={handleDeleteHistoryEntry} onToggleStock={handleToggleStock} onAddMenuItem={handleAddMenuItem} onUpdateStatus={handleUpdateStatus} onConfirmAmount={handleConfirmAmount} onLoadPaymentSettings={handleLoadPaymentSettings} onSavePaymentSettings={handleSavePaymentSettings} onCompleteDeliveryPayment={handleCompleteDeliveryPayment} onLogout={() => { setOrders([]); setShopSessions([]); setShiftStartedAt(null); setOwnerPin(''); setRole(null) }} />
  if (!student) return null
  return <StudentApp student={student} orders={orders} menuItems={menuItems} shopOpen={shopOpen} onPlaceOrder={handlePlaceOrder} onLogout={handleStudentLogout} />
}
