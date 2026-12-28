import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { c } from "@/ui";

export default function Layout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerTintColor: c.blue,
          headerTitleStyle: { color: c.ink },
          headerBackButtonDisplayMode: "minimal",
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.paper },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="reportar" options={{ presentation: "modal", headerShown: true, title: "Nuevo reporte" }} />
        <Stack.Screen name="actividad/[id]" options={{ headerShown: true, title: "Mi reporte" }} />
      </Stack>
    </>
  );
}
