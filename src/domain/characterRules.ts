import type { Attributes, AttributeKey, Character } from "./character";
import { NEGATIVE_CONDITIONS, POSITIVE_CONDITIONS, type ConditionEffect } from "./gameData";
import { attributeBonusFromEffects, effectsForCharacter, type SkillEffect } from "./skillEffects";

function addEffects(total: Attributes, conditions: ConditionEffect[], active: string[]) {
  for (const condition of conditions) {
    if (!condition.effects || !active.includes(condition.label)) continue;
    for (const [key, value] of Object.entries(condition.effects)) {
      total[key as AttributeKey] += value ?? 0;
    }
  }
}

export function getDebuffs(character: Character): Attributes {
  const debuffs: Attributes = { foco: 0, vontade: 0, harmonia: 0, criatividade: 0 };
  addEffects(debuffs, NEGATIVE_CONDITIONS, character.negativeConditions);
  addEffects(debuffs, POSITIVE_CONDITIONS, character.positiveConditions);
  return debuffs;
}

export function getBuiltAttributes(
  character: Character,
  homebrew: { name: string; effects?: SkillEffect }[] = []
): Attributes {
  const bonus = attributeBonusFromEffects(effectsForCharacter(character, homebrew));
  return {
    foco: character.baseAttributes.foco + character.bonusAttributes.foco + bonus.foco,
    vontade: character.baseAttributes.vontade + character.bonusAttributes.vontade + bonus.vontade,
    harmonia: character.baseAttributes.harmonia + character.bonusAttributes.harmonia + bonus.harmonia,
    criatividade: character.baseAttributes.criatividade + character.bonusAttributes.criatividade + bonus.criatividade,
  };
}

export function getEffectiveAttributes(
  character: Character,
  homebrew: { name: string; effects?: SkillEffect }[] = []
): Attributes {
  const built = getBuiltAttributes(character, homebrew);
  const debuffs = getDebuffs(character);
  return {
    foco: built.foco + debuffs.foco,
    vontade: built.vontade + debuffs.vontade,
    harmonia: built.harmonia + debuffs.harmonia,
    criatividade: built.criatividade + debuffs.criatividade,
  };
}

export function isValidBonusDistribution(bonus: Attributes): boolean {
  return Object.values(bonus).reduce((s, v) => s + v, 0) === 2;
}

const CONDITION_LISTS = ["negativeConditions", "combatConditions", "positiveConditions"] as const;

/** A condição nova substitui as opostas que o personagem já carrega. */
const REPLACED_BY: Record<string, string[]> = {
  Raiva: ["Medo"],
  Resoluto: ["Insegurança", "Desconforto"],
  Compassivo: ["Raiva", "Paranoico"],
};

export function resetSheet(character: Character): Character {
  return {
    ...character,
    currentHp: character.baseHp,
    negativeConditions: [],
    combatConditions: [],
    positiveConditions: [],
    damageMarkers: [],
  };
}

export function duplicateCharacter(character: Character): Character {
  return { ...character, name: `${character.name} (cópia)` };
}

export function conditionsReplacedBy(condition: string): string[] {
  return REPLACED_BY[condition] ?? [];
}

export function toggleSheetCondition(
  character: Character,
  type: (typeof CONDITION_LISTS)[number],
  condition: string
): Character {
  if (character[type].includes(condition)) {
    return { ...character, [type]: character[type].filter((item) => item !== condition) };
  }

  const dropped = new Set(REPLACED_BY[condition] ?? []);
  const next: Character = { ...character };
  for (const list of CONDITION_LISTS) {
    next[list] = character[list].filter((item) => !dropped.has(item));
  }
  next[type] = [...next[type], condition];
  return next;
}
