import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { CollapsingBlock, LIFT, RisingPanel } from "@/src/components/sheet/RisingPanel";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AttributeKey, Attributes, TechniqueCategory } from "@/src/domain/character";
import { ATTRIBUTE_LABELS } from "@/src/domain/gameData";
import { roll2d6, rollResultFromTotal, type RollResult } from "@/src/domain/diceRules";
import { composeRollModifier, type SkillEffect } from "@/src/domain/skillEffects";
import * as rollStorage from "@/src/storage/rollHistory";
import type { RollEntry } from "@/src/storage/rollHistory";
import { Button } from "@/src/components/ui/Button";
import { cn } from "@/src/lib/cn";
import { useAppTheme } from "@/src/theme/Theme";

const ATTRIBUTE_KEYS: AttributeKey[] = ["foco", "vontade", "harmonia", "criatividade"];

function signed(value: number) {
  return value >= 0 ? `+${value}` : String(value);
}

const RESULT_COLOR: Record<string, string> = {
  FALHA: "#E05A47",
  "SUCESSO PARCIAL": "#D7A63B",
  "SUCESSO COMPLETO": "#9FBA72",
};

const PIP_CELLS: Record<number, boolean[]> = {
  1: [false, false, false, false, true, false, false, false, false],
  2: [true, false, false, false, false, false, false, false, true],
  3: [true, false, false, false, true, false, false, false, true],
  4: [true, false, true, false, false, false, true, false, true],
  5: [true, false, true, false, true, false, true, false, true],
  6: [true, false, true, true, false, true, true, false, true],
};

export interface RollRequest {
  token: number;
  key?: string;
  attribute: AttributeKey;
  bonus?: number;
  flat?: boolean;
  label: string;
  category?: TechniqueCategory;
}

export interface SettledRoll {
  key?: string;
  d1: number;
  d2: number;
  modifier: number;
  total: number;
  result: RollResult;
  label: string;
}

