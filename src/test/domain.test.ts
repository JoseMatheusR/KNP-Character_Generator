import { describe, it, expect, vi } from "vitest";
import { borrowedSkillOptions, extraEvadeOptions, extraTechniqueOptions, grantedTechniques, harmoniaFromSkills, isValidExtraTechnique, needsExtraEvade, needsExtraTechnique, normalizeCharacterBuild, vontadeFromSkills } from "@/src/domain/characterBuild";
import { ARCHETYPES, canSpendAttributePoint, COMBAT_TECHNIQUES } from "@/src/domain/gameData";
import { COMBAT_TECHNIQUE_TEXT } from "@/src/domain/skillDescriptions";
import { conditionsReplacedBy, duplicateCharacter, getBuiltAttributes, isValidBonusDistribution, getEffectiveAttributes, resetSheet, toggleSheetCondition } from "@/src/domain/characterRules";
import { attributeRollModifier, roll2d6, rollResultFromTotal } from "@/src/domain/diceRules";
import { composeRollModifier, effectsForCharacter, parseSkillEffect } from "@/src/domain/skillEffects";
import { buildArchive, mergeArchive, parseArchive } from "@/src/lib/archiveBackup";
import { decodeCharacterQr, encodeCharacterQr, QR_PAYLOAD_LIMIT } from "@/src/lib/characterQr";
import type { Character } from "@/src/domain/character";

const baseChar: Character = {
  name: "Test",
  origin: "",
  avatar: null,
  archetype: "neo-cangaceiro",
  baseHp: 5,
  currentHp: 5,
  baseAttributes: { foco: 1, vontade: 1, harmonia: -1, criatividade: 0 },
  bonusAttributes: { foco: 1, vontade: 1, harmonia: 0, criatividade: 0 },
  archetypeSkill: "skill",
  specificSkill: "spec",
  combatTechniques: { attack: "a", evade: "e", defend: "d", heal: "Sincronizar Pulso" },
  damageMarkers: [],
  negativeConditions: ["Medo"],
  combatConditions: [],
  positiveConditions: [],
};

