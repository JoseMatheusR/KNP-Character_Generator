import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/src/theme/Theme";
import { useLocalSearchParams } from "expo-router";
import { useCharacter } from "@/src/hooks/useCharacter";
import {
  ARCHETYPES,
  ATTRIBUTE_LABELS,
  COMBAT_TECHNIQUES,
  TECHNIQUE_CATEGORIES,
  TECHNIQUE_ROLL_ATTRIBUTE,
  DAMAGE_TYPES,
  NEGATIVE_CONDITIONS,
  COMBAT_CONDITIONS,
  POSITIVE_CONDITIONS,
  type ConditionEffect,
  SPECIFIC_SKILLS,
} from "@/src/domain/gameData";
import type { AttributeKey, TechniqueCategory } from "@/src/domain/character";
import {
  borrowedSkillOptions,
  extraEvadeOptions,
  extraTechniqueOptions,
  grantedTechniques,
  needsBorrowedSkill,
  needsExtraEvade,
  needsExtraTechnique,
  normalizeCharacterBuild,
} from "@/src/domain/characterBuild";
import { conditionsReplacedBy, getBuiltAttributes } from "@/src/domain/characterRules";
import { effectsForCharacter } from "@/src/domain/skillEffects";
import type { RollResult } from "@/src/domain/diceRules";
import {
  ARCHETYPE_SKILLS,
  COMBAT_TECHNIQUE_TEXT,
  SPECIFIC_SKILLS_TEXT,
  type SkillRoll,
  type SkillText,
} from "@/src/domain/skillDescriptions";
import { DiceRoller, type RollRequest } from "@/src/components/sheet/DiceRoller";
import { RisingPanel } from "@/src/components/sheet/RisingPanel";
import { SkillTextView } from "@/src/components/sheet/SkillTextView";
import { Input } from "@/src/components/ui/Input";
import { useHomebrew } from "@/src/hooks/useHomebrew";
import { cn } from "@/src/lib/cn";
import { Card, Screen, SectionHeading } from "@/src/components/ui/Screen";

type SheetPage = "mesa" | "tecnicas" | "estado" | "notas";

const PAGES: { id: SheetPage; label: string }[] = [
  { id: "mesa", label: "01_MESA" },
  { id: "tecnicas", label: "02_TÉCNICAS" },
  { id: "estado", label: "03_ESTADO" },
  { id: "notas", label: "04_NOTAS" },
];

const ATTRIBUTE_GRID: AttributeKey[][] = [
  ["foco", "vontade"],
  ["harmonia", "criatividade"],
];

function signed(value: number) {
  return value >= 0 ? `+${value}` : String(value);
}

function rollStat(roll: SkillRoll) {
  if (roll.flat) return "2d6";
  const bonus = roll.bonus ? ` +${roll.bonus}` : "";
  return `${ATTRIBUTE_LABELS[roll.attribute]}${bonus}`;
}

