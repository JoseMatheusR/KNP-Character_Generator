import type { AttributeKey } from "./character";

export type RollResult = "FALHA" | "SUCESSO PARCIAL" | "SUCESSO COMPLETO";

export function attributeRollModifier(
  attribute: AttributeKey,
  attributeValue: number,
  conditions: string[]
): number {
  let modifier = attributeValue;
  if (conditions.includes("Favorecido")) modifier += 2;
  if (conditions.includes("Resoluto") && (attribute === "vontade" || attribute === "harmonia")) modifier += 2;
  return modifier;
}

export function rollResultFromTotal(total: number): RollResult {
  if (total <= 6) return "FALHA";
  if (total <= 9) return "SUCESSO PARCIAL";
  return "SUCESSO COMPLETO";
}

export function roll2d6(modifier: number) {
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const total = d1 + d2 + modifier;
  return { d1, d2, modifier, total, result: rollResultFromTotal(total) };
}
