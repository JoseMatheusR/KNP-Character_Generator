import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useHomebrew } from "@/src/hooks/useHomebrew";
import type { HomebrewSkill } from "@/src/storage/homebrew";
import type { AttributeKey, Attributes } from "@/src/domain/character";
import { ARCHETYPES, ATTRIBUTE_LABELS } from "@/src/domain/gameData";
import { parseSkillEffect, type RollScope, type SkillEffect } from "@/src/domain/skillEffects";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Card, Screen, SectionHeading } from "@/src/components/ui/Screen";
import { cn } from "@/src/lib/cn";

const TYPES: { value: HomebrewSkill["type"]; label: string }[] = [
  { value: "specific", label: "Perícia específica" },
  { value: "combat-attack", label: "Atacar" },
  { value: "combat-evade", label: "Evadir" },
  { value: "combat-defend", label: "Defender" },
  { value: "combat-heal", label: "Curar" },
];

const ATTRIBUTE_KEYS: AttributeKey[] = ["foco", "vontade", "harmonia", "criatividade"];
const EMPTY_ATTRIBUTES: Attributes = { foco: 0, vontade: 0, harmonia: 0, criatividade: 0 };

const SCOPES: { value: RollScope; label: string }[] = [
  { value: "any", label: "Qualquer" },
  { value: "foco", label: "Foco" },
  { value: "vontade", label: "Vontade" },
  { value: "harmonia", label: "Harmonia" },
  { value: "criatividade", label: "Criatividade" },
  { value: "attack", label: "Atacar" },
  { value: "defend", label: "Defender" },
  { value: "evade", label: "Evadir" },
  { value: "heal", label: "Curar" },
];

function signed(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function effectSummary(effects: SkillEffect): string {
  const parts: string[] = [];
  for (const key of ATTRIBUTE_KEYS) {
    const value = effects.attributes?.[key];
    if (value) parts.push(`${ATTRIBUTE_LABELS[key]} ${signed(value)}`);
  }
  for (const roll of effects.rolls ?? []) {
    const label = SCOPES.find((scope) => scope.value === roll.scope)?.label ?? roll.scope;
    parts.push(`rolagem ${label} ${signed(roll.bonus)}`);
  }
  return parts.join(" · ");
}

function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <Pressable
        accessibilityLabel="Diminuir"
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
        className={cn("h-11 w-11 items-center justify-center border border-border bg-muted", value <= min && "opacity-40")}
      >
        <Text className="font-mono text-lg text-foreground">−</Text>
      </Pressable>
      <Text className="min-w-[36px] text-center font-mono text-sm font-bold text-foreground">{signed(value)}</Text>
      <Pressable
        accessibilityLabel="Aumentar"
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
        className={cn(
          "h-11 w-11 items-center justify-center border border-primary bg-primary-soft",
          value >= max && "opacity-40"
        )}
      >
        <Text className="font-mono text-lg text-sand">+</Text>
      </Pressable>
    </View>
  );
}

