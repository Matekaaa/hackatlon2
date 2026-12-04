"use client";

import type { Dict } from "@/lib/i18n";
import { useT } from "./useT";

// Paths to the plain-text entries of the dictionary, e.g. "scan.title".
type Leaves<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends (...args: never[]) => unknown
      ? never
      : `${K}.${Leaves<T[K]>}`;
}[keyof T & string];
export type TKey = Leaves<Dict>;

// Lets server components show text in the chosen language: <T k="scan.title" />
export default function T({ k }: { k: TKey }) {
  const { t } = useT();
  let v: unknown = t;
  for (const part of k.split(".")) v = (v as Record<string, unknown>)[part];
  return <>{v as string}</>;
}
