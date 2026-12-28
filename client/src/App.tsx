import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import QRCode from "qrcode";
import {
  BarChart3, BellRing, Check, ChevronRight, Clock, Download, Flame,
  LayoutGrid, Minus, Pencil, Plus, QrCode, ReceiptText, Search, Settings,
  ShoppingBasket, Trash2, UtensilsCrossed, Wifi, X,
} from "lucide-react";
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

import kopiSusu from "./assets/kopi-susu.jpg";
import americano from "./assets/americano.jpg";
import latte from "./assets/latte.jpg";
import matcha from "./assets/matcha.jpg";
import cokelat from "./assets/cokelat.jpg";
import lemonTea from "./assets/lemon-tea.jpg";
import nasiGoreng from "./assets/nasi-goreng.jpg";
import mieGoreng from "./assets/mie-goreng.jpg";
import ayamGeprek from "./assets/ayam-geprek.jpg";
import kentang from "./assets/kentang.jpg";
import pisangKeju from "./assets/pisang-keju.jpg";
import rotiBakar from "./assets/roti-bakar.jpg";

const IMAGES: Record<string, string> = {
  "kopi-susu": kopiSusu, americano, latte, matcha, cokelat,
  "lemon-tea": lemonTea, "nasi-goreng": nasiGoreng, "mie-goreng": mieGoreng,
  "ayam-geprek": ayamGeprek, kentang, "pisang-keju": pisangKeju, "roti-bakar": rotiBakar,
};

const FIELDS = actionFields<typeof Actions>();

type MenuData = ApiResponse<typeof api, "getMenu">;
type MenuItem = MenuData["items"][number];
type Addon = MenuData["addons"][number];
type Order = ApiResponse<typeof api, "adminState">["orders"][number];
type OrderStatus = Order["status"];

type CartLine = {
  key: string;
  menuItemId: number;
  name: string;
  imageKey: string | null;
  unitPrice: number;
  qty: number;
  variant: string;
  addonKeys: string[];
  note: string;
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  baru: "Baru masuk", diproses: "Sedang dibuat", siap: "Siap diantar",
  selesai: "Selesai", batal: "Dibatalkan",
};
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  baru: "diproses", diproses: "siap", siap: "selesai",
};
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  baru: "Terima & buat", diproses: "Tandai siap", siap: "Selesai / sudah diantar",
};

function rupiah(n: number) {
  return "Rp" + n.toLocaleString("id-ID");
}
function padTable(n: number) {
  return String(n).padStart(2, "0");
}
function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}
function minutesAgo(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? "baru saja" : m < 60 ? `${m} mnt lalu` : `${Math.floor(m / 60)} jam lalu`;
}

