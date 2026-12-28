import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";
import { c } from "@/ui";

export default function Layout() {
  return (
    <NativeTabs
      tintColor={c.blue}
      {...(Platform.OS === "android"
        ? { backgroundColor: c.white, indicatorColor: c.pale, labelVisibilityMode: "labeled" as const }
        : {})}
    >
      <NativeTabs.Trigger name="index" testID="tab-index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Mapa</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "map", selected: "map.fill" }} md="map" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="actividad" testID="tab-actividad" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Mis reportes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "tray", selected: "tray.fill" }} md="inbox" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="datos" testID="tab-datos" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Datos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} md="bar_chart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
