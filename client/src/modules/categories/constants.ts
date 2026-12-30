import {
  Tag,
  Utensils,
  UtensilsCrossed,
  Coffee,
  Wine,
  Car,
  Bike,
  Bus,
  Fuel,
  Plane,
  Home,
  Building2,
  Zap,
  Wifi,
  Smartphone,
  Tv,
  Gamepad2,
  Film,
  Music,
  ShoppingBag,
  ShoppingCart,
  Gift,
  HeartPulse,
  Stethoscope,
  Pill,
  Dumbbell,
  GraduationCap,
  BookOpen,
  Briefcase,
  Laptop,
  Wallet,
  PiggyBank,
  Coins,
  CreditCard,
  Receipt,
  Landmark,
  ShieldCheck,
  Sparkles,
  type LucideIcon
} from "lucide-react";

export const CATEGORY_COLOR_SWATCHES = [
  "#0F766E", // Teal Pegasus
  "#0D9488", // Turquesa
  "#059669", // Esmeralda
  "#16A34A", // Verde
  "#65A30D", // Lima
  "#D97706", // Ámbar
  "#CA8A04", // Mostaza
  "#EA580C", // Naranja
  "#E11D48", // Coral / Carmesí
  "#DC2626", // Rojo
  "#DB2777", // Fucsia
  "#9333EA", // Morado
  "#7C3AED", // Violeta
  "#4F46E5", // Índigo
  "#2563EB", // Azul
  "#0284C7", // Celeste
  "#0891B2", // Cian
  "#475569", // Pizarra
  "#334155", // Carbón
  "#1E293B"  // Oscuro
] as const;

export interface CategoryIconOption {
  key: string;
  label: string;
  Icon: LucideIcon;
  aliases?: readonly string[];
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: "tag", label: "Etiqueta", Icon: Tag, aliases: ["label", "general"] },
  { key: "utensils", label: "Comida", Icon: Utensils, aliases: ["food", "meal"] },
  {
    key: "dining",
    label: "Restaurante",
    Icon: UtensilsCrossed,
    aliases: ["restaurant", "eat_out"]
  },
  { key: "coffee", label: "Café / Snacks", Icon: Coffee, aliases: ["cafe", "snack"] },
  {
    key: "drinks",
    label: "Licores / Bares",
    Icon: Wine,
    aliases: ["wine", "bar", "alcohol", "licores"]
  },
  { key: "car", label: "Carro", Icon: Car, aliases: ["transport", "auto", "vehicle"] },
  { key: "moto", label: "Moto / Bici", Icon: Bike, aliases: ["bike", "motorcycle"] },
  { key: "transit", label: "Transporte público", Icon: Bus, aliases: ["bus", "metro"] },
  { key: "fuel", label: "Gasolina / Combustible", Icon: Fuel, aliases: ["gas", "gps"] },
  { key: "travel", label: "Viajes", Icon: Plane, aliases: ["plane", "trip", "vacation"] },
  { key: "home", label: "Hogar / Arriendo", Icon: Home, aliases: ["house", "rent"] },
  {
    key: "housing",
    label: "Administración / Inmueble",
    Icon: Building2,
    aliases: ["building", "hoa"]
  },
  { key: "zap", label: "Servicios públicos", Icon: Zap, aliases: ["utilities", "electric"] },
  { key: "wifi", label: "Internet / Fibra", Icon: Wifi, aliases: ["internet"] },
  {
    key: "phone",
    label: "Plan móvil / Celular",
    Icon: Smartphone,
    aliases: ["mobile", "data"]
  },
  {
    key: "subscriptions",
    label: "Streaming / TV",
    Icon: Tv,
    aliases: ["tv", "netflix", "subs"]
  },
  { key: "gaming", label: "Videojuegos", Icon: Gamepad2, aliases: ["games"] },
  { key: "cinema", label: "Cine / Entretenimiento", Icon: Film, aliases: ["movies"] },
  { key: "music", label: "Música / Conciertos", Icon: Music, aliases: ["audio"] },
  {
    key: "shopping",
    label: "Compras / Ropa",
    Icon: ShoppingBag,
    aliases: ["clothes", "retail"]
  },
  {
    key: "groceries",
    label: "Mercado / Supermercado",
    Icon: ShoppingCart,
    aliases: ["market", "supermarket"]
  },
  { key: "gifts", label: "Regalos / Donaciones", Icon: Gift, aliases: ["gift", "charity"] },
  {
    key: "health",
    label: "Salud / EPS",
    Icon: HeartPulse,
    aliases: ["medical", "wellness"]
  },
  { key: "doctor", label: "Consultas / Médicos", Icon: Stethoscope, aliases: ["clinic"] },
  { key: "pharmacy", label: "Farmacia", Icon: Pill, aliases: ["meds"] },
  { key: "fitness", label: "Gimnasio / Deporte", Icon: Dumbbell, aliases: ["gym", "sport"] },
  {
    key: "education",
    label: "Educación / Cursos",
    Icon: GraduationCap,
    aliases: ["school", "study"]
  },
  { key: "books", label: "Libros", Icon: BookOpen, aliases: ["reading"] },
  { key: "work", label: "Trabajo / Nómina", Icon: Briefcase, aliases: ["salary", "job"] },
  {
    key: "freelance",
    label: "Freelance / Equipo",
    Icon: Laptop,
    aliases: ["tech", "remote"]
  },
  { key: "wallet", label: "Billetera / Efectivo", Icon: Wallet, aliases: ["cash"] },
  {
    key: "savings",
    label: "Ahorros",
    Icon: PiggyBank,
    aliases: ["piggy", "reserve"]
  },
  { key: "investments", label: "Inversiones / Rendimientos", Icon: Coins, aliases: ["yield"] },
  {
    key: "card",
    label: "Tarjeta de crédito",
    Icon: CreditCard,
    aliases: ["credit_card"]
  },
  {
    key: "bills",
    label: "Facturas / Impuestos",
    Icon: Receipt,
    aliases: ["taxes", "invoice"]
  },
  { key: "bank", label: "Banco / Préstamos", Icon: Landmark, aliases: ["loan", "debt"] },
  {
    key: "insurance",
    label: "Seguros / Protección",
    Icon: ShieldCheck,
    aliases: ["security"]
  },
  { key: "sparkles", label: "Extras / Varios", Icon: Sparkles, aliases: ["extra", "misc"] }
];

