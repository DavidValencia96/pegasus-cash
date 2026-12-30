import { useMemo } from "react";
import type { Category } from "../../categories/types";
import type { CurrencyCode, Transaction, TransactionType } from "../types";
import {
  normalizeAutocompleteText,
  type CustomAutocompleteRule
} from "./useCustomAutocompleteRules";

export interface DescriptionSuggestion {
  id: string;
  label: string;
  source: "history" | "custom" | "preset";
  type: TransactionType;
  currency: CurrencyCode;
  categoryId: string | null;
  categoryName?: string;
  count: number;
}

interface PresetRule {
  keywords: string[];
  label: string;
  type: TransactionType;
  currency?: CurrencyCode;
  categoryHints: string[];
}

const PRESET_RULES: PresetRule[] = [
  {
    keywords: ["gasolina", "combustible", "tanqueo", "bomba"],
    label: "Gasolina",
    type: "gasto",
    categoryHints: ["transporte", "vehiculo", "carro", "moto", "gasolina"]
  },
  {
    keywords: ["peaje", "autopista"],
    label: "Peaje",
    type: "gasto",
    categoryHints: ["transporte", "vehiculo", "peajes"]
  },
  {
    keywords: ["parqueadero", "parqueo", "estacionamiento"],
    label: "Parqueadero",
    type: "gasto",
    categoryHints: ["transporte", "vehiculo"]
  },
  {
    keywords: ["arriendo", "alquiler", "administracion", "canon"],
    label: "Arriendo",
    type: "gasto",
    categoryHints: ["vivienda", "hogar", "arriendo"]
  },
  {
    keywords: ["mercado", "supermercado", "exito", "carulla", "d1", "ara"],
    label: "Mercado",
    type: "gasto",
    categoryHints: ["alimentacion", "mercado", "comida"]
  },
  {
    keywords: ["cafe", "tinto", "panaderia", "snack"],
    label: "Café",
    type: "gasto",
    categoryHints: ["alimentacion", "comida", "cafeteria"]
  },
  {
    keywords: ["nomina", "salario", "sueldo", "quincena"],
    label: "Nómina",
    type: "ingreso",
    categoryHints: ["salario", "nomina", "ingresos"]
  },
  {
    keywords: ["cliente", "factura", "freelance", "proyecto", "honorarios"],
    label: "Pago cliente",
    type: "ingreso",
    categoryHints: ["clientes", "freelance", "servicios"]
  }
];

function findCategoryByHints(
  categories: Category[],
  type: TransactionType,
  hints: string[]
): Category | undefined {
  const pool = categories.filter((c) => c.type === type);
  for (const hint of hints) {
    const match = pool.find((cat) => normalizeAutocompleteText(cat.name).includes(hint));
    if (match) return match;
  }
  return undefined;
}