export default function HomebrewScreen() {
  const brew = useHomebrew();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<HomebrewSkill["type"]>("specific");
  const [archetypeId, setArchetypeId] = useState<string | undefined>();
  const [attrBonus, setAttrBonus] = useState<Attributes>({ ...EMPTY_ATTRIBUTES });
  const [rollRows, setRollRows] = useState<{ scope: RollScope; bonus: number }[]>([]);

  const handleAdd = async () => {
    if (!name.trim()) return;
    const effects = parseSkillEffect({
      attributes: attrBonus,
      rolls: rollRows,
    });
    await brew.add({
      name: name.trim(),
      description: description.trim(),
      type,
      archetypeId: type === "specific" ? archetypeId : undefined,
      ...(effects ? { effects } : {}),
    });
    setName("");
    setDescription("");
    setArchetypeId(undefined);
    setAttrBonus({ ...EMPTY_ATTRIBUTES });
    setRollRows([]);
  };

  return (
    <Screen avoidKeyboard>
      <View className="gap-1 py-2">
        <Text className="font-display text-2xl font-bold text-foreground">{"> EDITAR_PROTOCOLOS"}</Text>
        <Text className="font-mono text-sm leading-5 text-muted-foreground">
          Crie perícias e técnicas próprias. Elas aparecerão na criação e na ficha dos personagens.
        </Text>
      </View>

      <Card className="gap-4">
        <SectionHeading title="Nova habilidade" description="Preencha um nome e escolha onde ela será usada." />
        <Input placeholder="Nome da habilidade" value={name} onChangeText={setName} />
        <Input
          placeholder="Descrição"
          value={description}
          onChangeText={setDescription}
          multiline
          className="min-h-[96px]"
        />
        <Text className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">Tipo</Text>
        <View className="flex-row flex-wrap gap-2">
          {TYPES.map((t) => (
            <Pressable
              key={t.value}
              onPress={() => setType(t.value)}
              className={cn(
                "min-h-[44px] justify-center border px-3 py-2",
                type === t.value ? "border-primary bg-primary-soft" : "border-border bg-card-strong"
              )}
            >
              <Text className={cn("font-mono text-xs", type === t.value ? "text-sand" : "text-foreground")}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {type === "specific" && (
          <View className="gap-2">
            <Text className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Arquétipo (opcional)
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Pressable
                onPress={() => setArchetypeId(undefined)}
                className={cn("min-h-[40px] justify-center border px-3", !archetypeId ? "border-primary bg-primary-soft" : "border-border")}
              >
                <Text className="font-mono text-xs text-foreground">Todos</Text>
              </Pressable>
              {ARCHETYPES.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => setArchetypeId(a.id)}
                  className={cn("min-h-[40px] justify-center border px-3", archetypeId === a.id ? "border-primary bg-primary-soft" : "border-border")}
                >
                  <Text className="font-mono text-xs text-foreground">{a.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        <Text className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">Atributos</Text>
        <View className="gap-2">
          {ATTRIBUTE_KEYS.map((key) => (
            <View key={key} className="flex-row items-center justify-between gap-3">
              <Text className="font-mono text-sm text-foreground">{ATTRIBUTE_LABELS[key]}</Text>
              <Stepper
                value={attrBonus[key]}
                min={-3}
                max={3}
                onChange={(value) => setAttrBonus((current) => ({ ...current, [key]: value }))}
              />
            </View>
          ))}
        </View>
        <Text className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">Rolagens</Text>
        {rollRows.map((row, index) => (
          <View key={index} className="gap-2 border border-border bg-card-strong p-3">
            <View className="flex-row items-center justify-between">
              <Stepper
                value={row.bonus}
                min={-5}
                max={5}
                onChange={(bonus) =>
                  setRollRows((rows) => rows.map((item, itemIndex) => (itemIndex === index ? { ...item, bonus } : item)))
                }
              />
              <Pressable
                onPress={() => setRollRows((rows) => rows.filter((_, itemIndex) => itemIndex !== index))}
                className="min-h-[44px] justify-center px-2"
              >
                <Text className="font-mono text-xs text-destructive">Remover</Text>
              </Pressable>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {SCOPES.map((scope) => (
                <Pressable
                  key={scope.value}
                  onPress={() =>
                    setRollRows((rows) =>
                      rows.map((item, itemIndex) => (itemIndex === index ? { ...item, scope: scope.value } : item))
                    )
                  }
                  className={cn(
                    "min-h-[40px] justify-center border px-3",
                    row.scope === scope.value ? "border-primary bg-primary-soft" : "border-border"
                  )}
                >
                  <Text className={cn("font-mono text-xs", row.scope === scope.value ? "text-sand" : "text-foreground")}>
                    {scope.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        {rollRows.length < 4 ? (
          <Button
            label="Adicionar rolagem"
            variant="outline"
            onPress={() => setRollRows((rows) => [...rows, { scope: "any", bonus: 0 }])}
          />
        ) : null}
        <Button label="Adicionar habilidade" disabled={!name.trim()} onPress={handleAdd} />
      </Card>

      {brew.items.length > 0 ? <SectionHeading title={`Criadas (${brew.items.length})`} /> : null}
      {brew.items.map((item) => (
        <Card key={item.id} className="gap-2">
          <Text className="font-display text-base font-bold text-foreground">{item.name}</Text>
          <Text className="font-mono text-xs uppercase tracking-wider text-primary">{item.type}</Text>
          {item.effects ? (
            <Text className="font-mono text-xs leading-5 text-sand">{effectSummary(item.effects)}</Text>
          ) : null}
          {item.description ? (
            <Text className="font-mono text-sm leading-5 text-muted-foreground">{item.description}</Text>
          ) : null}
          <Button
            label="Remover"
            variant="ghost"
            textClassName="text-destructive"
            className="mt-2"
            onPress={() =>
              Alert.alert("Remover?", item.name, [
                { text: "Cancelar", style: "cancel" },
                { text: "Remover", style: "destructive", onPress: () => brew.remove(item.id) },
              ])
            }
          />
        </Card>
      ))}
      {brew.items.length === 0 ? (
        <Card className="items-center border-dashed py-8">
          <Text className="font-mono text-sm text-muted-foreground">Nenhuma habilidade customizada ainda.</Text>
        </Card>
      ) : null}
    </Screen>
  );
}
