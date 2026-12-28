import type { NextConfig } from "next";
import { resolve } from "node:path";
const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: ["@miracalle/contracts", "@miracalle/report-ui", "@expo/ui", "react-native-web"],
  turbopack: { root: resolve(__dirname, "../.."), resolveAlias: { "react-native": "react-native-web" } },
};
export default config;
