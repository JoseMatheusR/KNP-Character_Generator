import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

export const LIFT = { duration: 320, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;

export function RisingPanel({
  open,
  children,
  onSettled,
}: {
  open: boolean;
  children: ReactNode;
  onSettled?: (open: boolean) => void;
}) {
  const progress = useSharedValue(open ? 1 : 0);
  const measured = useSharedValue(0);
  const onSettledRef = useRef(onSettled);

  useEffect(() => {
    onSettledRef.current = onSettled;
  }, [onSettled]);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, LIFT, (finished) => {
      if (finished && onSettledRef.current) runOnJS(onSettledRef.current)(open);
    });
  }, [open, progress]);

  const clipStyle = useAnimatedStyle(() => {
    if (measured.value === 0) {
      return progress.value === 0 ? { height: 0, overflow: "hidden" as const } : { overflow: "hidden" as const };
    }
    return { height: progress.value * measured.value, overflow: "hidden" as const };
  });

  return (
    <Animated.View style={clipStyle}>
      <View
        collapsable={false}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
        onLayout={(event) => {
          const next = event.nativeEvent.layout.height;
          if (next > 0) measured.value = next;
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

/** Collapses in-flow content. Use this inside a panel that is already open. */
export function CollapsingBlock({
  collapsed,
  onCollapsed,
  children,
}: {
  collapsed: boolean;
  onCollapsed?: () => void;
  children: ReactNode;
}) {
  const progress = useSharedValue(collapsed ? 0 : 1);
  const measured = useSharedValue(0);
  const onCollapsedRef = useRef(onCollapsed);

  useEffect(() => {
    onCollapsedRef.current = onCollapsed;
  }, [onCollapsed]);

  useEffect(() => {
    if (!collapsed) measured.value = 0;
    progress.value = withTiming(collapsed ? 0 : 1, LIFT, (finished) => {
      if (finished && collapsed && onCollapsedRef.current) runOnJS(onCollapsedRef.current)();
    });
  }, [collapsed, measured, progress]);

  const clipStyle = useAnimatedStyle(() => ({
    overflow: "hidden" as const,
    height: measured.value === 0 ? undefined : measured.value * progress.value,
  }));

  return (
    <Animated.View style={clipStyle}>
      <View
        collapsable={false}
        onLayout={(event) => {
          const next = event.nativeEvent.layout.height;
          if (next > 0 && progress.value > 0.98) measured.value = next;
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}