function DieFace({ value, tumbling }: { value: number; tumbling: boolean }) {
  const { colors } = useAppTheme();
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (!tumbling) {
      tilt.value = withTiming(0, { duration: 90, reduceMotion: ReduceMotion.Never });
      return;
    }
    tilt.value = withTiming(1, { duration: 90, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) tilt.value = withTiming(0, { duration: 90, reduceMotion: ReduceMotion.Never });
    });
  }, [tilt, tumbling, value]);

  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.value * 14}deg` }],
  }));
  const pips = PIP_CELLS[value] ?? PIP_CELLS[1];
  const size = 72;
  const pad = 10;
  const cell = (size - pad * 2) / 3;
  const pip = 12;

  return (
    <Animated.View
      style={[
        faceStyle,
        {
        width: size,
        height: size,
        borderWidth: 1,
        borderColor: colors.sand,
        backgroundColor: colors.cardStrong,
      },
      ]}
    >
      {pips.map((filled, index) => {
        if (!filled) return null;
        const column = index % 3;
        const row = Math.floor(index / 3);
        return (
          <View
            key={index}
            style={{
              position: "absolute",
              width: pip,
              height: pip,
              left: pad + column * cell + (cell - pip) / 2,
              top: pad + row * cell + (cell - pip) / 2,
              backgroundColor: colors.sand,
            }}
          />
        );
      })}
    </Animated.View>
  );
}

export function DiceRoller({
  attributes,
  conditions,
  effects = [],
  request,
  onSettled,
}: {
  attributes: Attributes;
  conditions: string[];
  effects?: SkillEffect[];
  request?: RollRequest | null;
  onSettled?: (roll: SettledRoll) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [attribute, setAttribute] = useState<AttributeKey>("foco");
  const [pin, setPin] = useState<{ bonus: number; flat: boolean; label: string; category?: TechniqueCategory } | null>(null);
  const [result, setResult] = useState<{ d1: number; d2: number; modifier: number; total: number; label: string } | null>(null);
  const [faces, setFaces] = useState<[number, number]>([6, 6]);
  const [rolling, setRolling] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [hidingEntries, setHidingEntries] = useState(false);
  const hidingEntriesRef = useRef(false);
  const [entries, setEntries] = useState<RollEntry[]>([]);
  hidingEntriesRef.current = hidingEntries;
  const resultOpacity = useSharedValue(0);
  const progress = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const shownHeight = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastToken = useRef(0);
  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  }, [onSettled]);

  const loadHistory = useCallback(async () => {
    setEntries(await rollStorage.loadRollHistory());
  }, []);

  const rollNow = useCallback(
    (spec: {
      attribute: AttributeKey;
      bonus: number;
      flat: boolean;
      label: string;
      key?: string;
      category?: TechniqueCategory;
    }) => {
      const mod = spec.flat
        ? spec.bonus
        : composeRollModifier({
            attribute: spec.attribute,
            attributeValue: attributes[spec.attribute],
            conditions,
            category: spec.category,
            skillBonus: spec.bonus,
            effects,
          });
      const { d1, d2, total } = roll2d6(mod);
      if (timer.current) clearInterval(timer.current);
      setFaces([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
      setRolling(true);
      setResult(null);
      let ticks = 0;
      timer.current = setInterval(() => {
        ticks += 1;
        if (ticks < 6) {
          setFaces([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
          return;
        }
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setFaces([d1, d2]);
        resultOpacity.value = 0;
        setResult({ d1, d2, modifier: mod, total, label: spec.label });
        resultOpacity.value = withTiming(1, LIFT);
        setRolling(false);
        const settled = { ...spec, d1, d2, modifier: mod, total, result: rollResultFromTotal(total) };
        onSettledRef.current?.(settled);
        void rollStorage.addRoll(d1, d2, { attribute: spec.label, modifier: mod }).then(loadHistory);
      }, 220);
    },
    [attributes, conditions, effects, loadHistory, resultOpacity]
  );

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, LIFT);
  }, [open, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));
  const clipStyle = useAnimatedStyle(() => ({
    height: progress.value * shownHeight.value,
  }));
  const resultStyle = useAnimatedStyle(() => ({
    opacity: resultOpacity.value,
    transform: [{ translateY: (1 - resultOpacity.value) * 18 }],
  }));

  useEffect(() => {
    if (!request || request.token === lastToken.current) return;
    lastToken.current = request.token;
    const next = {
      attribute: request.attribute,
      bonus: request.bonus ?? 0,
      flat: Boolean(request.flat),
      label: request.label,
      key: request.key,
      category: request.category,
    };
    setAttribute(next.attribute);
    setPin({ bonus: next.bonus, flat: next.flat, label: next.label, category: next.category });
    setOpen(true);
    rollNow(next);
  }, [request, rollNow]);

  const label = result ? rollResultFromTotal(result.total) : null;
  const barTitle = pin?.label ?? "2d6";

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents={open ? "auto" : "none"} style={[StyleSheet.absoluteFill, backdropStyle]}>
        <Pressable accessibilityLabel="Fechar rolagem" style={StyleSheet.absoluteFill} onPress={() => setOpen(false)}>
          <View className="flex-1 bg-black/55" />
        </Pressable>
      </Animated.View>
      <View className="mt-auto border-t border-primary bg-card" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
        <Animated.View style={[{ overflow: "hidden" }, clipStyle]}>
          <View
            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
            collapsable={false}
            onLayout={(event) => {
              const next = event.nativeEvent.layout.height;
              if (next <= 0 || Math.abs(next - contentHeight.value) < 1) return;
              contentHeight.value = next;
              shownHeight.value = shownHeight.value === 0 ? next : withTiming(next, LIFT);
            }}
          >
            <ScrollView style={{ maxHeight: height * 0.62 }} contentContainerStyle={{ gap: 16, padding: 16 }} keyboardShouldPersistTaps="handled">
              <Text className="font-mono text-xs leading-5 text-muted-foreground">
                {pin ? `${pin.label} · ${pin.flat ? "2d6" : ATTRIBUTE_LABELS[attribute]}${pin.bonus ? ` +${pin.bonus}` : ""}` : "Soma os 2d6 ao atributo efetivo."}
              </Text>
              <View className="flex-row gap-2">
                {ATTRIBUTE_KEYS.map((key) => {
                  const selected = attribute === key && !pin?.flat;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => {
                        setAttribute(key);
                        setPin(null);
                      }}
                      className={cn(
                        "min-h-[52px] flex-1 items-center justify-center border px-1 py-2",
                        selected ? "border-primary bg-primary-soft" : "border-border bg-card-strong"
                      )}
                    >
                      <Text className={cn("font-mono text-[10px] font-bold", selected ? "text-sand" : "text-muted-foreground")}>
                        {ATTRIBUTE_LABELS[key].toUpperCase()}
                      </Text>
                      <Text className="mt-1 font-mono text-sm font-bold text-foreground">{signed(attributes[key])}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                onPress={() =>
                  rollNow({
                    attribute,
                    bonus: pin?.bonus ?? 0,
                    flat: Boolean(pin?.flat),
                    label: pin?.label ?? ATTRIBUTE_LABELS[attribute],
                    category: pin?.category,
                  })
                }
                disabled={rolling}
                className="min-h-[120px] items-center justify-center border border-primary bg-primary-soft py-4"
              >
                <View className="flex-row items-center gap-3">
                  <DieFace value={faces[0]} tumbling={rolling} />
                  <DieFace value={faces[1]} tumbling={rolling} />
                </View>
                {result && !rolling && label ? (
                  <Animated.View style={[{ marginTop: 12, alignItems: "center" }, resultStyle]}>
                    <Text className="font-mono text-sm text-foreground">
                      {`${signed(result.modifier)} · total ${result.total}`}
                    </Text>
                    <Text
                      className="mt-1 font-mono text-sm font-bold"
                      style={{ color: RESULT_COLOR[label] }}
                    >
                      {label}
                    </Text>
                  </Animated.View>
                ) : null}
              </Pressable>
              <View>
              <Pressable
                className="min-h-[40px] items-center justify-center border border-border bg-muted"
                onPress={async () => {
                  if (!showHistory) await loadHistory();
                  setShowHistory((shown) => !shown);
                }}
              >
                <Text className="font-mono text-xs font-bold text-muted-foreground">{showHistory ? "Fechar histórico" : "Histórico"}</Text>
              </Pressable>
              <RisingPanel open={showHistory}>
                <View className="mt-2 overflow-hidden border border-border bg-card-strong">
                  <CollapsingBlock
                    collapsed={hidingEntries}
                    onCollapsed={() => {
                      if (!hidingEntriesRef.current) return;
                      setEntries([]);
                      setHidingEntries(false);
                    }}
                  >
                    {entries.length === 0 ? (
                      <Text className="px-3 py-4 text-center font-mono text-xs text-muted-foreground">Nenhuma rolagem</Text>
                    ) : (
                      entries.slice(0, 10).map((entry) => (
                        <Text key={entry.id} className="px-3 py-2 font-mono text-xs leading-5" style={{ color: RESULT_COLOR[entry.result] ?? "#B5A68F" }}>
                          {entry.d1}+{entry.d2}
                          {entry.modifier !== undefined ? ` ${entry.modifier >= 0 ? "+" : ""}${entry.modifier}` : ""}={entry.total}
                          {entry.attribute ? ` ${entry.attribute}` : ""} — {entry.result}
                        </Text>
                      ))
                    )}
                  </CollapsingBlock>
                  <Button
                    label="Limpar histórico"
                    variant="ghost"
                    textClassName="text-destructive"
                    disabled={hidingEntries || entries.length === 0}
                    onPress={async () => {
                      await rollStorage.clearRollHistory();
                      setHidingEntries(true);
                    }}
                  />
                </View>
              </RisingPanel>
              </View>
            </ScrollView>
          </View>
        </Animated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((current) => !current)}
          className="min-h-[52px] flex-row items-center justify-between px-4"
        >
          <Text className="font-mono text-xs font-bold uppercase tracking-wider text-sand">{open ? "Fechar" : "Rolar"}</Text>
          <Text className="mx-3 flex-1 text-center font-mono text-sm font-bold text-foreground" numberOfLines={1}>
            {barTitle}
          </Text>
          <Text className="font-mono text-xs font-bold" style={{ color: label ? RESULT_COLOR[label] : "#B5A68F" }}>
            {result && !rolling ? `${result.total} · ${label}` : "2d6"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