describe("characterRules", () => {
  it("validates bonus distribution sums to 2", () => {
    expect(isValidBonusDistribution({ foco: 1, vontade: 1, harmonia: 0, criatividade: 0 })).toBe(true);
    expect(isValidBonusDistribution({ foco: 2, vontade: 0, harmonia: 0, criatividade: 0 })).toBe(true);
    expect(isValidBonusDistribution({ foco: 1, vontade: 0, harmonia: 0, criatividade: 0 })).toBe(false);
  });

  it("applies negative condition debuffs to effective attributes", () => {
    const eff = getEffectiveAttributes(baseChar);
    expect(eff.vontade).toBe(0);
    expect(eff.criatividade).toBe(-2);
  });

  it("applies the full sheet conditions that change attributes", () => {
    const desperate = {
      ...baseChar,
      negativeConditions: ["Desesperado", "Entorpecido"],
      positiveConditions: ["Focado"],
    };
    const eff = getEffectiveAttributes(desperate);
    expect(eff.foco).toBe(baseChar.baseAttributes.foco + baseChar.bonusAttributes.foco - 1 - 2 + 1);
    expect(eff.vontade).toBe(baseChar.baseAttributes.vontade + baseChar.bonusAttributes.vontade - 1 - 2);
    expect(eff.harmonia).toBe(baseChar.baseAttributes.harmonia - 1);
    expect(eff.criatividade).toBe(-1);
  });

  it("adds permanent harmonia from Síndrome de Vereador", () => {
    const vereador = { ...baseChar, specificSkill: "Síndrome de Vereador" };
    expect(harmoniaFromSkills(vereador)).toBe(1);
    expect(getEffectiveAttributes(vereador).harmonia).toBe(baseChar.baseAttributes.harmonia + 1);
  });

  it("lets Reza Braba raise Vontade past the creation cap", () => {
    const fiel = { ...baseChar, specificSkill: "Reza Braba" };
    expect(vontadeFromSkills(fiel)).toBe(1);
    expect(getEffectiveAttributes(fiel).vontade).toBe(baseChar.baseAttributes.vontade + baseChar.bonusAttributes.vontade + 1 - 2);
  });

  it("replaces the opposite condition when a new one is marked", () => {
    const angry = toggleSheetCondition(baseChar, "negativeConditions", "Raiva");
    expect(angry.negativeConditions).toEqual(["Raiva"]);
    expect(getEffectiveAttributes(angry)).toEqual({ foco: 1, vontade: 1, harmonia: -2, criatividade: 0 });

    const resolute = toggleSheetCondition(
      { ...baseChar, negativeConditions: ["Insegurança", "Desconforto", "Medo"] },
      "positiveConditions",
      "Resoluto"
    );
    expect(resolute.negativeConditions).toEqual(["Medo"]);
    expect(resolute.positiveConditions).toEqual(["Resoluto"]);

    const compassionate = toggleSheetCondition(
      { ...baseChar, negativeConditions: ["Raiva", "Paranoico"] },
      "positiveConditions",
      "Compassivo"
    );
    expect(compassionate.negativeConditions).toEqual([]);
    expect(compassionate.positiveConditions).toEqual(["Compassivo"]);

    const cleared = toggleSheetCondition(angry, "negativeConditions", "Raiva");
    expect(cleared.negativeConditions).toEqual([]);
  });

  it("keeps a creation bonus inside the attribute limit of 3", () => {
    const artista = { foco: -2, vontade: 0, harmonia: 1, criatividade: 2 };
    expect(canSpendAttributePoint(artista, { foco: 0, vontade: 0, harmonia: 0, criatividade: 0 }, "criatividade")).toBe(true);
    expect(canSpendAttributePoint(artista, { foco: 0, vontade: 0, harmonia: 0, criatividade: 1 }, "criatividade")).toBe(false);
    expect(canSpendAttributePoint(artista, { foco: 0, vontade: 0, harmonia: 0, criatividade: 0 }, "foco")).toBe(true);
  });

  it("grants techniques and an extra evade choice for build skills", () => {
    const marginalizado = {
      ...baseChar,
      archetypeSkill: "Asa Branca",
      specificSkill: "Marotagem",
      combatTechniques: { attack: "Investida", evade: "Sentir o Ambiente", defend: "Proteger", heal: "Sincronizar Pulso" },
    };
    expect(needsExtraEvade(marginalizado)).toBe(true);
    expect(grantedTechniques(marginalizado).map((item) => item.name)).toEqual(["Esconder e prevenir"]);
    expect(grantedTechniques({ ...baseChar, specificSkill: "Buscar cobertura" }).map((item) => item.name)).toEqual([
      "Buscar Cobertura",
    ]);
  });

  it("keeps Saga choices outside A Aberração and the current archetype", () => {
    const options = borrowedSkillOptions("neo-cangaceiro");
    expect(options).toContain("Marotagem");
    expect(options).not.toContain("São amores");
    expect(options).not.toContain("Erro");
  });

  it("keeps three evade techniques and leaves Esquiva out of defend", () => {
    expect(COMBAT_TECHNIQUES.evade.options).toEqual(["Esquiva e Ação", "Avaliação Rápida", "Sentir o Ambiente"]);
    expect(COMBAT_TECHNIQUES.defend.options).not.toContain("Esquiva e Ação");
    expect(COMBAT_TECHNIQUE_TEXT["Esquiva e Ação"]?.failure).toBeTruthy();
    expect(COMBAT_TECHNIQUE_TEXT.Investida?.partial).toBeTruthy();
  });

  it("moves a saved Esquiva e Ação out of Defender e Manobrar", () => {
    const moved = normalizeCharacterBuild({
      ...baseChar,
      combatTechniques: { attack: "Investida", evade: "", defend: "Esquiva e Ação", heal: "Sincronizar Pulso" },
    });
    expect(moved.combatTechniques.evade).toBe("Esquiva e Ação");
    expect(moved.combatTechniques.defend).toBe("");

    const parked = normalizeCharacterBuild({
      ...baseChar,
      specificSkill: "Marotagem",
      combatTechniques: { attack: "Investida", evade: "Sentir o Ambiente", defend: "Esquiva e Ação", heal: "Sincronizar Pulso" },
    });
    expect(parked.combatTechniques.evade).toBe("Sentir o Ambiente");
    expect(parked.extraEvadeTechnique).toBe("Esquiva e Ação");
    expect(parked.combatTechniques.defend).toBe("");
  });

  it("drops Vontade and Harmonia by 2 while Culpa is the only condition", () => {
    const clean = { ...baseChar, negativeConditions: [] as string[] };
    expect(getEffectiveAttributes(clean)).toMatchObject({ vontade: 2, harmonia: -1 });
    const guilty = toggleSheetCondition(clean, "negativeConditions", "Culpa");
    expect(getEffectiveAttributes(guilty)).toMatchObject({ vontade: 0, harmonia: -3 });
    const cleared = toggleSheetCondition(guilty, "negativeConditions", "Culpa");
    expect(getEffectiveAttributes(cleared)).toMatchObject({ vontade: 2, harmonia: -1 });
  });

  it("does not subtract Culpa a second time when the attribute value already includes it", () => {
    expect(
      composeRollModifier({
        attribute: "harmonia",
        attributeValue: -3,
        conditions: ["Culpa", "Favorecido"],
        effects: [],
      })
    ).toBe(-1);
  });

  it("adds Kryptônia only to attack and defend rolls", () => {
    const effects = effectsForCharacter({ ...baseChar, archetypeSkill: "Kryptônia" }, []);
    expect(composeRollModifier({ attribute: "foco", attributeValue: 2, conditions: [], effects })).toBe(2);
    expect(
      composeRollModifier({ attribute: "foco", attributeValue: 2, conditions: [], category: "attack", effects })
    ).toBe(3);
    expect(
      composeRollModifier({ attribute: "vontade", attributeValue: 1, conditions: [], category: "defend", effects })
    ).toBe(2);
    expect(
      composeRollModifier({ attribute: "criatividade", attributeValue: 0, conditions: [], category: "evade", effects })
    ).toBe(0);
  });

  it("applies Cristal quebrado to Harmonia rolls without changing the sheet attribute", () => {
    const mutated = { ...baseChar, archetypeSkill: "Cristal quebrado" };
    expect(composeRollModifier({
      attribute: "harmonia",
      attributeValue: 2,
      conditions: [],
      effects: effectsForCharacter(mutated, []),
    })).toBe(1);
    expect(getBuiltAttributes(mutated)).toEqual({ foco: 2, vontade: 2, harmonia: -1, criatividade: 0 });
  });

  it("applies linked homebrew effects once and ignores items the character does not have", () => {
    const brew = [
      { name: "Casa", effects: { attributes: { harmonia: 1 } } },
      { name: "Golpe", effects: { rolls: [{ scope: "attack" as const, bonus: 1 }] } },
      { name: "Solta", effects: { attributes: { foco: 2 } } },
    ];
    const linked = {
      ...baseChar,
      specificSkill: "Casa",
      combatTechniques: { ...baseChar.combatTechniques, attack: "Golpe" },
    };
    expect(getEffectiveAttributes(linked, brew).harmonia).toBe(baseChar.baseAttributes.harmonia + 1);
    expect(getEffectiveAttributes(baseChar, brew).foco).toBe(baseChar.baseAttributes.foco + baseChar.bonusAttributes.foco);
    const effects = effectsForCharacter(linked, brew);
    expect(composeRollModifier({ attribute: "foco", attributeValue: 0, conditions: [], category: "attack", effects })).toBe(1);
    expect(composeRollModifier({ attribute: "foco", attributeValue: 0, conditions: [], effects })).toBe(0);

    const doubled = { ...baseChar, negativeConditions: [], specificSkill: "Síndrome de Vereador", borrowedSkill: "Síndrome de Vereador" };
    expect(harmoniaFromSkills(doubled)).toBe(1);
    expect(getBuiltAttributes(doubled, [{ name: "Síndrome de Vereador", effects: { attributes: { harmonia: 1 } } }]).harmonia).toBe(
      baseChar.baseAttributes.harmonia + 1
    );
  });

  it("resets the sheet and copies the name", () => {
    const dirty = {
      ...baseChar,
      currentHp: 1,
      negativeConditions: ["Culpa"],
      combatConditions: ["Desesperado"],
      positiveConditions: ["Favorecido"],
      damageMarkers: ["Impacto"],
    };
    const reset = resetSheet(dirty);
    expect(reset.currentHp).toBe(dirty.baseHp);
    expect(reset.negativeConditions).toEqual([]);
    expect(reset.combatConditions).toEqual([]);
    expect(reset.positiveConditions).toEqual([]);
    expect(reset.damageMarkers).toEqual([]);
    expect(duplicateCharacter(baseChar).name).toBe("Test (cópia)");
  });

  it("asks A Guarda for one extra technique of any type", () => {
    expect(needsExtraTechnique({ ...baseChar, archetypeSkill: "Kryptônia" })).toBe(true);
    expect(needsExtraTechnique(baseChar)).toBe(false);
  });

  it("offers the extra technique lists and rejects a technique of the wrong kind", () => {
    expect(extraEvadeOptions("Sentir o Ambiente")).toEqual(["Esquiva e Ação", "Avaliação Rápida"]);
    expect(extraTechniqueOptions("defend", "Proteger")).not.toContain("Proteger");
    expect(isValidExtraTechnique(baseChar.combatTechniques, null)).toBe(false);
    expect(isValidExtraTechnique(baseChar.combatTechniques, { category: "defend", name: "Inventada" })).toBe(false);
    expect(
      isValidExtraTechnique(
        { ...baseChar.combatTechniques, defend: "Aguentar o Golpe" },
        { category: "defend", name: "Proteger" }
      )
    ).toBe(true);
  });

  it("parks a third Esquiva e Ação as the extra technique when both evade slots are full", () => {
    const parked = normalizeCharacterBuild({
      ...baseChar,
      archetypeSkill: "Kryptônia",
      specificSkill: "Marotagem",
      combatTechniques: { attack: "Investida", evade: "Sentir o Ambiente", defend: "Esquiva e Ação", heal: "Sincronizar Pulso" },
      extraEvadeTechnique: "Avaliação Rápida",
    });
    expect(parked.combatTechniques.evade).toBe("Sentir o Ambiente");
    expect(parked.extraEvadeTechnique).toBe("Avaliação Rápida");
    expect(parked.extraTechnique).toEqual({ category: "evade", name: "Esquiva e Ação" });
    expect(parked.combatTechniques.defend).toBe("");
  });

  it("moves Esquiva e Ação out of an extra defend technique into an empty evade slot", () => {
    const moved = normalizeCharacterBuild({
      ...baseChar,
      combatTechniques: { attack: "Investida", evade: "", defend: "Proteger", heal: "Sincronizar Pulso" },
      extraTechnique: { category: "defend", name: "Esquiva e Ação" },
    });
    expect(moved.combatTechniques.evade).toBe("Esquiva e Ação");
    expect(moved.combatTechniques.defend).toBe("Proteger");
    expect(moved.extraTechnique).toBeNull();
  });

  it("grants a repeated skill once", () => {
    expect(grantedTechniques({ archetypeSkill: "Asa Branca", specificSkill: "Asa Branca", borrowedSkill: "Asa Branca" }).map((item) => item.name)).toEqual([
      "Esconder e prevenir",
    ]);
  });

  it("returns no replacements for a condition that has none", () => {
    expect(conditionsReplacedBy("Medo")).toEqual([]);
    expect(conditionsReplacedBy("Raiva")).toEqual(["Medo"]);
  });
});

