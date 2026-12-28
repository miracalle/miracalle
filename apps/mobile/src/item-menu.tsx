import { Stack } from "expo-router/stack";
import More from "@expo/material-symbols/more_vert.xml";
import type { SFSymbol } from "expo-symbols";

export type MenuItem = { title: string; icon: SFSymbol; destructive?: boolean; run: () => void };
export function ItemMenu({ items, disabled = false }: { items: MenuItem[]; disabled?: boolean }) {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu
        accessibilityLabel="Más opciones"
        icon={process.env.EXPO_OS === "ios" ? "ellipsis" : More}
        disabled={disabled}
      >
        {items.map((item) => (
          <Stack.Toolbar.MenuAction
            key={item.title}
            icon={process.env.EXPO_OS === "ios" ? item.icon : undefined}
            destructive={item.destructive}
            onPress={item.run}
          >
            {item.title}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}