function variantGroups(category: string): { label: string; options: string[] }[] {
  if (category === "Kopi" || category === "Non-Kopi") {
    return [
      { label: "Suhu", options: ["Dingin", "Panas"] },
      { label: "Level gula", options: ["Normal", "Less sugar", "Tanpa gula"] },
    ];
  }
  if (category === "Makanan") {
    return [{ label: "Level pedas", options: ["Tidak pedas", "Sedang", "Pedas", "Extra pedas"] }];
  }
  if (category === "Camilan") {
    return [{ label: "Saus", options: ["Sambal", "Mayo", "Keduanya", "Tanpa saus"] }];
  }
  return [];
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center" role="dialog" aria-label={title}>
      <div className="max-h-[94dvh] w-full max-w-lg overflow-y-auto bg-[var(--bg)] pb-safe">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg)] px-5 py-3">
          <h2 className="font-display min-w-0 text-2xl leading-tight text-[var(--text)]">{title}</h2>
          <button type="button" aria-label="Tutup" onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--butter-soft)] text-[var(--text)]">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`min-h-11 shrink-0 px-5 py-2.5 text-sm font-bold ring-1 ${
        active ? "bg-[var(--forest)] text-[var(--pale)] ring-[var(--forest)]" : "bg-transparent text-[var(--text)] ring-[var(--border)]"
      }`}>
      {children}
    </button>
  );
}

/* Muncul saat masuk layar; diam saja kalau pengguna minta kurangi gerak. */
function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); } }),
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`reveal ${className}`}>{children}</div>;
}

/* Tanda biji kopi: satu biji, lengkung tengahnya. Buat semua orang. */
function BeanMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <circle cx="24" cy="24" r="23" fill="var(--forest)" />
      <ellipse cx="24" cy="24" rx="10.5" ry="14" fill="#B8BDC4" transform="rotate(24 24 24)" />
      <path d="M18.5 12.5 Q27 24 18.5 35.5" fill="none" stroke="var(--forest)" strokeWidth="3" strokeLinecap="round" transform="rotate(24 24 24)" />
    </svg>
  );
}

/* Jejak biji kopi bertitik, penghubung antar-bagian. */
function BeanTrail({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 40" aria-hidden className={className} fill="none">
      <path d="M6 32 Q90 4 160 22 T314 12" stroke="currentColor" strokeWidth="2.5" strokeDasharray="1 9" strokeLinecap="round" />
      <g fill="#B8BDC4">
        <ellipse cx="6" cy="32" rx="5" ry="7" transform="rotate(24 6 32)" />
        <ellipse cx="160" cy="22" rx="5" ry="7" transform="rotate(24 160 22)" />
        <ellipse cx="314" cy="12" rx="5" ry="7" transform="rotate(24 314 12)" />
      </g>
    </svg>
  );
}

function scrollToMenu() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("menu-utama")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}

export function App() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"pelanggan" | "kasir">("pelanggan");
  const [tableNo, setTableNo] = useState<number>(() => {
    const p = new URLSearchParams(window.location.search).get("meja");
    const n = p ? parseInt(p, 10) : NaN;
    return Number.isFinite(n) && n >= 1 && n <= 200 ? n : 7;
  });
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3400);
  };

  const [orderTokens, setOrderTokens] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem("repo-caffe-order-tokens");
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string").slice(-50) : [];
    } catch { return []; }
  });
  const rememberToken = (token: string) =>
    setOrderTokens((prev) => {
      const next = [...prev.filter((x) => x !== token), token].slice(-50);
      try { window.localStorage.setItem("repo-caffe-order-tokens", JSON.stringify(next)); } catch { /* penyimpanan penuh */ }
      return next;
    });

  const menuQuery = useQuery({ queryKey: ["menu"], queryFn: () => api.getMenu({}) });
  const tableOrdersQuery = useQuery({
    queryKey: ["tableOrders", tableNo, orderTokens],
    queryFn: () => api.listTableOrders({ tableNo, tokens: orderTokens }),
    refetchInterval: mode === "pelanggan" ? 6000 : false,
  });
  const adminQuery = useQuery({
    queryKey: ["admin"],
    queryFn: () => api.adminState({}),
    enabled: mode === "kasir",
    refetchInterval: mode === "kasir" ? 4000 : false,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["menu"] });
    void queryClient.invalidateQueries({ queryKey: ["tableOrders"] });
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  const settings = menuQuery.data?.settings;
  const activeOrders = (tableOrdersQuery.data?.orders ?? []).filter(
    (o) => o.status !== "selesai" && o.status !== "batal",
  );
  const newOrderCount = (adminQuery.data?.orders ?? []).filter((o) => o.status === "baru").length;
  const newServiceCount = (adminQuery.data?.serviceRequests ?? []).filter((r) => r.status === "baru").length;

  return (
    <div id="repo-root" className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      {/* Nav ringkas sticky: logo kiri, pilihan tampilan kanan.
          Di HP tidak ada baris link ramai; kategori jadi chip scroll. */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[#FAFBFC]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BeanMark className="h-9 w-9 shrink-0" />
            <div className="min-w-0 leading-none">
              <h1 className="font-display whitespace-nowrap text-[22px] leading-none">{settings?.cafeName ?? "Repo Caffe"}</h1>
              <p className="mt-0.5 hidden whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--olive)] min-[560px]:block">{settings?.tagline ?? "Tempat rasa & cerita disimpan"}</p>
            </div>
          </div>
          <div className="flex shrink-0 ring-1 ring-[var(--border)]" role="group" aria-label="Pilih tampilan">
            <button type="button" onClick={() => setMode("pelanggan")} aria-pressed={mode === "pelanggan"}
              className={`min-h-11 px-3.5 py-2 text-sm font-bold ${mode === "pelanggan" ? "bg-[var(--cocoa)] text-[var(--pale)]" : ""}`}>
              Pelanggan
            </button>
            <button type="button" onClick={() => setMode("kasir")} aria-pressed={mode === "kasir"}
              className={`relative min-h-11 px-3.5 py-2 text-sm font-bold ${mode === "kasir" ? "bg-[var(--cocoa)] text-[var(--pale)]" : ""}`}>
              Kasir
              {newOrderCount + newServiceCount > 0 && mode !== "kasir" && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--butter)] px-1 text-xs font-extrabold text-[var(--forest)]">
                  {newOrderCount + newServiceCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="w-full pb-32">
        {menuQuery.isPending && <p className="px-4 py-16 text-center font-semibold text-[var(--dim)]">Memuat menu…</p>}
        {menuQuery.error && (
          <div className="px-4 py-16 text-center">
            <p className="font-bold">Menu gagal dimuat.</p>
            <button type="button" onClick={() => void menuQuery.refetch()}
              className="mt-3 min-h-12 bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]">Coba lagi</button>
          </div>
        )}
        {menuQuery.data && mode === "pelanggan" && (
          <CustomerView
            data={menuQuery.data}
            tableNo={tableNo}
            setTableNo={setTableNo}
            orders={tableOrdersQuery.data?.orders ?? []}
            activeCount={activeOrders.length}
            showToast={showToast}
            invalidateAll={invalidateAll}
            rememberToken={rememberToken}
          />
        )}
        {menuQuery.data && mode === "kasir" && (
          <AdminView
            data={menuQuery.data}
            admin={adminQuery.data}
            adminPending={adminQuery.isPending}
            adminError={adminQuery.error ? (adminQuery.error instanceof Error ? adminQuery.error.message : "Panel kasir tidak bisa dibuka.") : null}
            showToast={showToast}
            invalidateAll={invalidateAll}
            simulateScan={(n) => { setTableNo(n); setMode("pelanggan"); showToast(`Simulasi scan QR meja ${padTable(n)} berhasil.`); }}
          />
        )}
      </main>

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-safe-offset-24 z-[60] mx-auto max-w-md bg-[var(--green)] px-4 py-3.5 text-center text-sm font-bold text-[var(--on-green)] ring-1 ring-[var(--olive)]">
          {toast}
        </div>
      )}
    </div>
  );
}

function CustomerView(props: {
  data: MenuData;
  tableNo: number;
  setTableNo: (n: number) => void;
  orders: Order[];
  activeCount: number;
  showToast: (m: string) => void;
  invalidateAll: () => void;
  rememberToken: (token: string) => void;
}) {
  const { data, tableNo } = props;
  const [tab, setTab] = useState<"menu" | "pesanan">("menu");
  const [category, setCategory] = useState("Semua");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [showWifi, setShowWifi] = useState(false);
  const [receipt, setReceipt] = useState<{ code: string; lines: CartLine[]; total: number } | null>(null);
  const [reducedMotion] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [cupLanded, setCupLanded] = useState(false);
  /* Cangkir berjalan hanya di tampilan menu penuh (ada meja pendaratan di
     section racik) dan hanya kalau pengguna tidak minta kurangi gerak. */
  const hasBuilder = data.items.some((i) => i.imageKey === "kopi-susu" && i.available)
    || data.items.some((i) => i.category === "Kopi" && i.available);
  const journeyActive = tab === "menu" && category === "Semua" && !search.trim() && !reducedMotion && hasBuilder;

  const categories = useMemo(
    () => ["Semua", ...Array.from(new Set(data.items.map((i) => i.category)))],
    [data.items],
  );
  const visible = data.items.filter(
    (i) =>
      (category === "Semua" || i.category === category) &&
      (i.name + " " + i.description).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);

  const service = useMutation({
    mutationFn: (kind: "panggil" | "bill") => api.createServiceRequest({ tableNo, kind }),
    onSuccess: (_r, kind) =>
      props.showToast(kind === "panggil" ? "Pelayan dipanggil, ditunggu ya." : "Permintaan bill terkirim ke kasir."),
    onError: () => props.showToast("Gagal terkirim, coba lagi ya."),
    onSettled: props.invalidateAll,
  });

  const addLine = (line: CartLine) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.key === line.key);
      if (existing) return prev.map((l) => (l.key === line.key ? { ...l, qty: l.qty + line.qty } : l));
      return [...prev, line];
    });
    props.showToast(`${line.name} masuk keranjang.`);
  };

  const quickAdd = (item: MenuItem) => {
    const groups = variantGroups(item.category);
    const variant = groups.map((g) => g.options[0] ?? "").filter(Boolean).join(" · ");
    addLine({
      key: `${item.id}|${variant}||`, menuItemId: item.id, name: item.name,
      imageKey: item.imageKey, unitPrice: item.price, qty: 1, variant, addonKeys: [], note: "",
    });
  };

  const groups = (category === "Semua" && !search.trim()
    ? categories.slice(1).map((c) => ({ title: c, items: visible.filter((i) => i.category === c) }))
    : [{ title: search.trim() ? `Hasil untuk \u201c${search.trim()}\u201d` : category, items: visible }]
  ).filter((g) => g.items.length > 0);

  /* Baris menu editorial: di HP foto full-bleed selebar layar lalu blok
     nama/harga/tombol; di desktop foto dan teks bergantian sisi seperti
     majalah. Tombol kotak tegas, target sentuh >=48px. */
  const renderRow = (item: MenuItem, index: number) => {
    const flip = index % 2 === 1;
    return (
    <article key={item.id} className="py-8 sm:grid sm:grid-cols-2 sm:items-center sm:gap-12 sm:py-12">
      <button type="button" onClick={() => item.available && setDetailItem(item)}
        aria-label={`Lihat detail ${item.name}`}
        className={`relative block w-[calc(100%+2rem)] -mx-4 sm:mx-0 sm:w-full ${flip ? "sm:order-2" : ""}`}>
        {item.imageKey && IMAGES[item.imageKey] ? (
          <img src={IMAGES[item.imageKey]} alt={item.name} loading="lazy"
            className={`aspect-[4/3] w-full object-cover sm:aspect-[5/4] ${item.available ? "" : "opacity-45 grayscale"}`} />
        ) : (
          <span className="italic-display flex aspect-[4/3] w-full items-center justify-center bg-[var(--butter-soft)] text-7xl font-bold text-[var(--forest)] sm:aspect-[5/4]">
            {item.name.charAt(0)}
          </span>
        )}
        {!item.available && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="stamp bg-[#FFFFFF]/90 px-3 py-1 text-sm font-extrabold uppercase text-[var(--forest)]">Habis</span>
          </span>
        )}
      </button>
      <div className={`min-w-0 pt-5 sm:pt-0 ${flip ? "sm:order-1" : ""}`}>
        <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#3A3F44]">
          {item.category}
          {item.bestSeller && item.available && (
            <span className="bg-[#0A0A0B] px-2 py-0.5 tracking-[0.14em] text-white">Favorit tetangga</span>
          )}
        </p>
        <button type="button" onClick={() => item.available && setDetailItem(item)} className="mt-1.5 block text-left">
          <h4 className="font-display text-[34px] leading-[1.02] text-[var(--text)] sm:text-5xl">{item.name}</h4>
        </button>
        <p className="mt-2.5 max-w-md font-medium leading-relaxed text-[var(--dim)]">{item.description}</p>
        <div className="mt-5 flex items-stretch gap-3">
          <span className="font-display flex items-center text-[26px] leading-none text-[#0A0A0B] sm:text-3xl">{rupiah(item.price)}</span>
          <span aria-hidden className="leader hidden sm:block" />
          <button type="button" disabled={!item.available} onClick={() => quickAdd(item)}
            aria-label={`Tambah ${item.name} ke keranjang`}
            className="ml-auto flex min-h-12 items-center gap-1.5 bg-[#0A0A0B] px-5 text-sm font-bold text-white disabled:opacity-40 sm:ml-0">
            <Plus size={16} /> Tambah
          </button>
          <button type="button" disabled={!item.available} onClick={() => setDetailItem(item)}
            aria-label={`Atur rasa ${item.name}`}
            className="flex min-h-12 items-center px-4 text-sm font-bold text-[#0A0A0B] ring-1 ring-[#B8BDC4] disabled:opacity-40">
            Atur rasa
          </button>
        </div>
      </div>
    </article>
    );
  };

  return (
    <div>
      {/* Hero mobile-first: judul serif raksasa yang muat di 390px,
          tombol sepasang >=52px, cangkir ~68vw di tengah bawah judul.
          Cangkir yang sama berjalan mengikuti scroll ke meja racik. */}
      <section className="bg-[#FAFBFC] px-4 pb-10 pt-6 text-[#0A0A0B] sm:px-10 sm:pb-14 sm:pt-14">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-center justify-between gap-4 border-b border-[#D9DEE3] pb-3.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#3A3F44] sm:text-[11px] sm:tracking-[0.24em]">
            <span>Menu meja {padTable(tableNo)}</span>
            <span className="hidden sm:block">Scan · Pesan · Duduk santai</span>
            <span>Repo Caffe</span>
          </div>
          <h2 className="font-display mt-8 text-[clamp(2.75rem,13.2vw,7rem)] leading-[0.95] sm:mt-14">
            Rasa disimpan,<br />
            <span className="italic-display">cerita dibagi.</span>
          </h2>
          <div className="mt-8 grid items-end gap-8 sm:mt-12 sm:grid-cols-[1fr_auto] sm:gap-10">
            <div className="max-w-md">
              <p className="font-medium leading-relaxed text-[#3A3F44] sm:text-lg">
                Tempat singgah semua orang: mahasiswa nugas, keluarga makan
                siang, teman kantor istirahat, atau kamu yang cuma pengen
                ngopi tenang. Pesan dari meja, kami antar, bayar belakangan
                di kasir.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
                <button type="button" onClick={() => setShowTablePicker(true)}
                  className="flex min-h-[52px] items-center justify-center gap-2 whitespace-nowrap bg-[#0A0A0B] px-3 text-[15px] font-bold text-white sm:px-6 sm:text-base">
                  <QrCode size={18} /> Meja {padTable(tableNo)}
                  <ChevronRight size={16} />
                </button>
                <button type="button" onClick={scrollToMenu}
                  className="flex min-h-[52px] items-center justify-center whitespace-nowrap px-3 text-[15px] font-bold text-[#0A0A0B] ring-1 ring-[#0A0A0B] sm:px-6 sm:text-base">
                  Langsung ke menu
                </button>
              </div>
              {data.settings.promo && (
                <p className="mt-6 border-l-2 border-[#B8BDC4] pl-4 font-semibold text-[#0A0A0B]">
                  {data.settings.promo}
                </p>
              )}
            </div>
            <figure aria-label="Secangkir kopi Repo Caffe di meja hero; cangkir yang sama berjalan mengikuti scroll sampai mendarat di meja racik di bawah"
              className="relative mx-auto w-[68vw] max-w-[280px] text-[#3A3F44] sm:mx-0 sm:w-[240px] sm:max-w-none">
              <div id="cup-start-anchor" className="relative aspect-[260/210] w-full">
                {!journeyActive && <JourneyCup plain />}
              </div>
              <div aria-hidden className="relative -mt-2 h-[3px] w-[112%] -translate-x-[6%] bg-[#0A0A0B]" />
              <figcaption className="mt-3 text-center text-[11px] font-bold uppercase tracking-[0.24em] text-[#3A3F44]">
                Disajikan hangat
              </figcaption>
            </figure>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#D9DEE3] pt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#3A3F44] sm:justify-between sm:text-[11px] sm:tracking-[0.24em]">
            <span>Meja {padTable(tableNo)}</span>
            <span>Bayar di kasir</span>
            <span>Wi-Fi gratis</span>
          </div>
        </div>
      </section>

      {/* Pita noir: bab pembuka perjalanan cangkir */}
      <div className="bg-[#0A0A0B] px-4 py-9 text-white sm:px-10 sm:py-14">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-3">
          <p className="font-display text-[34px] leading-[1.05] sm:text-6xl sm:leading-none">
            Satu cangkir, <span className="italic-display">perjalanan panjang.</span>
          </p>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#B8BDC4]">
            Biji — Sangrai — Seduh — Mejamu
          </p>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl grid-cols-3 divide-x divide-[var(--border)] border-b border-[var(--border)]">
        <button type="button" disabled={service.isPending} onClick={() => service.mutate("panggil")}
          className="flex min-h-[68px] flex-col items-center justify-center gap-1 px-2 py-3 text-[13px] font-bold leading-tight sm:text-sm">
          <BellRing size={21} className="text-[var(--olive)]" /> Panggil pelayan
        </button>
        <button type="button" disabled={service.isPending} onClick={() => service.mutate("bill")}
          className="flex min-h-[68px] flex-col items-center justify-center gap-1 px-2 py-3 text-[13px] font-bold leading-tight sm:text-sm">
          <ReceiptText size={21} className="text-[var(--olive)]" /> Minta bill
        </button>
        <button type="button" onClick={() => setShowWifi(true)}
          className="flex min-h-[68px] flex-col items-center justify-center gap-1 px-2 py-3 text-[13px] font-bold leading-tight sm:text-sm">
          <Wifi size={21} className="text-[var(--olive)]" /> Wi-Fi gratis
        </button>
      </div>

      {/* Tab menu / pesananku */}
      <div className="mx-auto flex w-full max-w-6xl gap-6 border-b border-[var(--border)] px-4" role="group" aria-label="Menu atau pesanan saya">
        <button type="button" onClick={() => setTab("menu")} aria-pressed={tab === "menu"}
          className={`-mb-px min-h-12 border-b-2 py-3 font-display text-lg font-semibold ${tab === "menu" ? "border-[var(--olive)]" : "border-transparent text-[var(--dim)]"}`}>
          Menu
        </button>
        <button type="button" onClick={() => setTab("pesanan")} aria-pressed={tab === "pesanan"}
          className={`-mb-px min-h-12 border-b-2 py-3 font-display text-lg font-semibold ${tab === "pesanan" ? "border-[var(--olive)]" : "border-transparent text-[var(--dim)]"}`}>
          Pesananku{props.activeCount > 0 ? ` (${props.activeCount} aktif)` : ""}
        </button>
      </div>

      {tab === "menu" && (
        <>
          <div id="menu-utama" className="mx-auto w-full max-w-6xl scroll-mt-[132px] px-4">
            <label className="mt-5 flex min-h-[52px] items-center gap-2 bg-[var(--surface)] px-4 ring-1 ring-[var(--border)] focus-within:ring-[var(--olive)]">
              <Search size={18} className="shrink-0 text-[var(--dim)]" />
              <input aria-label="Cari menu" placeholder="Cari kopi, nasi, camilan…"
                value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent py-3 text-base font-semibold outline-none placeholder:text-[var(--dim)]" />
            </label>
          </div>
          {/* Chip kategori sticky di bawah nav, geser horizontal di HP */}
          <div className="no-scrollbar sticky top-[65px] z-20 mt-3 flex gap-2 overflow-x-auto border-b border-[var(--border)] bg-[var(--bg)] px-4 py-2.5">
            {categories.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>
            ))}
          </div>

          {visible.length === 0 && (
            <p className="py-14 text-center font-semibold text-[var(--dim)]">
              Menu tidak ketemu. Coba kata kunci lain ya.
            </p>
          )}
          {groups.map((group, gi) => (
            <div key={group.title}>
              {/* Dunia warna bergantian full-bleed per kategori */}
              <section className={`px-4 py-10 sm:px-10 sm:py-16 ${gi % 2 === 1 ? "bg-[#EEF0F2]" : "bg-white"}`}>
                <Reveal>
                  <div className="mx-auto max-w-5xl">
                    <div className="flex items-end justify-between gap-4 border-b-2 border-[#0A0A0B] pb-4">
                      <h3 className="font-display text-[40px] leading-none text-[#0A0A0B] sm:text-6xl">{group.title}</h3>
                      <p className="shrink-0 pb-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[#3A3F44]">
                        {group.items.length} pilihan
                      </p>
                    </div>
                    <div className="divide-y divide-[#D9DEE3]">
                      {group.items.map((item, ii) => renderRow(item, ii))}
                    </div>
                    <p className="border-t border-[#D9DEE3] pt-4 text-[11px] font-bold uppercase tracking-[0.22em] text-[#3A3F44]">
                      Harga sudah termasuk senyum pelayan
                    </p>
                  </div>
                </Reveal>
              </section>
              {gi === 0 && category === "Semua" && !search.trim() && (
                <>
                  <JourneyBands />
                  <RacikKopimu data={data} onAdd={addLine}
                    landingCupVisible={reducedMotion || cupLanded} />
                </>
              )}
            </div>
          ))}

          {/* Penutup poster: dunia noir */}
          <footer className="bg-[#0A0A0B] px-4 pb-14 pt-12 text-white sm:px-10 sm:pt-16">
            <div className="mx-auto max-w-5xl">
              <p className="font-display text-[clamp(3rem,13vw,6rem)] leading-none">
                {data.settings.cafeName}<span className="text-[#B8BDC4]">.</span>
              </p>
              <p className="mt-3 text-xs font-bold uppercase tracking-[0.22em] text-[#B8BDC4]">
                {data.settings.tagline} — meja {padTable(tableNo)}
              </p>
              <p className="mt-6 inline-block border border-[#B8BDC4]/70 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-[#B8BDC4]">
                Terima kasih sudah singgah
              </p>
              <BeanTrail className="mt-8 w-full text-[#B8BDC4]/50" />
              <p className="mt-4 break-words text-sm font-semibold leading-relaxed text-white/70">
                Wi-Fi {data.settings.wifiName || "-"} · password {data.settings.wifiPassword || "-"} · bayar di kasir, sebut nomor mejamu.
              </p>
            </div>
          </footer>
        </>
      )}

      {tab === "pesanan" && (
        <div className="mx-auto mt-4 w-full max-w-3xl space-y-3 px-4">
          {props.orders.length === 0 && (
            <div className="bg-[var(--surface)] p-6 text-center ring-1 ring-[var(--border)]">
              <UtensilsCrossed className="mx-auto text-[var(--dim)]" size={32} />
              <p className="mt-2 font-bold">Belum ada pesanan dari meja {padTable(tableNo)}.</p>
              <p className="text-sm text-[var(--dim)]">Pilih menu favoritmu, lalu kirim pesanan ke kasir.</p>
              <button type="button" onClick={() => setTab("menu")}
                className="mt-4 min-h-12 bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]">Lihat menu</button>
            </div>
          )}
          {props.orders.map((order) => <OrderStatusCard key={order.id} order={order} />)}
        </div>
      )}

      {/* Cangkir yang berjalan mengikuti scroll: lapisan fixed tembus sentuh,
          halaman di bawahnya bergerak normal 1:1, tidak ada pin/gate. */}
      {journeyActive && <TravellingCup onLandedChange={setCupLanded} />}

      {/* Bar keranjang sticky bawah, aman dari safe-area, satu tangan */}
      {cartCount > 0 && tab === "menu" && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-[#0A0A0B] pb-safe text-white">
          <button type="button" onClick={() => setShowCart(true)}
            aria-label={`Lihat keranjang, ${cartCount} item, total ${rupiah(cartTotal)}`}
            className="mx-auto flex min-h-[60px] w-full max-w-lg items-center justify-between px-5 py-3.5 font-extrabold">
            <span className="flex items-center gap-2"><ShoppingBasket size={20} /> {cartCount} item</span>
            <span>{rupiah(cartTotal)} · Lihat keranjang</span>
          </button>
        </div>
      )}

      {detailItem && (
        <ItemDetailSheet item={detailItem} addons={data.addons}
          onClose={() => setDetailItem(null)}
          onAdd={(line) => { addLine(line); setDetailItem(null); }} />
      )}
      {showCart && (
        <CartSheet cart={cart} setCart={setCart} tableNo={tableNo}
          onClose={() => setShowCart(false)}
          onSuccess={(code, token) => {
            props.rememberToken(token);
            setReceipt({ code, lines: cart, total: cartTotal });
            setShowCart(false); setCart([]); setTab("pesanan");
          }}
          showToast={props.showToast} invalidateAll={props.invalidateAll} />
      )}
      {showTablePicker && (
        <Sheet title="Nomor meja kamu" onClose={() => setShowTablePicker(false)}>
          <p className="text-sm font-semibold text-[var(--dim)]">
            Di cafe beneran, nomor meja terbaca otomatis dari QR yang discan. Di demo ini, pilih meja untuk mensimulasikan scan.
          </p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: data.settings.tableCount }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" onClick={() => { props.setTableNo(n); setShowTablePicker(false); }}
                aria-pressed={n === tableNo}
                className={`min-h-[52px] py-3 text-lg font-extrabold ${n === tableNo ? "bg-[var(--green)] text-[var(--on-green)]" : "bg-[var(--butter-soft)]"}`}>
                {padTable(n)}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {showWifi && (
        <Sheet title="Wi-Fi gratis" onClose={() => setShowWifi(false)}>
          <div className="bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">
            <p className="text-sm font-semibold text-[var(--dim)]">Nama jaringan</p>
            <p className="text-xl font-extrabold">{data.settings.wifiName || "-"}</p>
            <p className="mt-4 text-sm font-semibold text-[var(--dim)]">Password</p>
            <p className="text-xl font-extrabold">{data.settings.wifiPassword || "-"}</p>
          </div>
        </Sheet>
      )}
      {receipt && (
        <Sheet title="Pesanan terkirim!" onClose={() => setReceipt(null)}>
          {/* Struk kertas bergerigi, dicap kasir */}
          <div className="mx-auto max-w-sm -rotate-1">
            <div className="receipt-edge receipt-edge-top" aria-hidden />
            <div className="relative bg-white px-6 py-5 font-mono2 text-[#0A0A0B] ring-1 ring-[#D9DEE3]">
              <p className="text-center text-lg font-bold uppercase tracking-widest">{data.settings.cafeName}</p>
              <p className="text-center text-xs uppercase tracking-widest opacity-60">{data.settings.tagline}</p>
              <p className="my-3 border-t border-dashed border-[#0A0A0B]/40" />
              <p className="flex justify-between text-sm"><span>MEJA</span><b>{padTable(tableNo)}</b></p>
              <p className="flex justify-between text-sm"><span>KODE</span><b>{receipt.code}</b></p>
              <p className="my-3 border-t border-dashed border-[#0A0A0B]/40" />
              <ul className="space-y-1.5 text-sm">
                {receipt.lines.map((l) => (
                  <li key={l.key}>
                    <p className="flex justify-between gap-2">
                      <span>{l.qty}× {l.name}</span><span>{rupiah(l.unitPrice * l.qty)}</span>
                    </p>
                    {l.variant && <p className="pl-5 text-xs opacity-60">{l.variant}</p>}
                  </li>
                ))}
              </ul>
              <p className="my-3 border-t border-dashed border-[#0A0A0B]/40" />
              <p className="flex justify-between text-base font-bold"><span>TOTAL</span><span>{rupiah(receipt.total)}</span></p>
              <p className="mt-1 text-center text-xs opacity-60">Bayar di kasir · sebut kode atau nomor meja</p>
              <span className="stamp absolute -right-2 bottom-14 bg-[#FFFFFF]/80 px-3 py-1 text-xs font-extrabold uppercase text-[#0A0A0B]">
                Diterima
              </span>
            </div>
            <div className="receipt-edge receipt-edge-bottom" aria-hidden />
          </div>
          <p className="mt-5 text-center text-sm font-semibold text-[var(--dim)]">
            Kasir sudah menerima pesananmu. Pantau statusnya di tab Pesananku ya.
          </p>
          <button type="button" onClick={() => setReceipt(null)}
            className="mt-4 min-h-[52px] w-full bg-[var(--forest)] py-3.5 font-extrabold text-[var(--pale)]">Siap, ditunggu</button>
        </Sheet>
      )}
    </div>
  );
}

/* Perjalanan satu cangkir: biji -> sangrai -> seduh -> mejamu.
   Cangkir yang sama berangkat dari hero dan berjalan mengikuti scroll
   melintasi halaman yang mengalir normal, sampai mendarat di meja racik.
   Tanpa pin, tanpa track scroll tambahan, tanpa gate sebelum menu. */
const JOURNEY_CHAPTERS = [
  {
    label: "Biji",
    title: "Mulai dari biji pilihan.",
    body: "Biji kopi dari petani lokal kami sortir satu-satu. Yang bagus disimpan di Repo, siap jadi cerita di mejamu.",
  },
  {
    label: "Sangrai",
    title: "Disangrai sampai wangi.",
    body: "Api kecil, sabar, sampai cokelatnya pas. Di tahap ini dapur kami harumnya sampai ke parkiran.",
  },
  {
    label: "Seduh",
    title: "Diseduh pelan-pelan.",
    body: "Air panas dituang memutar, susu segar menyusul. Manisnya bisa kamu atur sendiri di menu.",
  },
  {
    label: "Mejamu",
    title: "Sampai di mejamu.",
    body: "Nah, cangkirnya sudah mendarat. Tinggal pilih menu di bawah, kami antar ke meja ini.",
  },
];

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function JourneyCup({ plain = false, served = false }: { plain?: boolean; served?: boolean }) {
  return (
    <svg viewBox="0 0 260 210" aria-hidden className="h-auto w-full drop-shadow-none">
      {/* uap */}
      <g data-part="steam" opacity={served ? 1 : 0} stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round">
        <path d="M96 44 q-8 -14 0 -26 q8 -12 0 -24" transform="translate(0 14)" />
        <path d="M130 44 q-8 -14 0 -26 q8 -12 0 -24" transform="translate(0 10)" />
        <path d="M164 44 q-8 -14 0 -26 q8 -12 0 -24" transform="translate(0 14)" />
      </g>
      {/* aliran seduh */}
      <g data-part="drip" opacity="0">
        <rect x="126" y="0" width="8" height="66" rx="4" fill="#0A0A0B" />
        <circle cx="130" cy="72" r="6" fill="#0A0A0B" />
      </g>
      {/* biji di sekeliling */}
      <g data-part="beans" fill="#17181A" opacity={plain ? 0 : 1}>
        {[
          [34, 158, 24], [58, 182, -18], [208, 166, 40], [228, 140, -30], [44, 118, 60], [222, 104, 12],
        ].map(([x, y, r], i) => (
          <g key={i} transform={`rotate(${r} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx="11" ry="15" />
            <path d={`M${(x ?? 0) - 4} ${(y ?? 0) - 11} Q${(x ?? 0) + 5} ${y} ${(x ?? 0) - 4} ${(y ?? 0) + 11}`}
              fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ))}
      </g>
      {/* api sangrai */}
      <g data-part="flames" opacity="0" fill="#8A929B">
        <path d="M84 196 q8 -26 16 0 q-8 8 -16 0Z" />
        <path d="M118 200 q10 -34 20 0 q-10 10 -20 0Z" fill="#DDE3E8" />
        <path d="M154 196 q8 -26 16 0 q-8 8 -16 0Z" />
      </g>
      {/* cangkir */}
      <ellipse cx="130" cy="192" rx="86" ry="12" fill="#0A0A0B" />
      <ellipse cx="130" cy="188" rx="86" ry="12" fill="#FFFFFF" stroke="#B8BDC4" strokeWidth="2" />
      <path d="M52 84 h156 l-14 78 a16 16 0 0 1 -16 13 h-96 a16 16 0 0 1 -16 -13 Z" fill="#FFFFFF" stroke="#3A3F44" strokeWidth="2.5" />
      <path d="M52 84 h156 l-4 24 H56 Z" fill="#0A0A0B" />
      <path d="M208 96 q44 4 38 34 q-5 28 -44 26" fill="none" stroke="#3A3F44" strokeWidth="11" />
      <ellipse cx="130" cy="84" rx="78" ry="13" fill="#101214" />
      <ellipse cx="130" cy="82" rx="52" ry="8" fill="#23272B" />
      <path d="M104 82 q26 -10 52 0 q-26 8 -52 0Z" fill="#EEF0F2" />
      <g transform="rotate(24 130 140)">
        <ellipse cx="130" cy="140" rx="13" ry="18" fill="#0A0A0B" />
        <path d="M125 126 Q136 140 125 154" fill="none" stroke="#B8BDC4" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* Bab perjalanan sebagai pita warna di aliran dokumen biasa: konten selalu
   bergerak 1:1 mengikuti scroll, tidak ada scene yang dipin. Bab keempat
   (Mejamu) adalah meja pendaratan di section racik tepat di bawah pita ini. */