describe("characterQr", () => {
  it("round-trips a character and drops the avatar", () => {
    const encoded = encodeCharacterQr({ ...baseChar, avatar: "data:image/png;base64,abc", notes: "linha\n2" });
    const decoded = decodeCharacterQr(`  ${encoded}\n`);
    expect(decoded.character.name).toBe(baseChar.name);
    expect(decoded.character.avatar).toBeNull();
    expect(decoded.character.notes).toBe("linha\n2");
    expect(decoded.character.negativeConditions).toEqual(["Medo"]);
    expect(decoded.homebrew).toEqual([]);
  });

  it("carries the homebrew descriptions used by the character", () => {
    const homebrew = [
      {
        id: "1",
        name: "spec",
        description: "Perícia da casa",
        type: "specific" as const,
        archetypeId: "neo-cangaceiro",
      },
      { id: "2", name: "Outra", description: "Não entra", type: "specific" as const },
    ];
    const decoded = decodeCharacterQr(encodeCharacterQr(baseChar, homebrew));
    expect(decoded.homebrew).toEqual([
      { name: "spec", description: "Perícia da casa", type: "specific", archetypeId: "neo-cangaceiro" },
    ]);
  });

  it("rejects codes that are not a Kaos sheet", () => {
    expect(() => decodeCharacterQr("https://example.com")).toThrow(/não é uma ficha/);
    expect(() => decodeCharacterQr("knp:1:{")).toThrow(/não é uma ficha/);
    expect(() => decodeCharacterQr("knp:2:{}")).toThrow(/não é uma ficha/);
    expect(() => decodeCharacterQr("knp:1:{}")).toThrow(/incompleta/);
  });

  it("keeps homebrew effects and stays inside the QR size limit for a normal sheet", () => {
    const homebrew = [
      {
        id: "1",
        name: "spec",
        description: "Perícia da casa",
        type: "specific" as const,
        effects: { attributes: { harmonia: 1 }, rolls: [{ scope: "attack" as const, bonus: 1 }] },
      },
    ];
    expect(decodeCharacterQr(encodeCharacterQr(baseChar, homebrew)).homebrew).toEqual([
      {
        name: "spec",
        description: "Perícia da casa",
        type: "specific",
        effects: { attributes: { harmonia: 1 }, rolls: [{ scope: "attack", bonus: 1 }] },
      },
    ]);
    expect(encodeCharacterQr(baseChar).length).toBeLessThanOrEqual(QR_PAYLOAD_LIMIT);
    expect(encodeCharacterQr({ ...baseChar, notes: "x".repeat(QR_PAYLOAD_LIMIT) }).length).toBeGreaterThan(QR_PAYLOAD_LIMIT);
  });

  it("drops unknown effect scopes and clamps the rest", () => {
    expect(
      parseSkillEffect({
        attributes: { harmonia: 9, foco: 0, vontade: "1" },
        rolls: [
          { scope: "attack", bonus: 1 },
          { scope: "nope", bonus: 4 },
          { scope: "defend", bonus: 0 },
          { scope: "heal", bonus: -9 },
        ],
      })
    ).toEqual({
      attributes: { harmonia: 5 },
      rolls: [
        { scope: "attack", bonus: 1 },
        { scope: "heal", bonus: -5 },
      ],
    });
    expect(parseSkillEffect({ attributes: { foco: 0 }, rolls: [] })).toBeUndefined();
    expect(parseSkillEffect({ attributes: { foco: 1 }, rolls: [null, "texto"] })).toEqual({
      attributes: { foco: 1 },
    });
  });

  it("rejects a sheet whose attributes are not numbers", () => {
    const payload = JSON.parse(encodeCharacterQr(baseChar).slice("knp:1:".length)) as Record<string, unknown>;
    payload.baseAttributes = null;
    expect(() => decodeCharacterQr(`knp:1:${JSON.stringify(payload)}`)).toThrow(/incompleta/);
    expect(() => decodeCharacterQr("knp:1:null")).toThrow(/não é uma ficha/);
  });

  it("drops homebrew entries that are not a skill", () => {
    const encoded = encodeCharacterQr(baseChar, [
      { id: "1", name: "spec", description: "Perícia da casa", type: "specific" },
    ]);
    const payload = JSON.parse(encoded.slice("knp:1:".length)) as { homebrew: unknown[] };
    payload.homebrew.push(null, { name: "", description: "x", type: "specific" }, { name: "Ok", description: "d", type: "nope" });
    const decoded = decodeCharacterQr(`knp:1:${JSON.stringify(payload)}`);
    expect(decoded.homebrew).toEqual([{ name: "spec", description: "Perícia da casa", type: "specific" }]);
  });
});

