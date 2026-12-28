"use client";

import { Picker } from "@expo/ui";

type Value = string | number;
type MenuProps<T extends Value> = {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  choose: (value: T) => void;
  smart?: boolean;
};

export function MenuPicker<T extends Value>({ label, value, options, choose, smart }: MenuProps<T>) {
  return (
    <div
      className={"menu-picker" + (smart ? " with-smart" : "")}
      onContextMenu={(event) => {
        const select = event.currentTarget.querySelector("select");
        if (!select?.showPicker || select.matches(":disabled")) return;
        try {
          select.showPicker();
          event.preventDefault();
        } catch {
          return;
        }
      }}
    >
      <Picker appearance="menu" accessibilityLabel={label} selectedValue={value} onValueChange={choose}>
        {options.map(([id, title]) => (
          <Picker.Item key={id} value={id} label={title} />
        ))}
      </Picker>
    </div>
  );
}
export const numbered = (labels: readonly string[]) => labels.map((label, index) => [index, label] as const);
