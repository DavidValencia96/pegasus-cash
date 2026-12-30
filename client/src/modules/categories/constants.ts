import {
  Tag,
  Utensils,
  Car,
  Home,
  HeartPulse,
  GraduationCap,
  Briefcase,
  CreditCard,
  Wallet,
  ShoppingBag,
  Sparkles,
  Zap,
  type LucideIcon
} from "lucide-react";

export const CATEGORY_COLOR_SWATCHES = [
  "#0F766E",
  "#E11D48",
  "#EA580C",
  "#D97706",
  "#16A34A",
  "#0284C7",
  "#2563EB",
  "#7C3AED",
  "#DB2777",
  "#475569"
] as const;

export const CATEGORY_ICON_OPTIONS: { key: string; label: string; Icon: LucideIcon }[] = [
  { key: "tag", label: "Etiqueta", Icon: Tag },
  { key: "utensils", label: "Comida", Icon: Utensils },
  { key: "car", label: "Transporte", Icon: Car },
  { key: "home", label: "Hogar", Icon: Home },
  { key: "zap", label: "Servicios", Icon: Zap },
  { key: "shopping", label: "Compras", Icon: ShoppingBag },
  { key: "health", label: "Salud", Icon: HeartPulse },
  { key: "education", label: "Estudio", Icon: GraduationCap },
  { key: "work", label: "Trabajo", Icon: Briefcase },
  { key: "wallet", label: "Billetera", Icon: Wallet },
  { key: "card", label: "Tarjeta", Icon: CreditCard },
  { key: "sparkles", label: "Extra", Icon: Sparkles }
];

export function getCategoryIcon(iconKey: string): LucideIcon {
  return CATEGORY_ICON_OPTIONS.find((item) => item.key === iconKey)?.Icon ?? Tag;
}