describe("archiveBackup", () => {
  const snapshot = {
    folders: [{ id: "pasta", name: "Mesa", userId: "guest-local" }],
    characters: [
      {
        id: "ficha",
        userId: "guest-local",
        folderId: "pasta",
        createdAt: "2026-01-01T00:00:00.000Z",
        data: baseChar,
      },
    ],
    homebrew: [{ id: "hb", name: "Golpe da casa", description: "Dano extra", type: "combat-attack" as const }],
  };

  it("restores missing records and skips ones already on the device", () => {
    const backup = parseArchive(JSON.stringify(buildArchive(snapshot, "2026-09-30T00:00:00.000Z")));
    const merged = mergeArchive({ folders: [], characters: [], homebrew: [] }, backup, "guest-local");
    expect(merged.addedCharacters).toBe(1);
    expect(merged.addedFolders).toBe(1);
    expect(merged.addedHomebrew).toBe(1);
    expect(merged.characters[0].data.avatar).toBeNull();

    const again = mergeArchive(merged, backup, "guest-local");
    expect(again.addedCharacters).toBe(0);
    expect(again.addedFolders).toBe(0);
    expect(again.addedHomebrew).toBe(0);
  });

  it("round-trips folder ids, character ids, and homebrew effects", () => {
    const withEffects = {
      ...snapshot,
      homebrew: [
        {
          id: "hb",
          name: "Golpe da casa",
          description: "Dano extra",
          type: "combat-attack" as const,
          effects: { attributes: { foco: 1 }, rolls: [{ scope: "attack" as const, bonus: 1 }] },
        },
      ],
    };
    const backup = parseArchive(JSON.stringify(buildArchive(withEffects, "2026-09-30T00:00:00.000Z")));
    expect(backup.folders.map((folder) => folder.id)).toEqual(["pasta"]);
    expect(backup.characters.map((character) => character.id)).toEqual(["ficha"]);
    expect(backup.homebrew[0]?.effects).toEqual({
      attributes: { foco: 1 },
      rolls: [{ scope: "attack", bonus: 1 }],
    });
  });

  it("throws before merge and leaves the current snapshot untouched", () => {
    const current = {
      folders: snapshot.folders.map((folder) => ({ ...folder })),
      characters: snapshot.characters.map((character) => ({ ...character, data: { ...character.data } })),
      homebrew: snapshot.homebrew.map((item) => ({ ...item })),
    };
    const before = JSON.stringify(current);
    for (const raw of ["{", "[]", JSON.stringify({ version: 2, folders: [], characters: [], homebrew: [] })]) {
      let incoming: ReturnType<typeof parseArchive> | undefined;
      expect(() => {
        incoming = parseArchive(raw);
      }).toThrow(/não é um backup/);
      if (incoming) mergeArchive(current, incoming, "guest-local");
    }
    expect(JSON.stringify(current)).toBe(before);
  });

  it("rejects a null file, a blank folder, and a skill of an unknown type", () => {
    expect(() => parseArchive("null")).toThrow(/não é um backup/);
    const backup = buildArchive(snapshot, "2026-09-30T00:00:00.000Z");
    expect(() => parseArchive(JSON.stringify({ ...backup, folders: [null, { id: "x", name: "  " }] }))).toThrow(/incompleto/);
    expect(() => parseArchive(JSON.stringify({ ...backup, characters: [null, { id: "x" }] }))).toThrow(/incompleto/);
    expect(() => parseArchive(JSON.stringify({ ...backup, characters: [{ id: "x", data: { name: "" } }] }))).toThrow(/incompleto/);
    expect(() =>
      parseArchive(JSON.stringify({ ...backup, homebrew: [{ id: "hb", name: "Golpe", description: "x", type: "nope" }] }))
    ).toThrow(/incompleto/);
  });

  it("fills a missing date and a missing folder with empty defaults", () => {
    const backup = buildArchive(snapshot, "2026-09-30T00:00:00.000Z");
    const character = { ...backup.characters[0] } as Record<string, unknown>;
    delete character.folderId;
    delete character.createdAt;
    const parsed = parseArchive(JSON.stringify({ ...backup, exportedAt: 1, characters: [character] }));
    expect(parsed.exportedAt).toBe("");
    expect(parsed.characters[0]?.folderId).toBeNull();
    expect(parsed.characters[0]?.createdAt).toBe(new Date(0).toISOString());
  });
});

