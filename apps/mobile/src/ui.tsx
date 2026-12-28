import { ItemMenu, type MenuItem } from "@/item-menu";
import { Stack } from "expo-router/stack";
import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SegmentedControl } from "@expo/ui/community/segmented-control";
import { MenuView, type MenuAction } from "@expo/ui/community/menu";
import type { IconName } from "@miracalle/contracts/icons.ts";

export const c = {
  paper: "#f3f5f8",
  ink: "#131c2e",
  blue: "#1649df",
  muted: "#536178",
  line: "#dfe4eb",
  white: "#ffffff",
  amber: "#ffad14",
  pale: "#e7edff",
  red: "#b32030",
  mint: "#daefe6",
};
export const s = StyleSheet.create({
  body: { color: c.ink, fontSize: 17, lineHeight: 23 },
  note: { color: c.muted, fontSize: 14, lineHeight: 20 },
  label: { fontWeight: "600", color: c.ink, fontSize: 16, lineHeight: 22 },
  h1: { fontWeight: "700", color: c.ink, fontSize: 32, lineHeight: 38, letterSpacing: -0.9 },
  h2: { fontWeight: "600", color: c.ink, fontSize: 21, lineHeight: 26, letterSpacing: -0.4 },
  tag: { fontWeight: "600", fontSize: 14, lineHeight: 20, color: c.muted },
  field: {
    backgroundColor: c.white,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 14,
    color: c.ink,
    fontSize: 17,
    minHeight: 50,
  },
  card: { backgroundColor: c.white, borderRadius: 17, padding: 16, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  group: { gap: 9 },
  section: { gap: 14 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.line },
  grow: { flex: 1 },
  link: { fontWeight: "600", fontSize: 16, lineHeight: 22, color: c.blue },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hit: { minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" },
  block: { backgroundColor: c.white, borderRadius: 16, paddingHorizontal: 15 },
});
const symbols: Record<IconName, [SFSymbol, AndroidSymbol]> = {
  search: ["magnifyingglass", "search"],
  arrow: ["arrow.right", "arrow_forward"],
  back: ["chevron.left", "arrow_back"],
  next: ["chevron.right", "chevron_right"],
  home: ["house", "home"],
  pin: ["mappin.and.ellipse", "location_on"],
  camera: ["camera", "photo_camera"],
  activity: ["clock", "schedule"],
  compare: ["arrow.left.arrow.right", "compare_arrows"],
  report: ["exclamationmark.triangle", "warning"],
  plus: ["plus", "add"],
  close: ["xmark", "close"],
  check: ["checkmark", "check"],
  save: ["bookmark", "bookmark"],
  share: ["square.and.arrow.up", "share"],
  image: ["photo", "image"],
  chart: ["chart.bar", "bar_chart"],
  info: ["info.circle", "info"],
  water: ["drop", "water_drop"],
  light: ["lightbulb", "lightbulb"],
  download: ["arrow.down.to.line", "download"],
  external: ["arrow.up.right", "open_in_new"],
  book: ["book", "menu_book"],
  menu: ["line.3.horizontal", "menu"],
  shield: ["checkmark.shield", "verified_user"],
  flag: ["flag", "flag"],
  trash: ["trash", "delete"],
  drain: ["square.grid.3x3", "grid_on"],
  road: ["road.lanes", "add_road"],
  target: ["location", "my_location"],
  heat: ["flame", "local_fire_department"],
  layers: ["square.3.layers.3d", "layers"],
  minus: ["minus", "remove"],
  more: ["ellipsis", "more_vert"],
  down: ["chevron.down", "expand_more"],
  list: ["list.bullet", "list"],
};
export function Icon({
  name,
  size = 22,
  color = c.ink,
  filled = false,
}: {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
}) {
  const [ios, android] = symbols[name];
  return (
    <SymbolView
      name={{ ios: name === "save" && filled ? "bookmark.fill" : ios, android }}
      size={size}
      tintColor={color}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    />
  );
}
const glass = Platform.OS === "ios" && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
export function Surface({
  children,
  style,
  tint,
  active = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: string;
  active?: boolean;
}) {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (!glass) return;
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduce);
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setReduce);
    return () => sub.remove();
  }, []);
  return glass && !reduce ? (
    <GlassView glassEffectStyle="regular" colorScheme="light" isInteractive={active} tintColor={tint} style={style}>
      {children}
    </GlassView>
  ) : (
    <View style={[{ backgroundColor: tint ?? c.white }, style]}>{children}</View>
  );
}
type ActionProps = { label: string; onPress: () => void; icon?: IconName; testID?: string; disabled?: boolean };
export function Button({
  label,
  icon,
  onPress,
  testID,
  disabled,
  kind = "main",
  style,
}: ActionProps & { kind?: "main" | "light" | "plain" | "danger"; style?: ViewStyle }) {
  const color = kind === "main" ? c.white : kind === "danger" ? c.red : c.blue;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          opacity: disabled ? 0.45 : pressed ? 0.65 : 1,
          justifyContent: "center",
          minHeight: 48,
          borderRadius: 15,
          paddingHorizontal: kind === "plain" ? 0 : 14,
          paddingVertical: 11,
          backgroundColor:
            kind === "main" ? c.blue : kind === "light" ? c.pale : kind === "danger" ? "#fff0f2" : "transparent",
        },
        style,
      ]}
    >
      {icon && <Icon name={icon} color={color} size={20} />}
      <Text style={[s.label, { color, flexShrink: 1, textAlign: "center" }]}>{label}</Text>
    </Pressable>
  );
}
export function Circle({
  label,
  icon = "next",
  onPress,
  testID,
  selected = false,
  disabled = false,
}: ActionProps & { selected?: boolean }) {
  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        s.hit,
        {
          opacity: disabled ? 0.35 : 1,
          borderRadius: 22,
          backgroundColor: pressed || selected ? c.pale : "transparent",
        },
      ]}
    >
      <Icon name={icon} color={selected ? c.blue : c.ink} filled={selected} />
    </Pressable>
  );
}
export function Segments({
  options,
  index,
  onChange,
  testID,
}: {
  options: string[];
  index: number;
  onChange: (i: number) => void;
  testID?: string;
}) {
  return (
    <SegmentedControl
      testID={testID}
      appearance="light"
      values={options}
      selectedIndex={index}
      onValueChange={(v) => onChange(options.indexOf(v))}
      style={{ height: 44 }}
    />
  );
}
type SelectProps = {
  title: string;
  options: string[];
  index: number;
  onChange: (i: number) => void;
  testID?: string;
  compact?: boolean;
  icon?: IconName;
  smart?: { active: boolean; choose: () => void };
};
export function Select({ title, options, index, onChange, testID, compact = false, icon, smart }: SelectProps) {
  const [width, setWidth] = useState<number>();
  const stretch = !compact && Platform.OS === "android";
  const choices: MenuAction[] = options.map((option, i) => ({
    id: String(i),
    title: option,
    state: !smart?.active && index === i ? "on" : "off",
  }));
  const actions: MenuAction[] = smart
    ? [
        { id: "smart", title: "Inteligente", state: smart.active ? "on" : "off", image: "camera.viewfinder" },
        { id: "categories", title: "Categorías", displayInline: true, subactions: choices },
      ]
    : choices;
  const selected = smart?.active ? "Inteligente" : (options[index] ?? "Elegir categoría");
  const menu = (
    <MenuView
      colorScheme="light"
      actions={actions}
      onPressAction={({ nativeEvent: { event } }) => {
        if (event === "smart") {
          smart?.choose();
          return;
        }
        const choice = choices.findIndex((action) => action.id === event);
        if (choice >= 0) onChange(choice);
      }}
    >
      <View
        testID={testID}
        accessible
        accessibilityRole="button"
        accessibilityLabel={title + ", " + selected}
        style={[
          s.row,
          compact
            ? { minHeight: 46, paddingHorizontal: 13, justifyContent: "center", gap: 6 }
            : [s.field, { paddingVertical: 12, width }],
        ]}
      >
        {icon && <Icon name={icon} size={20} color={c.ink} />}
        {!compact && <Text style={[s.body, s.grow]}>{title}</Text>}
        <Text
          numberOfLines={compact ? 1 : 2}
          style={[compact ? s.label : s.body, { color: compact ? c.ink : c.blue, flexShrink: 1 }]}
        >
          {selected}
        </Text>
        <Icon name="down" size={14} color={c.muted} />
      </View>
    </MenuView>
  );
  return stretch ? <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>{menu}</View> : menu;
}
export function Page({
  children,
  back = false,
  title,
  actions,
  menu,
  testID,
}: {
  menu?: MenuItem[];
  children?: ReactNode;
  back?: boolean;
  title?: string;
  actions?: ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <>
      {menu && <ItemMenu items={menu} />}
      {back && (
        <Stack.Screen
          options={{ title: title ?? "", headerShown: true, ...(actions ? { headerRight: () => actions } : {}) }}
        />
      )}
      <ScrollView
        testID={testID}
        style={[s.grow, { backgroundColor: c.paper }]}
        contentInsetAdjustmentBehavior={back ? "automatic" : "never"}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: back ? 16 : insets.top + 10,
          paddingBottom: 32 + insets.bottom + (back || Platform.OS === "android" ? 0 : 68),
          paddingHorizontal: 18,
          gap: 21,
          width: "100%",
          maxWidth: 710,
          alignSelf: "center",
        }}
      >
        {!back && (
          <View style={s.between}>
            <Text accessibilityRole="header" style={[s.h1, s.grow]}>
              {title}
            </Text>
            {actions}
          </View>
        )}
        {children}
      </ScrollView>
    </>
  );
}
export function Row({ label, detail, icon, testID, onPress }: ActionProps & { detail?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={detail ? label + ", " + detail : label}
      style={({ pressed }) => [s.row, { paddingVertical: 13, opacity: pressed ? 0.55 : 1, minHeight: 48 }]}
    >
      {icon && <Icon name={icon} color={c.blue} />}
      <View style={s.grow}>
        <Text style={s.label}>{label}</Text>
        {detail && <Text style={s.note}>{detail}</Text>}
      </View>
      <Icon name="next" size={16} color={c.muted} />
    </Pressable>
  );
}
export function open(url: string) {
  Linking.openURL(url).catch(() => Alert.alert("No se pudo abrir el enlace", url));
}
export function Source({ url, title }: { url: string; title: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title}
      style={[s.row, { minHeight: 44 }]}
      onPress={() => open(url)}
    >
      <Text style={[s.link, { flexShrink: 1 }]}>{title}</Text>
      <Icon name="external" color={c.blue} size={16} />
    </Pressable>
  );
}
export function Bar({ value, color = c.blue }: { value: number; color?: string }) {
  return (
    <View style={{ backgroundColor: "#e6eaf1", height: 9, borderRadius: 5 }}>
      <View style={{ backgroundColor: color, width: `${value}%`, height: 9, borderRadius: 5 }} />
    </View>
  );
}
