import type {NextConfig} from "next";
import {resolve} from "node:path";
const config:NextConfig = {
  output:"export",
  images:{unoptimized:true},
  poweredByHeader:false,
  devIndicators:false,
  transpilePackages:["@miracalle/contracts"],
  turbopack:{root:resolve(__dirname,"../..")},
};
export default config;