describe("archetypes", () => {
  it("gives every archetype a non-empty dilemma", () => {
    for (const archetype of ARCHETYPES) {
      expect(archetype.dilemma.trim().length).toBeGreaterThan(0);
    }
    expect(ARCHETYPES.find((archetype) => archetype.id === "neo-cangaceiro")?.dilemma).toContain("Neo Cangaço");
  });
});

describe("diceRules", () => {
  it("adds the attribute and the next-roll conditions", () => {
    expect(attributeRollModifier("foco", 2, [])).toBe(2);
    expect(attributeRollModifier("foco", 2, ["Favorecido"])).toBe(4);
    expect(attributeRollModifier("vontade", 1, ["Resoluto"])).toBe(3);
    expect(attributeRollModifier("criatividade", 1, ["Resoluto"])).toBe(1);
  });

  it("maps 2d6 totals to result bands", () => {
    expect(rollResultFromTotal(6)).toBe("FALHA");
    expect(rollResultFromTotal(7)).toBe("SUCESSO PARCIAL");
    expect(rollResultFromTotal(9)).toBe("SUCESSO PARCIAL");
    expect(rollResultFromTotal(10)).toBe("SUCESSO COMPLETO");
  });

  it("rolls snake eyes when Math.random is 0", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    const rolled = roll2d6(4);
    random.mockRestore();
    expect(rolled.d1).toBe(1);
    expect(rolled.d2).toBe(1);
    expect(rolled.total).toBe(6);
  });
});