const JOURNEY_BANDS = [
  { bg: "#0A0A0B", fg: "#FFFFFF", accent: "#B8BDC4" },
  { bg: "#23272B", fg: "#FFFFFF", accent: "#B8BDC4" },
  { bg: "#E8ECEF", fg: "#0A0A0B", accent: "#3A3F44" },
];

function JourneyBands() {
  return (
    <section aria-label="Perjalanan secangkir kopi: biji, sangrai, seduh">
      {JOURNEY_CHAPTERS.slice(0, 3).map((c, i) => {
        const band = JOURNEY_BANDS[i] ?? JOURNEY_BANDS[0];
        if (!band) return null;
        const flip = i % 2 === 1;
        return (
          <div key={c.label} className="border-t border-[#B8BDC4]/40 px-4 py-10 sm:px-10 sm:py-20"
            style={{ backgroundColor: band.bg, color: band.fg }}>
            <div className={`mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-start sm:gap-10 ${flip ? "sm:flex-row-reverse sm:text-right" : ""}`}>
              <span aria-hidden className="font-display shrink-0 text-5xl leading-none opacity-40 sm:text-8xl"
                style={{ color: band.accent }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className={`max-w-md ${flip ? "sm:ml-auto" : ""}`}>
                <p className="font-mono2 text-xs font-bold uppercase tracking-[0.24em] opacity-75">
                  {String(i + 1).padStart(2, "0")} / 04 — {c.label}
                </p>
                <h3 className="font-display mt-2 text-[32px] leading-[1.05] sm:text-5xl">{c.title}</h3>
                <p className="mt-3 font-medium leading-relaxed opacity-90">{c.body}</p>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* Satu cangkir yang sama berangkat dari meja hero, berjalan melintasi menu
   dan pita bab mengikuti posisi scroll, lalu mendarat di meja racik.
   Lapisan fixed tembus sentuh: ia tidak pernah menahan scroll, halaman di
   bawahnya selalu bergerak normal. Posisi diinterpolasi antara titik
   berangkat (hero) dan titik mendarat (racik) berdasarkan progres scroll,
   jadi gerakannya scrubbed dan bisa mundur. */
function TravellingCup({ onLandedChange }: { onLandedChange: (landed: boolean) => void }) {
  const cupRef = useRef<HTMLDivElement>(null);
  const landedRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    const parts = new Map<string, SVGGElement | null>();
    const apply = () => {
      const cup = cupRef.current;
      const start = document.getElementById("cup-start-anchor");
      const land = document.getElementById("cup-land-anchor");
      const root = document.getElementById("repo-root");
      if (!cup || !start || !land || !root) {
        if (cup) cup.style.opacity = "0";
        return;
      }
      const sr = start.getBoundingClientRect();
      const lr = land.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      const vh = window.innerHeight;
      /* Progres: 0 di puncak halaman, 1 saat meja racik mencapai tengah
         layar. Dihitung dari rect, jadi jalan di kontainer scroll apa pun. */
      const denom = lr.top - rr.top - vh * 0.5;
      const p = denom > 0 ? clamp01(-rr.top / denom) : 1;

      /* Di tengah perjalanan cangkir mengecil dan menepi ke kanan, jadi
         ia menemani scroll tanpa menutupi teks menu di HP. Di hero dan
         di meja racik ia kembali ke tengah dengan ukuran penuh. */
      const mid = Math.sin(Math.PI * p);
      const edge = Math.min(window.innerWidth * 0.24, 110) * mid;
      const sway = Math.sin(p * Math.PI * 2) * 14 * mid;
      const x = lerp(sr.left + sr.width / 2, lr.left + lr.width / 2, p) + edge + sway;
      const y = lerp(sr.top + sr.height / 2, lr.top + lr.height / 2, p) - mid * 16;
      const scale = (lerp(sr.width, lr.width, p) / 260) * (1 - 0.48 * mid);
      const rot = Math.sin(p * Math.PI * 2) * 3 * Math.sin(Math.PI * p);
      cup.style.transform =
        `translate(${(x - 130).toFixed(1)}px, ${(y - 105).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

      const landed = p >= 0.999;
      cup.style.opacity = landed ? "0" : "1";
      if (landed !== landedRef.current) {
        landedRef.current = landed;
        onLandedChange(landed);
      }

      const part = (name: string) => {
        if (!parts.has(name)) parts.set(name, cup.querySelector<SVGGElement>(`[data-part="${name}"]`));
        return parts.get(name) ?? null;
      };
      const beans = part("beans");
      if (beans) beans.style.opacity = String(1 - clamp01((p - 0.18) / 0.16));
      const flames = part("flames");
      if (flames) flames.style.opacity = String(clamp01((p - 0.3) / 0.1) * (1 - clamp01((p - 0.58) / 0.1)));
      const drip = part("drip");
      if (drip) drip.style.opacity = String(clamp01((p - 0.62) / 0.08) * (1 - clamp01((p - 0.86) / 0.08)));
      const steam = part("steam");
      if (steam) steam.style.opacity = String(clamp01((p - 0.88) / 0.1));
    };
    const loop = () => {
      apply();
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [onLandedChange]);

  return (
    <div ref={cupRef} aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-30 w-[260px] text-[#3A3F44] [filter:drop-shadow(0_12px_18px_rgba(10,10,11,0.28))]"
      style={{ opacity: 0, transform: "translate(-999px, -999px)", transformOrigin: "center" }}>
      <JourneyCup />
    </div>
  );
}

/* Racik kopimu: cangkir yang berjalan mendarat di panel meja, lalu gelas
   racikan di tengah, pilihan sebagai baris chip geser / tile sentuh,
   tiket harga perforasi selebar layar dengan tombol tambah penuh.
   Ketuk pilihan langsung mengubah gelas dan total tiket. */
function RacikKopimu({ data, onAdd, landingCupVisible }: {
  data: MenuData;
  onAdd: (line: CartLine) => void;
  landingCupVisible: boolean;
}) {
  const base = data.items.find((i) => i.imageKey === "kopi-susu" && i.available)
    ?? data.items.find((i) => i.category === "Kopi" && i.available);
  const [beans, setBeans] = useState("House blend");
  const [milk, setMilk] = useState("Susu segar");
  const [shot, setShot] = useState(1);
  const [sugar, setSugar] = useState("Normal");
  const [temp, setTemp] = useState("Dingin");
  if (!base) return null;

  const oatPrice = data.addons.find((a) => a.key === "oat-milk")?.price ?? 6000;
  const shotPrice = data.addons.find((a) => a.key === "extra-shot")?.price ?? 5000;
  const unitPrice = base.price + (milk === "Oat milk" ? oatPrice : 0) + (shot === 2 ? shotPrice : 0);
  const coffeePct = shot === 2 ? 46 : 32;
  const milkPct = milk === "Oat milk" ? 40 : 46;
  const foamPct = sugar === "Tanpa gula" ? 3 : sugar === "Less sugar" ? 5 : 8;

  const group = (
    label: string,
    options: { label: string; delta?: number }[],
    value: string,
    set: (v: string) => void,
  ) => (
    <div>
      <p className="font-mono2 text-xs font-bold uppercase tracking-[0.22em] text-[var(--choco)]">{label}</p>
      <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {options.map((opt) => (
          <button key={opt.label} type="button" aria-pressed={value === opt.label}
            aria-label={opt.delta ? `${opt.label}, tambah ${rupiah(opt.delta)}` : opt.label}
            onClick={() => set(opt.label)}
            className={`min-h-11 shrink-0 px-5 py-2.5 text-sm font-bold ring-1 ${
              value === opt.label ? "bg-[#0A0A0B] text-white ring-[#0A0A0B]" : "bg-white text-[#0A0A0B] ring-[#B8BDC4]"}`}>
            {opt.label}{opt.delta ? ` +${rupiah(opt.delta)}` : ""}
          </button>
        ))}
      </div>
    </div>
  );

  const mejamu = JOURNEY_CHAPTERS[3] ?? {
    label: "Mejamu",
    title: "Sampai di mejamu.",
    body: "Nah, cangkirnya sudah mendarat. Tinggal pilih menu di bawah, kami antar ke meja ini.",
  };

  const addRacikan = () => {
    const variant = `${temp} · ${sugar} · ${beans} · ${shot === 2 ? "Double shot" : "Single shot"} · ${milk}`;
    const addonKeys = [
      ...(milk === "Oat milk" ? ["oat-milk"] : []),
      ...(shot === 2 ? ["extra-shot"] : []),
    ];
    onAdd({
      key: `${base.id}|racik|${variant}`, menuItemId: base.id,
      name: `${base.name} (racikanmu)`, imageKey: base.imageKey,
      unitPrice, qty: 1, variant, addonKeys, note: "",
    });
  };

  return (
    <Reveal>
      <section className="overflow-hidden bg-[#EEF0F2] px-4 py-12 text-[#0A0A0B] sm:px-10 sm:py-20">
        <div className="mx-auto max-w-5xl">
          {/* Bab terakhir: meja pendaratan cangkir dari hero. Di HP teks
              di atas, cangkir besar di tengah bawahnya. */}
          <div className="relative mb-12 overflow-hidden border border-[#D9DEE3] bg-white px-5 py-8 text-[#0A0A0B] sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:gap-10 sm:px-8">
            <div className="max-w-md">
              <p className="font-mono2 text-xs font-bold uppercase tracking-[0.24em] opacity-75">
                04 / 04 — {mejamu.label}
              </p>
              <h3 className="font-display mt-2 text-[32px] leading-[1.05] sm:text-5xl">{mejamu.title}</h3>
              <p className="mt-3 font-medium leading-relaxed opacity-90">{mejamu.body}</p>
            </div>
            <figure aria-label="Meja tempat cangkir kopi mendarat setelah berjalan mengikuti scroll"
              className="relative mx-auto mt-6 w-[62vw] max-w-[240px] text-[#3A3F44] sm:mx-0 sm:mt-0 sm:w-[240px] sm:max-w-none">
              <div id="cup-land-anchor" className="relative aspect-[260/210] w-full">
                <div className="transition-opacity duration-200"
                  style={{ opacity: landingCupVisible ? 1 : 0 }}>
                  <JourneyCup plain served />
                </div>
              </div>
              <div aria-hidden className="relative -mt-2 h-[3px] w-[112%] -translate-x-[6%] bg-[#0A0A0B]" />
              <div aria-hidden className="flex justify-between px-6">
                <div className="h-10 w-3 bg-[#3A3F44]" />
                <div className="h-10 w-3 bg-[#3A3F44]" />
              </div>
            </figure>
          </div>

          <div className="grid gap-9 lg:grid-cols-2 lg:gap-x-16">
            <div>
              <p className="font-mono2 text-xs font-bold uppercase tracking-[0.24em] text-[var(--choco)]">
                Racik sendiri — sesuai seleramu
              </p>
              <h3 className="font-display mt-2 text-[44px] leading-[0.98] sm:text-7xl lg:text-8xl">
                Racik <span className="italic-display">kopimu</span> sendiri.
              </h3>
              <p className="mt-4 max-w-sm font-medium leading-relaxed text-[#3A3F44]">
                Basisnya {base.name}. Ketuk biji, susu, shot, dan gulanya — gelasnya berubah
                mengikuti racikanmu, harga di tiket ikut menyesuaikan.
              </p>
            </div>

            {/* Gelas racikan: di HP tepat di bawah judul, di tengah */}
            <div className="relative flex flex-col items-center lg:row-span-2 lg:justify-center">
              {temp === "Panas" && (
                <div aria-hidden className="mb-1 flex gap-5 text-[#3A3F44]">
                  {[0, 1, 2].map((n) => (
                    <span key={n} className="steam italic-display text-2xl" style={{ animationDelay: `${n * 0.7}s` }}>~</span>
                  ))}
                </div>
              )}
              <div aria-hidden className="relative h-64 w-40 overflow-hidden rounded-b-[3rem] rounded-t-lg border-4 border-[#0A0A0B]/70 sm:h-80 sm:w-52">
                <div className="glass-layer absolute bottom-0 left-0 right-0"
                  style={{ height: `${milkPct}%`, backgroundColor: milk === "Oat milk" ? "#C9D2DA" : "#FFFFFF" }} />
                <div className="glass-layer absolute left-0 right-0"
                  style={{ bottom: `${milkPct}%`, height: `${coffeePct}%`, backgroundColor: beans === "Single origin" ? "#454B52" : "#101214" }} />
                <div className="glass-layer absolute left-0 right-0 top-0"
                  style={{ height: `${foamPct}%`, backgroundColor: "#B8BDC4" }} />
                {temp === "Dingin" && (
                  <>
                    <span className="absolute left-5 top-10 h-11 w-11 rotate-12 rounded-lg bg-white/80" />
                    <span className="absolute right-6 top-24 h-9 w-9 -rotate-12 rounded-lg bg-white/70" />
                    <span className="absolute bottom-16 left-10 h-8 w-8 rotate-45 rounded-md bg-white/60" />
                  </>
                )}
              </div>
              <p className="mt-5 text-center text-xs font-bold uppercase leading-relaxed tracking-[0.18em] text-[#3A3F44]">
                {beans} · {milk} · {shot === 2 ? "Double" : "Single"} shot · {temp} · {sugar}
              </p>
              <p aria-live="polite" className="font-display mt-1 text-5xl text-[#0A0A0B]">{rupiah(unitPrice)}</p>
            </div>

            <div className="space-y-5">
              {group("Biji kopi", [{ label: "House blend" }, { label: "Single origin" }], beans, setBeans)}
              {group("Susu", [{ label: "Susu segar" }, { label: "Oat milk", delta: oatPrice }], milk, setMilk)}
              {group("Suhu", [{ label: "Dingin" }, { label: "Panas" }], temp, setTemp)}
              {group("Level gula", [{ label: "Normal" }, { label: "Less sugar" }, { label: "Tanpa gula" }], sugar, setSugar)}
              <div>
                <p className="font-mono2 text-xs font-bold uppercase tracking-[0.22em] text-[var(--choco)]">Espresso</p>
                <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                  {[1, 2].map((n) => (
                    <button key={n} type="button" aria-pressed={shot === n} onClick={() => setShot(n)}
                      aria-label={n === 1 ? "Single shot" : `Double shot, tambah ${rupiah(shotPrice)}`}
                      className={`min-h-11 shrink-0 px-5 py-2.5 text-sm font-bold ring-1 ${
                        shot === n ? "bg-[#0A0A0B] text-white ring-[#0A0A0B]" : "bg-white text-[#0A0A0B] ring-[#B8BDC4]"}`}>
                      {n === 1 ? "Single shot" : `Double shot +${rupiah(shotPrice)}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tiket harga perforasi, tombol tambah selebar tiket */}
            <div className="lg:col-span-2">
              <div className="receipt-edge receipt-edge-top" aria-hidden />
              <div className="bg-white px-5 py-5 font-mono2 text-[#0A0A0B] ring-1 ring-[#D9DEE3] sm:px-6">
                <p className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{base.name}</span><span>{rupiah(base.price)}</span>
                </p>
                {milk === "Oat milk" && (
                  <p className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                    <span>+ Oat milk</span><span>{rupiah(oatPrice)}</span>
                  </p>
                )}
                {shot === 2 && (
                  <p className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                    <span>+ Extra shot espresso</span><span>{rupiah(shotPrice)}</span>
                  </p>
                )}
                <p className="mt-2 text-xs uppercase tracking-widest opacity-60">
                  {beans} · {temp} · {sugar}
                </p>
                <p className="my-3 border-t border-dashed border-[#0A0A0B]/40" />
                <p aria-live="polite" className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-bold uppercase tracking-widest">Total racikan</span>
                  <span className="font-display text-4xl leading-none">{rupiah(unitPrice)}</span>
                </p>
                <button type="button" onClick={addRacikan}
                  className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 bg-[#0A0A0B] px-6 py-3.5 font-sans font-bold text-white">
                  <Plus size={18} /> Masukkan racikanku
                </button>
              </div>
              <div className="receipt-edge receipt-edge-bottom" aria-hidden />
            </div>
          </div>
        </div>
      </section>
    </Reveal>
  );
}

function OrderStatusCard({ order }: { order: Order }) {
  const steps: OrderStatus[] = ["baru", "diproses", "siap", "selesai"];
  const stepIndex = steps.indexOf(order.status);
  return (
    <article className="mx-auto max-w-xl">
      <div className="receipt-edge receipt-edge-top" aria-hidden />
      <div className="relative bg-white p-5 font-mono2 text-[#0A0A0B] ring-1 ring-[#D9DEE3]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold uppercase tracking-wide">{order.code} · Meja {padTable(order.tableNo)}</h3>
        <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${
          order.status === "batal" ? "bg-red-100 text-red-700" :
          order.status === "selesai" ? "bg-[#EEF0F2]" : "bg-[#B8BDC4] text-[#0A0A0B]"}`}>
          {STATUS_LABEL[order.status]}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-1 text-sm opacity-60">
        <Clock size={14} /> {timeLabel(order.createdAt)} · {minutesAgo(order.createdAt)}
      </p>
      {order.status !== "batal" && (
        <ol className="mt-3 flex items-center gap-1" aria-label={`Status: ${STATUS_LABEL[order.status]}`}>
          {steps.map((s, i) => (
            <li key={s} className="flex flex-1 flex-col items-center gap-1">
              <span className={`h-1.5 w-full rounded-full ${i <= stepIndex ? "bg-[#0A0A0B]" : "bg-[#EEF0F2]"}`} />
              <span className={`text-center text-[10px] font-bold leading-tight ${i <= stepIndex ? "" : "opacity-60"}`}>
                {STATUS_LABEL[s]}
              </span>
            </li>
          ))}
        </ol>
      )}
      <ul className="mt-3 space-y-1 text-sm">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-2">
            <span><b>{i.qty}×</b> {i.name}{i.variant ? <span className="opacity-60"> ({i.variant})</span> : null}
              {i.note ? <span className="block opacity-60">Catatan: {i.note}</span> : null}</span>
            <span className="shrink-0 font-semibold">{rupiah(i.unitPrice * i.qty)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between border-t border-dashed border-[#0A0A0B]/40 pt-3 font-bold">
        <span>TOTAL (BAYAR DI KASIR)</span><span>{rupiah(order.total)}</span>
      </p>
      </div>
      <div className="receipt-edge receipt-edge-bottom" aria-hidden />
    </article>
  );
}

function ItemDetailSheet(props: {
  item: MenuItem;
  addons: Addon[];
  onClose: () => void;
  onAdd: (line: CartLine) => void;
}) {
  const { item } = props;
  const groups = variantGroups(item.category);
  const [choices, setChoices] = useState<string[]>(groups.map((g) => g.options[0] ?? ""));
  const [addonKeys, setAddonKeys] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const relevantAddons = props.addons.filter((a) => a.categories.includes(item.category));
  const unitPrice = item.price + relevantAddons.filter((a) => addonKeys.includes(a.key)).reduce((s, a) => s + a.price, 0);

  return (
    <Sheet title={item.name} onClose={props.onClose}>
      {item.imageKey && IMAGES[item.imageKey] && (
        <img src={IMAGES[item.imageKey]} alt={item.name} className="-mx-5 aspect-[4/3] w-[calc(100%+2.5rem)] max-w-none object-cover" />
      )}
      <p className="mt-3 font-semibold text-[var(--dim)]">{item.description}</p>
      <p className="mt-1 text-lg font-extrabold text-[var(--accent)]">{rupiah(item.price)}</p>

      {groups.map((group, gi) => (
        <div key={group.label} className="mt-4">
          <h3 className="font-extrabold">{group.label}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {group.options.map((opt) => (
              <Chip key={opt} active={choices[gi] === opt}
                onClick={() => setChoices((prev) => prev.map((c, i) => (i === gi ? opt : c)))}>
                {opt}
              </Chip>
            ))}
          </div>
        </div>
      ))}

      {relevantAddons.length > 0 && (
        <div className="mt-4">
          <h3 className="font-extrabold">Tambahan</h3>
          <div className="mt-2 space-y-2">
            {relevantAddons.map((addon) => {
              const active = addonKeys.includes(addon.key);
              return (
                <button key={addon.key} type="button" aria-pressed={active}
                  onClick={() => setAddonKeys((prev) => active ? prev.filter((k) => k !== addon.key) : [...prev, addon.key])}
                  className={`flex min-h-[52px] w-full items-center justify-between px-4 py-3 font-bold ring-1 ${
                    active ? "bg-[var(--green)] text-[var(--on-green)] ring-[var(--green)]" : "bg-[var(--surface)] ring-[var(--border)]"}`}>
                  <span className="flex items-center gap-2">{active && <Check size={16} />}{addon.label}</span>
                  <span>+{rupiah(addon.price)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <label className="mt-4 block">
        <span className="font-extrabold">Catatan (opsional)</span>
        <input {...FIELDS.placeOrder.items.note} aria-label="Catatan untuk menu ini" placeholder="Contoh: jangan pakai bawang"
          value={note} onChange={(e) => setNote(e.target.value)}
          className="mt-2 min-h-[52px] w-full bg-[var(--surface)] px-4 py-3 text-base font-semibold ring-1 ring-[var(--border)] outline-none" />
      </label>

      <div className="mt-5 flex items-stretch gap-3">
        <div className="flex items-center gap-1 bg-[var(--butter-soft)] p-1">
          <button type="button" aria-label="Kurangi jumlah" onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="flex h-11 w-11 items-center justify-center bg-[var(--surface)]"><Minus size={18} /></button>
          <span className="w-8 text-center text-lg font-extrabold" aria-label={`Jumlah ${qty}`}>{qty}</span>
          <button type="button" aria-label="Tambah jumlah" onClick={() => setQty((q) => Math.min(50, q + 1))}
            className="flex h-11 w-11 items-center justify-center bg-[var(--surface)]"><Plus size={18} /></button>
        </div>
        <button type="button"
          onClick={() => {
            const variant = choices.filter(Boolean).join(" · ");
            props.onAdd({
              key: `${item.id}|${variant}|${[...addonKeys].sort().join(",")}|${note.trim()}`,
              menuItemId: item.id, name: item.name, imageKey: item.imageKey,
              unitPrice, qty, variant, addonKeys, note: note.trim(),
            });
          }}
          className="min-h-[52px] flex-1 bg-[var(--accent)] px-3 py-3.5 font-extrabold text-[var(--on-accent)]">
          Tambah · {rupiah(unitPrice * qty)}
        </button>
      </div>
    </Sheet>
  );
}

function CartSheet(props: {
  cart: CartLine[];
  setCart: (c: CartLine[]) => void;
  tableNo: number;
  onClose: () => void;
  onSuccess: (code: string, token: string) => void;
  showToast: (m: string) => void;
  invalidateAll: () => void;
}) {
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const total = props.cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);

  const place = useMutation({
    mutationFn: () =>
      api.placeOrder({
        tableNo: props.tableNo,
        customerName: customerName.trim(),
        note: note.trim(),
        items: props.cart.map((l) => ({
          menuItemId: l.menuItemId, qty: l.qty, variant: l.variant,
          addonKeys: l.addonKeys, note: l.note,
        })),
      }),
    onSuccess: (r) => props.onSuccess(r.code, r.token),
    onError: (e) => setError(e instanceof Error ? e.message : "Pesanan gagal terkirim, coba lagi ya."),
    onSettled: props.invalidateAll,
  });

  const setQty = (key: string, qty: number) =>
    props.setCart(qty <= 0 ? props.cart.filter((l) => l.key !== key)
      : props.cart.map((l) => (l.key === key ? { ...l, qty } : l)));

  return (
    <Sheet title={`Keranjang · Meja ${padTable(props.tableNo)}`} onClose={props.onClose}>
      {props.cart.length === 0 && <p className="py-8 text-center font-semibold text-[var(--dim)]">Keranjang masih kosong.</p>}
      <ul className="space-y-3">
        {props.cart.map((line) => (
          <li key={line.key} className="flex gap-3 bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            {line.imageKey && IMAGES[line.imageKey] ? (
              <img src={IMAGES[line.imageKey]} alt={line.name} className="h-16 w-16 shrink-0 object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center bg-[var(--butter-soft)] text-xl font-extrabold">{line.name.charAt(0)}</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-extrabold leading-snug">{line.name}</p>
              {line.variant && <p className="text-sm text-[var(--dim)]">{line.variant}</p>}
              {line.note && <p className="text-sm text-[var(--dim)]">Catatan: {line.note}</p>}
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-1 bg-[var(--butter-soft)] p-0.5">
                  <button type="button" aria-label={`Kurangi ${line.name}`} onClick={() => setQty(line.key, line.qty - 1)}
                    className="flex h-11 w-11 items-center justify-center bg-[var(--surface)]"><Minus size={16} /></button>
                  <span className="w-7 text-center font-extrabold">{line.qty}</span>
                  <button type="button" aria-label={`Tambah ${line.name}`} onClick={() => setQty(line.key, line.qty + 1)}
                    className="flex h-11 w-11 items-center justify-center bg-[var(--surface)]"><Plus size={16} /></button>
                </div>
                <span className="font-extrabold">{rupiah(line.unitPrice * line.qty)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {props.cart.length > 0 && (
        <>
          <label className="mt-4 block">
            <span className="font-extrabold">Nama kamu (opsional)</span>
            <input {...FIELDS.placeOrder.customerName} aria-label="Nama kamu"
              placeholder="Biar pelayan gampang manggil"
              value={customerName} onChange={(e) => setCustomerName(e.target.value)}
              className="mt-2 min-h-[52px] w-full bg-[var(--surface)] px-4 py-3 text-base font-semibold ring-1 ring-[var(--border)] outline-none" />
          </label>
          <label className="mt-3 block">
            <span className="font-extrabold">Catatan pesanan (opsional)</span>
            <input {...FIELDS.placeOrder.note} aria-label="Catatan pesanan"
              placeholder="Contoh: yang dingin keluar duluan ya"
              value={note} onChange={(e) => setNote(e.target.value)}
              className="mt-2 min-h-[52px] w-full bg-[var(--surface)] px-4 py-3 text-base font-semibold ring-1 ring-[var(--border)] outline-none" />
          </label>
          <p className="mt-4 flex justify-between text-lg font-extrabold">
            <span>Total</span><span>{rupiah(total)}</span>
          </p>
          <p className="text-sm font-semibold text-[var(--dim)]">Bayar di kasir setelah makan, sebut kode pesanan atau nomor meja.</p>
          {error && <p role="alert" className="mt-3 bg-red-100 px-4 py-3 font-bold text-red-800">{error}</p>}
          <button type="button" disabled={place.isPending} onClick={() => { setError(""); place.mutate(); }}
            className="mt-4 min-h-[56px] w-full bg-[var(--accent)] py-4 text-lg font-extrabold text-[var(--on-accent)] disabled:opacity-60">
            {place.isPending ? "Mengirim ke kasir…" : "Pesan sekarang"}
          </button>
        </>
      )}
    </Sheet>
  );
}

type AdminData = ApiResponse<typeof api, "adminState">;

function AdminView(props: {
  data: MenuData;
  admin: AdminData | undefined;
  adminPending: boolean;
  adminError: string | null;
  showToast: (m: string) => void;
  invalidateAll: () => void;
  simulateScan: (tableNo: number) => void;
}) {
  const [tab, setTab] = useState<"pesanan" | "menu" | "meja" | "laporan" | "pengaturan">("pesanan");
  const orders = props.admin?.orders ?? [];
  const newCount = orders.filter((o) => o.status === "baru").length;
  const serviceNew = (props.admin?.serviceRequests ?? []).filter((r) => r.status === "baru").length;

  // Bunyi notifikasi saat pesanan baru masuk
  const prevNew = useRef<number | null>(null);
  useEffect(() => {
    if (prevNew.current !== null && newCount > prevNew.current) {
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.12;
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } catch { /* audio tidak tersedia */ }
      props.showToast("Ada pesanan baru masuk!");
    }
    prevNew.current = newCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newCount]);

  const tabs = [
    { key: "pesanan" as const, label: `Pesanan${newCount + serviceNew > 0 ? ` (${newCount + serviceNew})` : ""}`, icon: <ReceiptText size={16} /> },
    { key: "menu" as const, label: "Menu", icon: <LayoutGrid size={16} /> },
    { key: "meja" as const, label: "Meja & QR", icon: <QrCode size={16} /> },
    { key: "laporan" as const, label: "Laporan", icon: <BarChart3 size={16} /> },
    { key: "pengaturan" as const, label: "Pengaturan", icon: <Settings size={16} /> },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4">
      <p className="pt-4 text-sm font-semibold text-[var(--dim)]">
        Dashboard kasir &amp; admin — pesanan dari meja pelanggan masuk ke sini otomatis.
      </p>
      <div className="no-scrollbar sticky top-[65px] z-20 -mx-4 flex gap-2 overflow-x-auto border-b border-[var(--border)] bg-[var(--bg)] px-4 py-3">
        {tabs.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} aria-pressed={tab === t.key}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 px-4 py-2.5 text-sm font-bold ${
              tab === t.key ? "bg-[var(--green)] text-[var(--on-green)]" : "bg-[var(--butter-soft)]"}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {props.adminError && (
        <p role="alert" className="mt-3 bg-[var(--butter)] px-4 py-3 font-bold text-[var(--green)]">
          {props.adminError} Tampilan pelanggan tetap bisa dipakai untuk pesan dari meja.
        </p>
      )}
      {tab === "pesanan" && (
        props.adminPending && !props.admin
          ? <p className="py-14 text-center font-semibold text-[var(--dim)]">Memuat pesanan…</p>
          : <AdminOrders admin={props.admin} showToast={props.showToast} invalidateAll={props.invalidateAll} />
      )}
      {tab === "menu" && <AdminMenu data={props.data} showToast={props.showToast} invalidateAll={props.invalidateAll} />}
      {tab === "meja" && <AdminTables data={props.data} simulateScan={props.simulateScan} />}
      {tab === "laporan" && <AdminReport orders={orders} />}
      {tab === "pengaturan" && <AdminSettings data={props.data} showToast={props.showToast} invalidateAll={props.invalidateAll} />}
    </div>
  );
}

function AdminOrders(props: {
  admin: AdminData | undefined;
  showToast: (m: string) => void;
  invalidateAll: () => void;
}) {
  const [filter, setFilter] = useState<"aktif" | "semua" | OrderStatus>("aktif");
  const orders = props.admin?.orders ?? [];
  const requests = (props.admin?.serviceRequests ?? []).filter((r) => r.status === "baru");

  const setStatus = useMutation({
    mutationFn: (args: { id: number; status: OrderStatus }) => api.updateOrderStatus(args),
    onSuccess: (_r, args) => props.showToast(`Pesanan: ${STATUS_LABEL[args.status]}.`),
    onError: () => props.showToast("Gagal mengubah status."),
    onSettled: props.invalidateAll,
  });
  const resolve = useMutation({
    mutationFn: (id: number) => api.resolveServiceRequest({ id }),
    onSuccess: () => props.showToast("Panggilan meja selesai ditangani."),
    onError: () => props.showToast("Gagal menandai selesai."),
    onSettled: props.invalidateAll,
  });

  const counts = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const visible = orders.filter((o) =>
    filter === "semua" ? true :
    filter === "aktif" ? o.status !== "selesai" && o.status !== "batal" :
    o.status === filter);

  return (
    <div className="pb-4">
      {requests.length > 0 && (
        <div className="space-y-2">
          {requests.map((r) => (
            <div key={r.id} className="flex flex-col gap-3 bg-[var(--butter)] px-4 py-3 text-[var(--green)] sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 font-extrabold">
                {r.kind === "panggil" ? <BellRing size={20} /> : <ReceiptText size={20} />}
                Meja {padTable(r.tableNo)} {r.kind === "panggil" ? "memanggil pelayan" : "minta bill"}
                <span className="text-sm font-semibold opacity-75">{minutesAgo(r.createdAt)}</span>
              </p>
              <button type="button" disabled={resolve.isPending} onClick={() => resolve.mutate(r.id)}
                className="min-h-11 shrink-0 bg-[var(--green)] px-4 py-2.5 text-sm font-extrabold text-[var(--on-green)]">
                Sudah ditangani
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={filter === "aktif"} onClick={() => setFilter("aktif")}>Aktif</Chip>
        {(["baru", "diproses", "siap", "selesai", "batal"] as OrderStatus[]).map((s) => (
          <Chip key={s} active={filter === s} onClick={() => setFilter(s)}>
            {STATUS_LABEL[s]} ({counts(s)})
          </Chip>
        ))}
        <Chip active={filter === "semua"} onClick={() => setFilter("semua")}>Semua</Chip>
      </div>

      {visible.length === 0 && (
        <div className="mt-4 bg-[var(--surface)] p-8 text-center ring-1 ring-[var(--border)]">
          <ReceiptText className="mx-auto text-[var(--dim)]" size={36} />
          <p className="mt-2 font-extrabold">Tidak ada pesanan di filter ini.</p>
          <p className="text-sm text-[var(--dim)]">
            Coba buat pesanan dari tampilan Pelanggan, nanti muncul di sini otomatis.
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {visible.map((order) => {
          const next = NEXT_STATUS[order.status];
          return (
            <article key={order.id} className={`bg-[var(--surface)] p-4 ring-1 ${order.status === "baru" ? "ring-2 ring-[var(--accent)]" : "ring-[var(--border)]"}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-2xl font-semibold leading-none">Meja {padTable(order.tableNo)}</p>
                  <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
                    {order.code}{order.customerName ? ` · ${order.customerName}` : ""} · {timeLabel(order.createdAt)} ({minutesAgo(order.createdAt)})
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                  order.status === "baru" ? "bg-[var(--accent)] text-[var(--on-accent)]" :
                  order.status === "batal" ? "bg-red-100 text-red-700" :
                  order.status === "selesai" ? "bg-[var(--butter-soft)]" : "bg-[var(--butter)] text-[var(--green)]"}`}>
                  {STATUS_LABEL[order.status]}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {order.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span><b>{i.qty}×</b> {i.name}
                      {i.variant ? <span className="block text-[var(--dim)]">{i.variant}</span> : null}
                      {i.note ? <span className="block font-semibold text-[var(--accent)]">Catatan: {i.note}</span> : null}
                    </span>
                    <span className="shrink-0 font-semibold">{rupiah(i.unitPrice * i.qty)}</span>
                  </li>
                ))}
              </ul>
              {order.note && <p className="mt-2 bg-[var(--butter-soft)] px-3 py-2 text-sm font-semibold">Catatan: {order.note}</p>}
              <p className="mt-3 flex justify-between border-t border-[var(--border)] pt-3 font-extrabold">
                <span>Total</span><span>{rupiah(order.total)}</span>
              </p>
              {next && (
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={setStatus.isPending}
                    onClick={() => setStatus.mutate({ id: order.id, status: next })}
                    className="min-h-12 flex-1 bg-[var(--accent)] px-3 py-3 font-extrabold text-[var(--on-accent)] disabled:opacity-60">
                    {NEXT_LABEL[order.status]}
                  </button>
                  <button type="button" disabled={setStatus.isPending}
                    onClick={() => setStatus.mutate({ id: order.id, status: "batal" })}
                    aria-label={`Batalkan pesanan ${order.code}`}
                    className="min-h-12 bg-[var(--butter-soft)] px-4 font-extrabold">
                    Batalkan
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function AdminMenu(props: { data: MenuData; showToast: (m: string) => void; invalidateAll: () => void }) {
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const toggleAvailable = useMutation({
    mutationFn: (item: MenuItem) =>
      api.upsertMenuItem({
        id: item.id, name: item.name, category: item.category, description: item.description,
        price: item.price, available: !item.available, bestSeller: item.bestSeller,
      }),
    onSuccess: (_r, item) => props.showToast(item.available ? `${item.name} ditandai habis.` : `${item.name} tersedia lagi.`),
    onError: () => props.showToast("Gagal mengubah ketersediaan."),
    onSettled: props.invalidateAll,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteMenuItem({ id }),
    onSuccess: () => { setConfirmDelete(null); props.showToast("Menu dihapus."); },
    onError: () => props.showToast("Gagal menghapus menu."),
    onSettled: props.invalidateAll,
  });

  return (
    <div className="pb-4">
      <button type="button" onClick={() => setEditing("new")}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 bg-[var(--accent)] py-3.5 font-extrabold text-[var(--on-accent)]">
        <Plus size={20} /> Tambah menu baru
      </button>
      <ul className="mt-4 space-y-2">
        {props.data.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            {item.imageKey && IMAGES[item.imageKey] ? (
              <img src={IMAGES[item.imageKey]} alt={item.name} className="h-14 w-14 shrink-0 object-cover" />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center bg-[var(--butter-soft)] text-lg font-extrabold">{item.name.charAt(0)}</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{item.name}</p>
              <p className="text-sm text-[var(--dim)]">{item.category} · {rupiah(item.price)}{item.bestSeller ? " · Terlaris" : ""}</p>
              <button type="button" disabled={toggleAvailable.isPending} onClick={() => toggleAvailable.mutate(item)}
                aria-pressed={item.available}
                className={`mt-1.5 min-h-11 px-3 py-2 text-left text-xs font-extrabold leading-snug ${item.available ? "bg-[var(--green)] text-[var(--on-green)]" : "bg-red-100 text-red-700"}`}>
                {item.available ? "Tersedia — ketuk untuk tandai habis" : "Habis — ketuk untuk sediakan lagi"}
              </button>
            </div>
            <button type="button" onClick={() => setEditing(item)} aria-label={`Ubah ${item.name}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--butter-soft)]">
              <Pencil size={17} />
            </button>
            {confirmDelete === item.id ? (
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(item.id)}
                className="min-h-11 shrink-0 bg-red-700 px-3 py-2.5 text-sm font-extrabold text-white">
                Yakin hapus?
              </button>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(item.id)} aria-label={`Hapus ${item.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--butter-soft)] text-red-700">
                <Trash2 size={17} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <MenuFormSheet item={editing === "new" ? null : editing}
          categories={Array.from(new Set(props.data.items.map((i) => i.category)))}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); props.showToast("Menu tersimpan."); }}
          invalidateAll={props.invalidateAll} />
      )}
    </div>
  );
}

function MenuFormSheet(props: {
  item: MenuItem | null;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
  invalidateAll: () => void;
}) {
  const [name, setName] = useState(props.item?.name ?? "");
  const [category, setCategory] = useState(props.item?.category ?? "Kopi");
  const [description, setDescription] = useState(props.item?.description ?? "");
  const [price, setPrice] = useState(String(props.item?.price ?? ""));
  const [bestSeller, setBestSeller] = useState(props.item?.bestSeller ?? false);
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: () =>
      api.upsertMenuItem({
        id: props.item?.id, name: name.trim(), category: category.trim(),
        description: description.trim(), price: parseInt(price, 10) || 0,
        available: props.item?.available ?? true, bestSeller,
      }),
    onSuccess: props.onSaved,
    onError: (e) => setError(e instanceof Error ? e.message : "Gagal menyimpan menu."),
    onSettled: props.invalidateAll,
  });

  const submit = () => {
    if (!name.trim()) { setError("Nama menu wajib diisi."); return; }
    if (!category.trim()) { setError("Kategori wajib diisi."); return; }
    if (!price || parseInt(price, 10) < 0) { setError("Harga wajib diisi angka."); return; }
    setError("");
    save.mutate();
  };

  const inputCls = "mt-2 min-h-[52px] w-full bg-[var(--surface)] px-4 py-3 text-base font-semibold ring-1 ring-[var(--border)] outline-none";
  return (
    <Sheet title={props.item ? `Ubah ${props.item.name}` : "Menu baru"} onClose={props.onClose}>
      <label className="block"><span className="font-extrabold">Nama menu</span>
        <input {...FIELDS.upsertMenuItem.name} aria-label="Nama menu" value={name}
          onChange={(e) => setName(e.target.value)} placeholder="Contoh: Es Kopi Susu" className={inputCls} />
      </label>
      <label className="mt-3 block"><span className="font-extrabold">Kategori</span>
        <input {...FIELDS.upsertMenuItem.category} aria-label="Kategori" value={category}
          onChange={(e) => setCategory(e.target.value)} list="kategori-menu" className={inputCls} />
        <datalist id="kategori-menu">
          {props.categories.map((c) => <option key={c} value={c} />)}
        </datalist>
      </label>
      <label className="mt-3 block"><span className="font-extrabold">Harga (Rp)</span>
        <input {...FIELDS.upsertMenuItem.price} aria-label="Harga dalam rupiah" value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ""))} placeholder="18000" className={inputCls} />
      </label>
      <label className="mt-3 block"><span className="font-extrabold">Deskripsi</span>
        <input {...FIELDS.upsertMenuItem.description} aria-label="Deskripsi menu" value={description}
          onChange={(e) => setDescription(e.target.value)} placeholder="Bikin pelanggan ngiler dalam satu kalimat" className={inputCls} />
      </label>
      <button type="button" aria-pressed={bestSeller} onClick={() => setBestSeller((b) => !b)}
        className={`mt-4 flex min-h-[52px] w-full items-center justify-between px-4 py-3 font-bold ring-1 ${
          bestSeller ? "bg-[var(--butter)] text-[var(--green)] ring-[var(--butter)]" : "bg-[var(--surface)] ring-[var(--border)]"}`}>
        <span className="flex items-center gap-2"><Flame size={17} /> Tandai sebagai terlaris</span>
        {bestSeller && <Check size={17} />}
      </button>
      {error && <p role="alert" className="mt-3 bg-red-100 px-4 py-3 font-bold text-red-800">{error}</p>}
      <button type="button" disabled={save.isPending} onClick={submit}
        className="mt-4 min-h-[52px] w-full bg-[var(--accent)] py-3.5 font-extrabold text-[var(--on-accent)] disabled:opacity-60">
        {save.isPending ? "Menyimpan…" : "Simpan menu"}
      </button>
    </Sheet>
  );
}

function AdminTables(props: { data: MenuData; simulateScan: (n: number) => void }) {
  const [qrUrls, setQrUrls] = useState<Record<number, string>>({});
  const count = props.data.settings.tableCount;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const entries: Record<number, string> = {};
      for (let n = 1; n <= count; n++) {
        entries[n] = await QRCode.toDataURL(`MEJA-${padTable(n)}`, {
          width: 480, margin: 2, color: { dark: "#0A0A0B", light: "#FFFFFF" },
        });
      }
      if (!cancelled) setQrUrls(entries);
    })();
    return () => { cancelled = true; };
  }, [count]);

  return (
    <div className="pb-4">
      <p className="font-semibold text-[var(--dim)]">
        Cetak QR ini dan tempel di tiap meja. Di demo, QR berisi kode meja; ketuk kartu meja untuk
        mensimulasikan pelanggan yang baru scan. Di versi jualan, QR mengarah ke link menu cafe-nya.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
          <div key={n} className="bg-[#FFFFFF] p-4 text-center text-[#0A0A0B] ring-1 ring-[var(--border)]">
            <BeanMark className="mx-auto h-14 w-14" />
            <p className="font-display mt-2 text-lg font-semibold">{props.data.settings.cafeName}</p>
            <p className="text-sm font-semibold opacity-70">Scan untuk pesan</p>
            {qrUrls[n]
              ? <img src={qrUrls[n]} alt={`QR code meja ${padTable(n)}`} className="mx-auto mt-2 w-full max-w-36" />
              : <p className="py-10 font-semibold">Membuat QR…</p>}
            <p className="font-display text-2xl font-semibold">Meja {padTable(n)}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => props.simulateScan(n)}
                className="min-h-11 flex-1 bg-[#0A0A0B] px-2 py-2.5 text-sm font-bold text-[#FFFFFF]">
                Simulasi scan
              </button>
              {qrUrls[n] && (
                <a href={qrUrls[n]} download={`qr-meja-${padTable(n)}.png`}
                  aria-label={`Unduh QR meja ${padTable(n)}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#EEF0F2] text-[#0A0A0B]">
                  <Download size={17} />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminReport({ orders }: { orders: Order[] }) {
  const today = new Date().toDateString();
  const todayOrders = orders.filter((o) => new Date(o.createdAt).toDateString() === today && o.status !== "batal");
  const revenue = todayOrders.reduce((s, o) => s + o.total, 0);
  const itemCount = todayOrders.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);

  const best = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (o.status === "batal") continue;
      for (const i of o.items) map.set(i.name, (map.get(i.name) ?? 0) + i.qty);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [orders]);

  const hours = useMemo(() => {
    const arr = Array.from({ length: 15 }, (_, i) => ({ hour: i + 8, count: 0 }));
    for (const o of orders) {
      if (o.status === "batal") continue;
      const h = new Date(o.createdAt).getHours();
      const slot = arr.find((a) => a.hour === h);
      if (slot) slot.count += 1;
    }
    return arr;
  }, [orders]);
  const maxHour = Math.max(1, ...hours.map((h) => h.count));
  const maxBest = Math.max(1, ...best.map((b) => b[1]));

  return (
    <div className="pb-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="col-span-2 bg-[var(--green)] p-4 text-[var(--on-green)] sm:col-span-1">
          <p className="text-sm font-semibold opacity-80">Penjualan hari ini</p>
          <p className="mt-1 text-xl font-extrabold sm:text-2xl">{rupiah(revenue)}</p>
        </div>
        <div className="bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
          <p className="text-sm font-semibold text-[var(--dim)]">Pesanan hari ini</p>
          <p className="mt-1 text-xl font-extrabold sm:text-2xl">{todayOrders.length}</p>
        </div>
        <div className="bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
          <p className="text-sm font-semibold text-[var(--dim)]">Item terjual</p>
          <p className="mt-1 text-xl font-extrabold sm:text-2xl">{itemCount}</p>
        </div>
      </div>

      {orders.length === 0 ? (
        <p className="mt-6 bg-[var(--surface)] p-6 text-center font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">
          Belum ada pesanan. Laporan terisi otomatis begitu pelanggan pesan dari meja.
        </p>
      ) : (
        <>
          <h3 className="bean-head font-display mt-8 text-xl font-semibold">Menu terlaris</h3>
          <ul className="mt-3 space-y-2">
            {best.map(([name, qty]) => (
              <li key={name} className="bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
                <p className="flex justify-between font-bold"><span>{name}</span><span>{qty}×</span></p>
                <span className="mt-2 block h-2 rounded-full bg-[var(--butter-soft)]">
                  <span className="block h-2 rounded-lg bg-[var(--accent)]" style={{ width: `${(qty / maxBest) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>

          <h3 className="bean-head font-display mt-8 text-xl font-semibold">Jam paling ramai</h3>
          <div className="mt-3 bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <div className="flex h-32 items-end gap-1">
              {hours.map((h) => (
                <div key={h.hour} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-bold">{h.count > 0 ? h.count : ""}</span>
                  <span className={`w-full rounded-t-md ${h.count === maxHour && h.count > 0 ? "bg-[var(--accent)]" : "bg-[var(--butter)]"}`}
                    style={{ height: `${Math.max(4, (h.count / maxHour) * 88)}px` }} />
                  <span className="text-[10px] font-semibold text-[var(--dim)]">{h.hour}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-sm font-semibold text-[var(--dim)]">Jumlah pesanan per jam (08.00–22.00)</p>
          </div>
        </>
      )}
    </div>
  );
}

function AdminSettings(props: { data: MenuData; showToast: (m: string) => void; invalidateAll: () => void }) {
  const s = props.data.settings;
  const [cafeName, setCafeName] = useState(s.cafeName);
  const [tagline, setTagline] = useState(s.tagline);
  const [promo, setPromo] = useState(s.promo);
  const [wifiName, setWifiName] = useState(s.wifiName);
  const [wifiPassword, setWifiPassword] = useState(s.wifiPassword);
  const [tableCount, setTableCount] = useState(String(s.tableCount));
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: () =>
      api.updateSettings({
        cafeName: cafeName.trim(), tagline: tagline.trim(), promo: promo.trim(),
        wifiName: wifiName.trim(), wifiPassword: wifiPassword.trim(),
        tableCount: Math.min(100, Math.max(1, parseInt(tableCount, 10) || 12)),
      }),
    onSuccess: () => props.showToast("Pengaturan tersimpan."),
    onError: (e) => setError(e instanceof Error ? e.message : "Gagal menyimpan pengaturan."),
    onSettled: props.invalidateAll,
  });

  const inputCls = "mt-2 min-h-[52px] w-full bg-[var(--surface)] px-4 py-3 text-base font-semibold ring-1 ring-[var(--border)] outline-none";
  return (
    <div className="pb-4">
      <label className="block"><span className="font-extrabold">Nama cafe</span>
        <input {...FIELDS.updateSettings.cafeName} aria-label="Nama cafe" value={cafeName}
          onChange={(e) => setCafeName(e.target.value)} className={inputCls} />
      </label>
      <label className="mt-3 block"><span className="font-extrabold">Tagline</span>
        <input {...FIELDS.updateSettings.tagline} aria-label="Tagline" value={tagline}
          onChange={(e) => setTagline(e.target.value)} className={inputCls} />
      </label>
      <label className="mt-3 block"><span className="font-extrabold">Promo hari ini (kosongkan untuk menyembunyikan)</span>
        <input {...FIELDS.updateSettings.promo} aria-label="Promo hari ini" value={promo}
          onChange={(e) => setPromo(e.target.value)} className={inputCls} />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="font-extrabold">Nama Wi-Fi</span>
          <input {...FIELDS.updateSettings.wifiName} aria-label="Nama Wi-Fi" value={wifiName}
            onChange={(e) => setWifiName(e.target.value)} className={inputCls} />
        </label>
        <label className="block"><span className="font-extrabold">Password Wi-Fi</span>
          <input {...FIELDS.updateSettings.wifiPassword} aria-label="Password Wi-Fi" value={wifiPassword}
            onChange={(e) => setWifiPassword(e.target.value)} className={inputCls} />
        </label>
      </div>
      <label className="mt-3 block"><span className="font-extrabold">Jumlah meja</span>
        <input {...FIELDS.updateSettings.tableCount} aria-label="Jumlah meja" value={tableCount}
          onChange={(e) => setTableCount(e.target.value.replace(/[^0-9]/g, ""))} className={inputCls} />
      </label>
      {error && <p role="alert" className="mt-3 bg-red-100 px-4 py-3 font-bold text-red-800">{error}</p>}
      <button type="button" disabled={save.isPending}
        onClick={() => {
          if (!cafeName.trim()) { setError("Nama cafe wajib diisi."); return; }
          setError(""); save.mutate();
        }}
        className="mt-5 min-h-[52px] w-full bg-[var(--accent)] py-3.5 font-extrabold text-[var(--on-accent)] disabled:opacity-60">
        {save.isPending ? "Menyimpan…" : "Simpan pengaturan"}
      </button>
    </div>
  );
}
