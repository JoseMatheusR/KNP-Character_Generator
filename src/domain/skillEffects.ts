import type { AttributeKey, Attributes, TechniqueCategory } from "./character";
import { attributeRollModifier } from "./diceRules";

export type RollScope = AttributeKey | TechniqueCategory | "any";

export interface SkillEffect {
  attributes?: Partial<Attributes>;
  rolls?: { scope: RollScope; bonus: number }[];
}

const ATTRIBUTE_KEYS = ["foco", "vontade", "harmonia", "criatividade"] as const;
const ROLL_SCOPES: readonly RollScope[] = [
  ...ATTRIBUTE_KEYS,
  "attack",
  "defend",
  "evade",
  "heal",
  "any",
];

const BUILT_IN_EFFECTS: Record<string, SkillEffect> = {
  "Síndrome de Vereador": { attributes: { harmonia: 1 } },
  "Reza Braba": { attributes: { vontade: 1 } },
  Kryptônia: {
    rolls: [
      { scope: "attack", bonus: 1 },
      { scope: "defend", bonus: 1 },
    ],
  },
  "Cristal quebrado": { rolls: [{ scope: "harmonia", bonus: -1 }] },
};

export interface SkillSource {
  archetypeSkill?: string | null;
  specificSkill?: string | null;
  borrowedSkill?: string | null;
  combatTechniques?: {
    attack?: string | null;
    evade?: string | null;
    defend?: string | null;
    heal?: string | null;
  } | null;
  extraEvadeTechnique?: string | null;
  extraTechnique?: { name?: string | null } | null;
}

function clampBonus(value: number): number {
  return Math.min(5, Math.max(-5, value));
}

function readBonus(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value === 0) return undefined;
  return clampBonus(value);
}

function isRollScope(value: unknown): value is RollScope {
  return typeof value === "string" && ROLL_SCOPES.includes(value as RollScope);
}

export function parseSkillEffect(value: unknown): SkillEffect | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;

  let attributes: Partial<Attributes> | undefined;
  if (record.attributes && typeof record.attributes === "object") {
    const raw = record.attributes as Record<string, unknown>;
    const parsed: Partial<Attributes> = {};
    for (const key of ATTRIBUTE_KEYS) {
      const bonus = readBonus(raw[key]);
      if (bonus === undefined) continue;
      parsed[key] = bonus;
    }
    if (Object.keys(parsed).length > 0) attributes = parsed;
  }

  let rolls: { scope: RollScope; bonus: number }[] | undefined;
  if (Array.isArray(record.rolls)) {
    const parsed: { scope: RollScope; bonus: number }[] = [];
    for (const item of record.rolls) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const bonus = readBonus(row.bonus);
      if (!isRollScope(row.scope) || bonus === undefined) continue;
      parsed.push({ scope: row.scope, bonus });
    }
    if (parsed.length > 0) rolls = parsed;
  }

  if (!attributes && !rolls) return undefined;
  return {
    ...(attributes ? { attributes } : {}),
    ...(rolls ? { rolls } : {}),
  };
}

function linkedNames(character: SkillSource): string[] {
  const techniques = character.combatTechniques;
  const names = [
    character.archetypeSkill,
    character.specificSkill,
    character.borrowedSkill,
    techniques?.attack,
    techniques?.evade,
    techniques?.defend,
    techniques?.heal,
    character.extraEvadeTechnique,
    character.extraTechnique?.name,
  ];
  const linked: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    if (!name || seen.has(name)) continue;
    seen.add(name);
    linked.push(name);
  }
  return linked;
}

export function effectsForCharacter(
  character: SkillSource,
  homebrew: { name: string; effects?: SkillEffect }[]
): SkillEffect[] {
  const effects: SkillEffect[] = [];
  for (const name of linkedNames(character)) {
    const builtIn = BUILT_IN_EFFECTS[name];
    if (builtIn) {
      effects.push(builtIn);
      continue;
    }
    const item = homebrew.find((entry) => entry.name === name && entry.effects);
    if (item?.effects) effects.push(item.effects);
  }
  return effects;
}

export function attributeBonusFromEffects(effects: SkillEffect[]): Attributes {
  const total: Attributes = { foco: 0, vontade: 0, harmonia: 0, criatividade: 0 };
  for (const effect of effects) {
    for (const key of ATTRIBUTE_KEYS) {
      total[key] += effect.attributes?.[key] ?? 0;
    }
  }
  return total;
}

export function rollBonusFromEffects(
  effects: SkillEffect[],
  attribute: AttributeKey,
  category?: TechniqueCategory
): number {
  let bonus = 0;
  for (const effect of effects) {
    for (const roll of effect.rolls ?? []) {
      if (roll.scope === "any" || roll.scope === attribute || (category !== undefined && roll.scope === category)) {
        bonus += roll.bonus;
      }
    }
  }
  return bonus;
}

export function composeRollModifier(args: {
  attribute: AttributeKey;
  attributeValue: number;
  conditions: string[];
  category?: TechniqueCategory;
  skillBonus?: number;
  effects: SkillEffect[];
}): number {
  return (
    attributeRollModifier(args.attribute, args.attributeValue, args.conditions) +
    (args.skillBonus ?? 0) +
    rollBonusFromEffects(args.effects, args.attribute, args.category)
  );
}
