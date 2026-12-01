import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Character } from "@/src/domain/character";

const memory = vi.hoisted(() => new Map<string, string>());

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => memory.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: async (key: string) => {
      memory.delete(key);
    },
    clear: async () => {
      memory.clear();
    },
  },
}));

vi.mock("expo-crypto", () => {
  let n = 0;
  return {
    randomUUID: () => {
      n += 1;
      return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    },
  };
});

import { addRoll, clearRollHistory, loadRollHistory } from "@/src/storage/rollHistory";
import { CHARS_KEY } from "@/src/storage/keys";
import {
  addCharacter,
  addFolder,
  deleteCharacter,
  deleteFolder,
  getCharacterById,
  loadAllCharacters,
  loadCharactersForUser,
  loadFoldersForUser,
  moveCharacter,
  patchCharacterData,
  renameFolder,
  sortCharactersByRecentAccess,
  touchCharacter,
  updateCharacterData,
} from "@/src/storage/characters";
import type { StoredCharacter } from "@/src/domain/auth";

const sheet: Character = {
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
  negativeConditions: [],
  combatConditions: [],
  positiveConditions: [],
};

function stored(id: string, createdAt: string, lastOpenedAt?: string): StoredCharacter {
  return { id, userId: "guest-local", folderId: null, createdAt, lastOpenedAt, data: sheet };
}

describe("roll history", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("returns the newest roll first with the total and the band", async () => {
    await addRoll(1, 1, { modifier: 4 });
    const newest = await addRoll(4, 5, { modifier: 1, attribute: "Foco" });
    const history = await loadRollHistory();
    expect(history[0]?.id).toBe(newest.id);
    expect(history[0]).toMatchObject({ d1: 4, d2: 5, modifier: 1, total: 10, result: "SUCESSO COMPLETO" });
    expect(history[1]).toMatchObject({ d1: 1, d2: 1, modifier: 4, total: 6, result: "FALHA" });
  });

  it("clears the history", async () => {
    await addRoll(2, 2);
    await clearRollHistory();
    expect(await loadRollHistory()).toEqual([]);
  });
});

describe("characters", () => {
  beforeEach(() => {
    memory.clear();
  });

  it("orders a later lastOpenedAt first and falls back to createdAt", () => {
    const ordered = sortCharactersByRecentAccess([
      stored("older-open", "2026-01-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z"),
      stored("fallback-early", "2026-01-15T00:00:00.000Z"),
      stored("newer-open", "2026-01-02T00:00:00.000Z", "2026-03-01T00:00:00.000Z"),
      stored("fallback-late", "2026-04-01T00:00:00.000Z"),
    ]);
    expect(ordered.map((character) => character.id)).toEqual([
      "fallback-late",
      "newer-open",
      "older-open",
      "fallback-early",
    ]);
  });

  it("keeps the original order when two sheets were opened at the same time", () => {
    const ordered = sortCharactersByRecentAccess([
      stored("first", "2026-01-01T00:00:00.000Z", "2026-05-01T00:00:00.000Z"),
      stored("second", "2026-02-01T00:00:00.000Z", "2026-05-01T00:00:00.000Z"),
    ]);
    expect(ordered.map((character) => character.id)).toEqual(["first", "second"]);
  });

  it("moves a character into a folder and deletes only that id", async () => {
    const userId = "guest-local";
    const loose = await addCharacter(userId, sheet, null);
    const kept = await addCharacter(userId, sheet, "pasta");
    const created = (await loadCharactersForUser(userId)).find((character) => character.id === loose);
    expect(created?.lastOpenedAt).toBe(created?.createdAt);

    await moveCharacter(loose, "pasta");
    const afterMove = await loadCharactersForUser(userId);
    expect(afterMove.find((character) => character.id === loose)?.folderId).toBe("pasta");
    expect(afterMove.filter((character) => character.folderId === "pasta")).toHaveLength(2);

    await deleteCharacter(loose);
    const afterDelete = await loadCharactersForUser(userId);
    expect(afterDelete.map((character) => character.id)).toEqual([kept]);
  });

  it("updates one sheet and leaves the other user's sheet out of the list", async () => {
    const mine = await addCharacter("guest-local", sheet, null);
    const theirs = await addCharacter("other", { ...sheet, name: "Outro" }, null);
    await updateCharacterData(mine, { ...sheet, name: "Renomeado" });
    await patchCharacterData(mine, { currentHp: 2 });

    const storedMine = await getCharacterById(mine);
    expect(storedMine?.data.name).toBe("Renomeado");
    expect(storedMine?.data.currentHp).toBe(2);
    expect(await getCharacterById("ausente")).toBeNull();
    expect((await loadCharactersForUser("guest-local")).map((character) => character.id)).toEqual([mine]);
    expect((await loadCharactersForUser("other")).map((character) => character.id)).toEqual([theirs]);
  });

  it("records an opening and ignores an unknown id", async () => {
    const id = await addCharacter("guest-local", sheet, null);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T00:00:00.000Z"));
    await touchCharacter(id);
    vi.useRealTimers();
    expect((await getCharacterById(id))?.lastOpenedAt).toBe("2030-01-01T00:00:00.000Z");
    await touchCharacter("ausente");
    expect(await loadAllCharacters()).toHaveLength(1);
  });

  it("creates, renames, and deletes a folder without deleting the sheet", async () => {
    const id = await addCharacter("guest-local", sheet, null);
    const folder = await addFolder("guest-local", "Mesa");
    await addFolder("other", "Deles");
    await moveCharacter(id, folder.id);
    await renameFolder(folder.id, "Mesa 2");
    expect((await loadFoldersForUser("guest-local")).map((item) => item.name)).toEqual(["Mesa 2"]);
    expect(await loadFoldersForUser("other")).toHaveLength(1);

    await deleteFolder(folder.id);
    expect(await loadFoldersForUser("guest-local")).toEqual([]);
    expect((await getCharacterById(id))?.folderId).toBeNull();
  });

  it("returns the empty list when the saved JSON is corrupt", async () => {
    memory.set(CHARS_KEY, "{");
    expect(await loadAllCharacters()).toEqual([]);
  });
});