function ConditionChip({
  label,
  on,
  pulse,
  leaving,
  onPress,
}: {
  label: string;
  on: boolean;
  pulse: boolean;
  leaving: boolean;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!pulse) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.08, duration: 90, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 140, useNativeDriver: true }),
    ]).start();
  }, [pulse, scale]);

  useEffect(() => {
    if (!leaving) {
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }).start();
  }, [leaving, opacity]);

  return (
    <Animated.View style={{ transform: [{ scale }], opacity }}>
      <Pressable
        onPress={onPress}
        className={cn(
          "min-h-[40px] justify-center border px-3 py-2",
          on ? "border-primary bg-primary-soft" : "border-border bg-card-strong"
        )}
      >
        <Text className={cn("font-mono text-xs", on ? "text-sand" : "text-foreground")}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function SheetScreen() {
  const { colors } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const charId = id!;
  const { character, loading, saveCharacter, updateHp, toggleDamageMarker, toggleCondition, getEffectiveAttributes } =
    useCharacter(charId);
  const brew = useHomebrew();
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useState<SheetPage>("mesa");
  const [shownHp, setShownHp] = useState<number | null>(null);
  const [pulseLabel, setPulseLabel] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string[]>([]);
  const leaveX = useRef(new Animated.Value(0)).current;
  const enterX = useRef(new Animated.Value(0)).current;
  const [paneWidth, setPaneWidth] = useState(0);
  const [paneHeight, setPaneHeight] = useState(0);
  const paneHeightRef = useRef(0);
  const [outgoing, setOutgoing] = useState<SheetPage | null>(null);
  const [slideToken, setSlideToken] = useState(0);
  const direction = useRef<1 | -1>(1);
  const sliding = useRef(false);
  const awaitingLayout = useRef(false);
  const animatedToken = useRef(0);
  const dim = useRef(new Animated.Value(0)).current;
  const hpScale = useRef(new Animated.Value(1)).current;
  const previousHp = useRef<number | null>(null);
  const [hpTone, setHpTone] = useState<"up" | "down" | null>(null);
  const [check, setCheck] = useState<{ key: string; result: RollResult } | null>(null);
  const [openMove, setOpenMove] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [rollRequest, setRollRequest] = useState<RollRequest | null>(null);
  const rollToken = useRef(0);

  useEffect(() => {
    if (!character) return;
    if (editing || shownHp === null) {
      setShownHp(character.currentHp);
      return;
    }
    if (shownHp === character.currentHp) return;
    const timer = setTimeout(() => {
      setShownHp((value) => (value === null ? character.currentHp : value + Math.sign(character.currentHp - value)));
    }, 70);
    return () => clearTimeout(timer);
  }, [character, shownHp, editing]);

  useEffect(() => {
    if (!character) return;
    const previous = previousHp.current;
    previousHp.current = character.currentHp;
    if (editing || previous === null || previous === character.currentHp) return;
    setHpTone(character.currentHp < previous ? "down" : "up");
    hpScale.setValue(1.22);
    Animated.spring(hpScale, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 8 }).start();
    const clearTone = setTimeout(() => setHpTone(null), 360);
    if (previous > 0 && character.currentHp === 0) {
      dim.setValue(0);
      Animated.sequence([
        Animated.timing(dim, { toValue: 0.62, duration: 120, useNativeDriver: true }),
        Animated.timing(dim, { toValue: 0, duration: 340, useNativeDriver: true }),
      ]).start();
    }
    return () => clearTimeout(clearTone);
  }, [character, editing, dim, hpScale]);

  const showPage = (next: SheetPage) => {
    if (next === page || sliding.current || paneWidth === 0) return;
    const from = PAGES.findIndex((item) => item.id === page);
    const to = PAGES.findIndex((item) => item.id === next);
    const forward = to > from;
    direction.current = forward ? 1 : -1;
    leaveX.setValue(0);
    enterX.setValue(forward ? paneWidth : -paneWidth);
    awaitingLayout.current = true;
    sliding.current = true;
    setPaneHeight(paneHeightRef.current);
    setOutgoing(page);
    setPage(next);
  };

  const onIncomingLayout = (height: number) => {
    if (!awaitingLayout.current || height <= 0) return;
    awaitingLayout.current = false;
    setPaneHeight(height);
    setSlideToken((token) => token + 1);
  };

  useLayoutEffect(() => {
    if (slideToken === 0 || slideToken === animatedToken.current || paneWidth === 0) return;
    animatedToken.current = slideToken;
    const forward = direction.current === 1;
    leaveX.setValue(0);
    enterX.setValue(forward ? paneWidth : -paneWidth);
    Animated.parallel([
      Animated.timing(leaveX, {
        toValue: forward ? -paneWidth : paneWidth,
        duration: 140,
        useNativeDriver: true,
      }),
      Animated.timing(enterX, {
        toValue: 0,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start(() => {
      sliding.current = false;
      setOutgoing(null);
    });
  }, [enterX, leaveX, paneWidth, slideToken]);

  if (loading || !character) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const effective = getEffectiveAttributes(brew.items)!;
  const normal = getBuiltAttributes(character, brew.items);
  const skillEffects = effectsForCharacter(character, brew.items);
  const activeConditions = [
    ...character.negativeConditions,
    ...character.combatConditions,
    ...character.positiveConditions,
  ];
  const archetype = ARCHETYPES.find((a) => a.id === character.archetype);
  const specificOptions = [
    ...(SPECIFIC_SKILLS[character.archetype] || []),
    ...brew.getSpecificSkills(character.archetype).map((s) => s.name),
  ];

  const rollMove = (key: string, name: string, roll: SkillRoll, category?: TechniqueCategory) => {
    rollToken.current += 1;
    setRollRequest({
      token: rollToken.current,
      key,
      attribute: roll.attribute,
      bonus: roll.bonus,
      flat: roll.flat,
      label: name,
      category,
    });
  };

  const moveCard = (item: {
    key: string;
    category: string;
    rollCategory?: TechniqueCategory;
    name: string;
    roll?: SkillRoll;
    text?: SkillText;
    fallback?: string;
    swap?: { name: string; hint?: string; text?: SkillText; fallback?: string; onPick: () => void }[];
  }) => {
    const rolled = check?.key === item.key ? check : null;
    const roll = item.name ? item.roll : undefined;
    const hasDetails = Boolean(item.text?.complete || item.text?.partial || item.text?.failure);
    const open = openMove === item.key;
    const choices = (item.swap ?? []).filter((option) => option.name !== item.name);
    const swapping = replacing === item.key;
    const body = (
      <>
        <Text className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{item.category}</Text>
        <Text className="mt-1 font-mono text-sm font-bold text-foreground">{item.name || "Nenhuma escolhida"}</Text>
        {roll || hasDetails ? (
          <Text className="mt-2 font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
            {open ? "Toque para fechar" : "Toque para abrir"}
          </Text>
        ) : null}
        <SkillTextView
          text={item.text}
          fallback={item.fallback}
          active={rolled?.result}
          details={open}
          animateDetails={hasDetails}
        />
      </>
    );
    const swapList = editing && choices.length > 0 ? (
      <View>
        <Pressable
          onPress={() => setReplacing(swapping ? null : item.key)}
          className="mt-3 min-h-[40px] items-center justify-center border border-primary bg-primary-soft"
        >
          <Text className="font-mono text-xs font-bold text-sand">{swapping ? "FECHAR" : item.name ? "TROCAR" : "ESCOLHER"}</Text>
        </Pressable>
        <RisingPanel open={swapping}>
          <View className="gap-2 pt-2">
            {choices.map((option) => (
              <Pressable
                key={`${option.hint ?? "opcao"}-${option.name}`}
                onPress={() => {
                  option.onPick();
                  setReplacing(null);
                }}
                className="border border-border bg-card px-3 py-3"
              >
                {option.hint ? (
                  <Text className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{option.hint}</Text>
                ) : null}
                <Text className="font-mono text-sm text-foreground">{option.name}</Text>
                <SkillTextView text={option.text} fallback={option.fallback} details={false} />
              </Pressable>
            ))}
          </View>
        </RisingPanel>
      </View>
    ) : null;
    const frame = cn("border px-4 py-3", open ? "border-primary bg-primary-soft" : "border-border bg-card-strong");
    if (!roll && !hasDetails) {
      return (
        <View key={item.key} className={frame}>
          {body}
          {swapList}
        </View>
      );
    }
    return (
      <View key={item.key} className={frame}>
        <Pressable onPress={() => setOpenMove(open ? null : item.key)}>{body}</Pressable>
        {roll ? (
          <RisingPanel open={open}>
            <Pressable
              onPress={() => rollMove(item.key, item.name, roll, item.rollCategory)}
              className="mt-3 min-h-[40px] items-center justify-center border border-primary bg-primary"
            >
              <Text className="font-mono text-xs font-bold text-white">ROLAR · {rollStat(roll)}</Text>
            </Pressable>
          </RisingPanel>
        ) : null}
        {swapList}
      </View>
    );
  };

  const techniqueChoices = (category: TechniqueCategory, current: string, onPick: (name: string) => void) =>
    [...COMBAT_TECHNIQUES[category].options, ...brew.getCombatTechniques(category).map((item) => item.name)]
      .filter((name, index, all) => name !== current && all.indexOf(name) === index)
      .map((name) => ({
        name,
        text: COMBAT_TECHNIQUE_TEXT[name],
        fallback: brew.items.find((entry) => entry.name === name)?.description,
        onPick: () => onPick(name),
      }));

  const pickTechnique = (category: TechniqueCategory, name: string) => {
    saveCharacter(
      normalizeCharacterBuild({
        ...character,
        combatTechniques: { ...character.combatTechniques, [category]: name },
      })
    );
  };

  const techniqueMoves = [
    {
      key: "attack",
      category: "attack" as TechniqueCategory,
      label: COMBAT_TECHNIQUES.attack.label,
      name: character.combatTechniques.attack,
      swap: techniqueChoices("attack", character.combatTechniques.attack, (name) => pickTechnique("attack", name)),
    },
    {
      key: "defend",
      category: "defend" as TechniqueCategory,
      label: COMBAT_TECHNIQUES.defend.label,
      name: character.combatTechniques.defend,
      swap: techniqueChoices("defend", character.combatTechniques.defend, (name) => pickTechnique("defend", name)),
    },
    {
      key: "evade",
      category: "evade" as TechniqueCategory,
      label: COMBAT_TECHNIQUES.evade.label,
      name: character.combatTechniques.evade,
      swap: techniqueChoices("evade", character.combatTechniques.evade, (name) => pickTechnique("evade", name)),
    },
    ...(character.extraEvadeTechnique || (editing && needsExtraEvade(character))
      ? [{
          key: "extra-evade",
          category: "evade" as TechniqueCategory,
          label: "Evadir e Observar · extra",
          name: character.extraEvadeTechnique ?? "",
          swap: extraEvadeOptions(character.combatTechniques.evade).map((name) => ({
            name,
            text: COMBAT_TECHNIQUE_TEXT[name],
            onPick: () => saveCharacter(normalizeCharacterBuild({ ...character, extraEvadeTechnique: name })),
          })),
        }]
      : []),
    {
      key: "heal",
      category: "heal" as TechniqueCategory,
      label: COMBAT_TECHNIQUES.heal.label,
      name: character.combatTechniques.heal,
      swap: techniqueChoices("heal", character.combatTechniques.heal, (name) => pickTechnique("heal", name)),
    },
    ...(character.extraTechnique?.name || (editing && needsExtraTechnique(character))
      ? [{
          key: "extra-technique",
          category: (character.extraTechnique?.category ?? "attack") as TechniqueCategory,
          label: character.extraTechnique?.name
            ? `${COMBAT_TECHNIQUES[character.extraTechnique.category].label} · extra`
            : "Técnica extra",
          name: character.extraTechnique?.name ?? "",
          swap: TECHNIQUE_CATEGORIES.flatMap((category) =>
            extraTechniqueOptions(category, character.combatTechniques[category]).map((name) => ({
              name,
              hint: COMBAT_TECHNIQUES[category].label,
              text: COMBAT_TECHNIQUE_TEXT[name],
              onPick: () =>
                saveCharacter(normalizeCharacterBuild({ ...character, extraTechnique: { category, name } })),
            }))
          ),
        }]
      : []),
    ...grantedTechniques(character).map((technique) => ({
      key: `granted-${technique.name}`,
      category: technique.category,
      label: `Concedida · ${COMBAT_TECHNIQUES[technique.category].label}`,
      name: technique.name,
    })),
  ];

  const skillChoices = (names: string[], current: string, onPick: (name: string) => void) =>
    names
      .filter((name) => name !== current)
      .map((name) => ({
        name,
        text: ARCHETYPE_SKILLS[name] ?? SPECIFIC_SKILLS_TEXT[name],
        fallback: brew.items.find((entry) => entry.name === name)?.description,
        onPick: () => onPick(name),
      }));

  const skillMoves = [
    { key: "archetype", category: "Arquétipo", name: character.archetypeSkill },
    {
      key: "specific",
      category: "Específica",
      name: character.specificSkill,
      swap: skillChoices(specificOptions, character.specificSkill, (name) =>
        saveCharacter(normalizeCharacterBuild({ ...character, specificSkill: name }))
      ),
    },
    ...(character.borrowedSkill || (editing && needsBorrowedSkill(character.specificSkill))
      ? [{
          key: "borrowed",
          category: "Saga",
          name: character.borrowedSkill ?? "",
          swap: skillChoices(borrowedSkillOptions(character.archetype), character.borrowedSkill ?? "", (name) =>
            saveCharacter(normalizeCharacterBuild({ ...character, borrowedSkill: name }))
          ),
        }]
      : []),
  ];

  const adjustMaxHp = (delta: number) => {
    const baseHp = Math.max(1, character.baseHp + delta);
    saveCharacter({ ...character, baseHp, currentHp: Math.min(character.currentHp, baseHp) });
  };

  const adjustAttribute = (key: AttributeKey, field: "baseAttributes" | "bonusAttributes", delta: number) => {
    saveCharacter({
      ...character,
      [field]: { ...character[field], [key]: character[field][key] + delta },
    });
  };

  const attrCell = (key: AttributeKey) => {
    const changed = effective[key] !== normal[key];
    return (
      <View key={key} className="flex-1 border border-border bg-card-strong p-3">
        <Text className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {ATTRIBUTE_LABELS[key]}
        </Text>
        <View className="mt-3 flex-row items-end justify-between gap-2">
          <View>
            <Text className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Normal</Text>
            <Text className="font-mono text-xl font-bold text-foreground">{signed(normal[key])}</Text>
          </View>
          <Text className="pb-1 font-mono text-sm text-border">→</Text>
          <View className="items-end">
            <Text className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Condição</Text>
            <Text className={cn("font-mono text-xl font-bold", changed ? "text-sand" : "text-foreground")}>
              {signed(effective[key])}
            </Text>
          </View>
        </View>
        {editing ? (
          <View className="mt-3 gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="font-mono text-[10px] uppercase text-primary">Base {signed(character.baseAttributes[key])}</Text>
              <View className="flex-row gap-1">
                <Pressable className="h-9 w-9 items-center justify-center border border-border bg-muted" onPress={() => adjustAttribute(key, "baseAttributes", -1)}>
                  <Text className="text-lg text-sand">−</Text>
                </Pressable>
                <Pressable className="h-9 w-9 items-center justify-center border border-primary bg-primary-soft" onPress={() => adjustAttribute(key, "baseAttributes", 1)}>
                  <Text className="text-lg text-sand">+</Text>
                </Pressable>
              </View>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="font-mono text-[10px] uppercase text-accent">Bônus {signed(character.bonusAttributes[key])}</Text>
              <View className="flex-row gap-1">
                <Pressable className="h-9 w-9 items-center justify-center border border-border bg-muted" onPress={() => adjustAttribute(key, "bonusAttributes", -1)}>
                  <Text className="font-mono text-xs text-accent">−</Text>
                </Pressable>
                <Pressable className="h-9 w-9 items-center justify-center border border-border bg-muted" onPress={() => adjustAttribute(key, "bonusAttributes", 1)}>
                  <Text className="font-mono text-xs text-accent">+</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  const conditionBlock = (
    title: string,
    items: ConditionEffect[],
    type: "negativeConditions" | "combatConditions" | "positiveConditions"
  ) => (
    <View className="gap-2">
      <Text className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <ConditionChip
            key={item.label}
            label={item.label}
            on={character[type].includes(item.label)}
            pulse={pulseLabel === item.label}
            leaving={leaving.includes(item.label)}
            onPress={() => {
              const active = character[type].includes(item.label);
              if (active) {
                toggleCondition(type, item.label);
                return;
              }
              const dropped = conditionsReplacedBy(item.label).filter((name) =>
                [...character.negativeConditions, ...character.combatConditions, ...character.positiveConditions].includes(name)
              );
              if (dropped.length === 0) {
                toggleCondition(type, item.label);
                setPulseLabel(item.label);
                return;
              }
              setLeaving(dropped);
              setTimeout(() => {
                toggleCondition(type, item.label);
                setLeaving([]);
                setPulseLabel(item.label);
              }, 170);
            }}
          />
        ))}
      </View>
      {items
        .filter((item) => character[type].includes(item.label))
        .map((item) => (
          <Text key={`${item.label}-efeito`} className="font-mono text-xs leading-5 text-muted-foreground">
            {item.label}: {item.description}
            {item.overcome ? `\nSuperação: ${item.overcome}` : ""}
          </Text>
        ))}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
    <Screen maxWidth={800} avoidKeyboard bottomInset={64}>
      {editing ? (
        <View className="border border-accent bg-card px-4 py-3">
          <Text className="font-mono text-xs font-bold text-accent">⚠ MODO_EDIÇÃO // ATIVO</Text>
        </View>
      ) : null}
      <Card>
        <View className="flex-row justify-between items-start">
          {editing ? (
            <Input
              value={character.name}
              onChangeText={(name) => saveCharacter({ ...character, name })}
              className="mr-3 flex-1 font-display text-lg"
            />
          ) : (
            <Text className="flex-1 font-display text-2xl font-bold text-foreground">{character.name}</Text>
          )}
          <Pressable
            className="min-h-[44px] justify-center border border-primary bg-primary-soft px-3"
            onPress={() => {
              setReplacing(null);
              setEditing(!editing);
            }}
          >
            <Text className="font-mono text-xs font-bold text-sand">{editing ? "CONCLUIR" : "EDITAR"}</Text>
          </Pressable>
        </View>
        <Text className="mt-2 font-mono text-sm text-muted-foreground">
          {archetype?.name}
          {character.origin ? ` • ${character.origin}` : ""}
        </Text>
        {archetype?.dilemma ? (
          <>
            <Text className="mt-3 font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">Dilema</Text>
            <Text className="mt-1 font-mono text-sm leading-5 text-muted-foreground">{archetype.dilemma}</Text>
          </>
        ) : null}
      </Card>

      <View className="flex-row border border-border">
        {PAGES.map((item) => {
          const selected = page === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => showPage(item.id)}
              className={cn("min-h-[44px] flex-1 items-center justify-center", selected ? "bg-primary" : "bg-card")}
            >
              <Text numberOfLines={1} className={cn("font-mono text-[10px] font-bold", selected ? "text-background" : "text-muted-foreground")}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View
        style={{ overflow: "hidden", height: outgoing ? paneHeight || undefined : undefined }}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          setPaneWidth((current) => (Math.abs(width - current) < 1 ? current : width));
        }}
      >
      {(outgoing ? [outgoing, page] : [page]).map((active) => {
        const entering = Boolean(outgoing) && active === page;
        const leaving = active === outgoing;
        return (
      <Animated.View
        key={active}
        pointerEvents={leaving ? "none" : "auto"}
        style={{
          position: outgoing ? "absolute" : "relative",
          top: 0,
          left: 0,
          width: paneWidth || "100%",
          transform: [{ translateX: leaving ? leaveX : entering ? enterX : 0 }],
        }}
        onLayout={(event) => {
          const height = event.nativeEvent.layout.height;
          if (entering) {
            onIncomingLayout(height);
            return;
          }
          if (!outgoing && height > 0) paneHeightRef.current = height;
        }}
      >
      {active === "mesa" ? (
      <View className="gap-4">
      <Card className="gap-3 border-primary">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">Pontos de vida</Text>
            <Animated.Text
              className="mt-1 font-mono text-2xl font-bold"
              style={{
                color: hpTone === "down" ? colors.destructive : hpTone === "up" ? colors.success : colors.foreground,
                transform: [{ scale: editing ? 1 : hpScale }],
              }}
            >
              {shownHp ?? character.currentHp}<Text className="text-muted-foreground"> / {character.baseHp}</Text>
            </Animated.Text>
          </View>
          <View className="flex-row items-center gap-3">
            <Pressable onPress={() => updateHp(-1)} className="h-12 w-12 items-center justify-center border border-border bg-muted">
              <Text className="font-mono text-xl text-foreground">−</Text>
            </Pressable>
            <Pressable onPress={() => updateHp(1)} className="h-12 w-12 items-center justify-center border border-primary bg-primary">
              <Text className="font-mono text-xl text-white">+</Text>
            </Pressable>
          </View>
        </View>
        {editing ? (
          <View className="flex-row items-center justify-between">
            <Text className="font-mono text-[10px] uppercase text-primary">Máxima {character.baseHp}</Text>
            <View className="flex-row gap-1">
              <Pressable className="h-9 w-9 items-center justify-center border border-border bg-muted" onPress={() => adjustMaxHp(-1)}>
                <Text className="text-lg text-sand">−</Text>
              </Pressable>
              <Pressable className="h-9 w-9 items-center justify-center border border-primary bg-primary-soft" onPress={() => adjustMaxHp(1)}>
                <Text className="text-lg text-sand">+</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </Card>

      <Card>
        <SectionHeading
          title="Atributos"
          description={editing ? "Normal é base + bônus. Condição aplica os debuffs." : "Normal à esquerda, valor com condições à direita."}
        />
        <View className="mt-3 gap-2">
          {ATTRIBUTE_GRID.map((row) => (
            <View key={row.join("-")} className="flex-row gap-2">
              {row.map(attrCell)}
            </View>
          ))}
        </View>
      </Card>

      <Pressable onPress={() => showPage("estado")} className="border border-border bg-card px-4 py-3">
        <Text className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Estado ativo</Text>
        <Text className="mt-1 font-mono text-sm text-foreground">
          {activeConditions.length > 0 ? activeConditions.join(" · ") : "Nenhuma condição"}
        </Text>
      </Pressable>

      </View>
      ) : null}

      {active === "tecnicas" ? (
      <View className="gap-4">
      <Card className="gap-3">
        <SectionHeading title="Técnicas" description="Toque para abrir ou fechar. O botão rola o dado." />
        {techniqueMoves.map((item) =>
          moveCard({
            key: item.key,
            category: item.label,
            rollCategory: item.category,
            name: item.name,
            roll: item.name ? { attribute: TECHNIQUE_ROLL_ATTRIBUTE[item.category] } : undefined,
            text: COMBAT_TECHNIQUE_TEXT[item.name],
            fallback: brew.items.find((entry) => entry.name === item.name)?.description,
            swap: "swap" in item ? item.swap : undefined,
          })
        )}
      </Card>

      <Card className="gap-3">
        <SectionHeading title="Perícias" description="Toque para abrir ou fechar. O botão rola, quando a perícia pede teste." />
        {skillMoves.map((item) => {
          const text = ARCHETYPE_SKILLS[item.name] ?? SPECIFIC_SKILLS_TEXT[item.name];
          return moveCard({
            key: item.key,
            category: item.category,
            name: item.name,
            roll: text?.roll,
            text,
            fallback: brew.items.find((entry) => entry.name === item.name)?.description,
            swap: "swap" in item ? item.swap : undefined,
          });
        })}
      </Card>
      </View>
      ) : null}

      {active === "estado" ? (
      <View className="gap-4">
      <Card className="gap-5">
        <SectionHeading title="Condições" description="Toque para ativar ou remover." />
        {conditionBlock("Negativas", NEGATIVE_CONDITIONS, "negativeConditions")}
        {conditionBlock("Combate", COMBAT_CONDITIONS, "combatConditions")}
        {conditionBlock("Positivas", POSITIVE_CONDITIONS, "positiveConditions")}
      </Card>

      <Card className="gap-3">
        <SectionHeading title="Marcadores de dano" />
        <View className="flex-row flex-wrap gap-2">
          {DAMAGE_TYPES.map((d) => {
            const on = character.damageMarkers.includes(d);
            return (
              <Pressable
                key={d}
                onPress={() => toggleDamageMarker(d)}
                className={cn("min-h-[40px] justify-center border px-3 py-2", on ? "border-destructive bg-card-strong" : "border-border")}
              >
                <Text className={cn("font-mono text-xs", on ? "text-destructive" : "text-foreground")}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      </View>
      ) : null}

      {active === "notas" ? (
      <Card>
        <SectionHeading title="Notas" description="Sessão, inventário, contatos." />
        <Input
          multiline
          value={character.notes || ""}
          onChangeText={(notes) => saveCharacter({ ...character, notes })}
          placeholder="Anotações da sessão, inventário, contatos..."
          className="mt-3 min-h-[280px]"
        />
      </Card>
      ) : null}
      </Animated.View>
        );
      })}
      </View>
    </Screen>
    <DiceRoller
      attributes={effective}
      conditions={activeConditions}
      effects={skillEffects}
      request={rollRequest}
      onSettled={(roll) => {
        if (roll.key) setCheck({ key: roll.key, result: roll.result });
      }}
    />
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#000", opacity: dim }]} />
    </View>
  );
}
