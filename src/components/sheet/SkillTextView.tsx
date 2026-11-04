import { Text, View } from "react-native";
import type { RollResult } from "@/src/domain/diceRules";
import type { SkillText } from "@/src/domain/skillDescriptions";
import { RisingPanel } from "@/src/components/sheet/RisingPanel";
import { cn } from "@/src/lib/cn";

const BANDS: { key: "complete" | "partial" | "failure"; label: string; result: RollResult; color: string }[] = [
  { key: "complete", label: "Sucesso Completo", result: "SUCESSO COMPLETO", color: "#9FBA72" },
  { key: "partial", label: "Sucesso Parcial", result: "SUCESSO PARCIAL", color: "#D7A63B" },
  { key: "failure", label: "Falha", result: "FALHA", color: "#E05A47" },
];

export function SkillTextView({
  text,
  fallback,
  active,
  details = true,
  animateDetails = false,
}: {
  text?: SkillText;
  fallback?: string;
  active?: RollResult | null;
  details?: boolean;
  animateDetails?: boolean;
}) {
  if (!text) {
    if (!fallback) return null;
    return <Text className="mt-2 font-mono text-xs leading-5 text-muted-foreground">{fallback}</Text>;
  }

  const bands = BANDS.filter((band) => text[band.key]);
  const detail = bands.length > 0 && (animateDetails || details) ? (
    <View className="gap-2 pt-2">
      {bands.map((band) => {
        const on = active === band.result;
        return (
          <View key={band.key} className="gap-1">
            <Text className="font-mono text-xs font-bold" style={{ color: on ? band.color : "#E0BE83" }}>
              {band.label}
            </Text>
            <Text
              className={cn("font-mono text-xs leading-5", on ? "text-foreground" : "text-muted-foreground")}
              style={on ? { color: band.color } : undefined}
            >
              {text[band.key]}
            </Text>
          </View>
        );
      })}
    </View>
  ) : null;

  return (
    <View className="mt-2">
      {text.description ? (
        <Text className="font-mono text-xs leading-5 text-muted-foreground">{text.description}</Text>
      ) : null}
      {animateDetails ? <RisingPanel open={details}>{detail}</RisingPanel> : details ? detail : null}
    </View>
  );
}