export function getCategoryIcon(iconKey: string): LucideIcon {
  const normalized = iconKey.trim().toLowerCase();
  const match = CATEGORY_ICON_OPTIONS.find(
    (item) => item.key === normalized || item.aliases?.includes(normalized)
  );
  return match?.Icon ?? Tag;
}

function normalizeHexColor(color: string): string {
  return color.trim().toUpperCase();
}

export function pickDefaultCategoryColor(
  existingColors: Iterable<string>,
  preferredType?: "gasto" | "ingreso" | "deuda"
): string {
  const usedList = Array.from(existingColors).filter(
    (c): c is string => typeof c === "string" && c.trim().length > 0
  );
  const used = new Set(usedList.map(normalizeHexColor));

  const unusedSwatches = CATEGORY_COLOR_SWATCHES.filter(
    (hex) => !used.has(normalizeHexColor(hex))
  );

  if (unusedSwatches.length > 0) {
    if (preferredType === "ingreso") {
      const greenFirst = unusedSwatches.filter((h) =>
        ["#0F766E", "#0D9488", "#059669", "#16A34A", "#65A30D"].includes(h)
      );
      if (greenFirst.length > 0) {
        return greenFirst[Math.floor(Math.random() * greenFirst.length)]!;
      }
    }
    if (preferredType === "deuda") {
      const alertFirst = unusedSwatches.filter((h) =>
        ["#E11D48", "#DC2626", "#EA580C", "#D97706", "#9333EA"].includes(h)
      );
      if (alertFirst.length > 0) {
        return alertFirst[Math.floor(Math.random() * alertFirst.length)]!;
      }
    }
    return unusedSwatches[Math.floor(Math.random() * unusedSwatches.length)]!;
  }

  const lastUsed = usedList.at(-1) ? normalizeHexColor(usedList.at(-1)!) : undefined;
  const candidates = CATEGORY_COLOR_SWATCHES.filter(
    (hex) => normalizeHexColor(hex) !== lastUsed
  );
  const pool = candidates.length > 0 ? candidates : CATEGORY_COLOR_SWATCHES;
  return pool[Math.floor(Math.random() * pool.length)]!;
}