export function useDescriptionAutocomplete(params: {
  query: string;
  transactions: Transaction[];
  categories: Category[];
  customRules?: CustomAutocompleteRule[];
  fallbackCurrency: CurrencyCode;
  limit?: number;
}): DescriptionSuggestion[] {
  const {
    query,
    transactions,
    categories,
    customRules = [],
    fallbackCurrency,
    limit = 4
  } = params;

  return useMemo(() => {
    const normQuery = normalizeAutocompleteText(query);
    if (normQuery.length < 2) return [];

    const categoryMap = new Map(categories.map((c) => [c.id, c]));

    // 1. Historial real del usuario
    const historyAgg = new Map<
      string,
      {
        label: string;
        type: TransactionType;
        currency: CurrencyCode;
        categoryId: string | null;
        count: number;
        latestTime: number;
      }
    >();

    for (const tx of transactions) {
      const desc = tx.description?.trim();
      if (!desc) continue;
      const normDesc = normalizeAutocompleteText(desc);
      if (!normDesc.includes(normQuery)) continue;

      const txType: TransactionType = tx.type === "ingreso" ? "ingreso" : "gasto";
      const txCurrency: CurrencyCode = tx.currency === "USD" ? "USD" : "COP";
      const rawCatId = tx.category_id ?? null;
      const validCat =
        rawCatId && categoryMap.get(rawCatId)?.type === txType ? rawCatId : null;

      const key = `${normDesc}|${txType}|${txCurrency}|${validCat ?? ""}`;
      const time = new Date(tx.occurred_at || tx.created_at || 0).getTime() || 0;
      const prev = historyAgg.get(key);

      if (!prev) {
        historyAgg.set(key, {
          label: desc,
          type: txType,
          currency: txCurrency,
          categoryId: validCat,
          count: 1,
          latestTime: time
        });
      } else {
        prev.count += 1;
        if (time > prev.latestTime) {
          prev.latestTime = time;
          prev.label = desc;
        }
      }
    }

    const historySuggestions: DescriptionSuggestion[] = Array.from(historyAgg.entries())
      .sort((a, b) => {
        const aStarts = normalizeAutocompleteText(a[1].label).startsWith(normQuery) ? 1 : 0;
        const bStarts = normalizeAutocompleteText(b[1].label).startsWith(normQuery) ? 1 : 0;
        if (aStarts !== bStarts) return bStarts - aStarts;
        if (a[1].count !== b[1].count) return b[1].count - a[1].count;
        return b[1].latestTime - a[1].latestTime;
      })
      .map(([key, item]) => ({
        id: `hist:${key}`,
        label: item.label,
        source: "history",
        type: item.type,
        currency: item.currency,
        categoryId: item.categoryId,
        categoryName: item.categoryId ? categoryMap.get(item.categoryId)?.name : undefined,
        count: item.count
      }));

    const seenLabels = new Set(historySuggestions.map((s) => normalizeAutocompleteText(s.label)));

    // 2. Reglas personalizadas del usuario (localStorage)
    const customSuggestions: DescriptionSuggestion[] = [];
    for (const rule of customRules) {
      const normKeyword = normalizeAutocompleteText(rule.keyword);
      const normLabel = normalizeAutocompleteText(rule.label);
      const matched =
        normKeyword.includes(normQuery) ||
        normQuery.includes(normKeyword) ||
        normLabel.includes(normQuery);
      if (!matched || seenLabels.has(normLabel)) continue;

      const validCatId =
        rule.categoryId && categoryMap.get(rule.categoryId)?.type === rule.type
          ? rule.categoryId
          : null;

      customSuggestions.push({
        id: `custom:${rule.id}`,
        label: rule.label,
        source: "custom",
        type: rule.type,
        currency: rule.currency,
        categoryId: validCatId,
        categoryName: validCatId ? categoryMap.get(validCatId)?.name : undefined,
        count: 1
      });
      seenLabels.add(normLabel);
    }

    // 3. Presets base (fallback)
    const presetSuggestions: DescriptionSuggestion[] = [];
    for (const rule of PRESET_RULES) {
      const matched = rule.keywords.some(
        (kw) => normQuery.includes(kw) || kw.includes(normQuery)
      );
      if (!matched || seenLabels.has(normalizeAutocompleteText(rule.label))) continue;

      const matchedCategory = findCategoryByHints(categories, rule.type, rule.categoryHints);
      presetSuggestions.push({
        id: `preset:${rule.label}`,
        label: rule.label,
        source: "preset",
        type: rule.type,
        currency: rule.currency ?? fallbackCurrency,
        categoryId: matchedCategory?.id ?? null,
        categoryName: matchedCategory?.name,
        count: 1
      });
      seenLabels.add(normalizeAutocompleteText(rule.label));
    }

    return [...historySuggestions, ...customSuggestions, ...presetSuggestions].slice(0, limit);
  }, [query, transactions, categories, customRules, fallbackCurrency, limit]);
}