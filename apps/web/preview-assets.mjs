import {mkdir} from "node:fs/promises";
import sharp from "sharp";

await mkdir("public/previews",{recursive:true});
const cover=sharp("public/calle.webp");
await Promise.all([480,800,1280,1672].map(width=>cover.clone()
  .resize({width,withoutEnlargement:true})
  .avif({quality:55,effort:5})
  .toFile(`public/previews/calle-${width}.avif`)));
await cover.clone().resize(1200,630,{fit:"cover"}).jpeg({quality:87,mozjpeg:true}).toFile("public/previews/calle.jpg");
for(const size of [192,512]){
  await sharp("../mobile/assets/icon.png").resize(size).png().toFile(`public/previews/icon-${size}.png`);
}
await sharp("../mobile/assets/adaptive.png").resize(512).flatten({background:"#183dc7"}).png().toFile("public/previews/maskable-512.png");
for(const screen of ["zonas","comparar"]){
  await sharp("screens/"+screen+".png").resize(572).webp({quality:88}).toFile("public/previews/"+screen+".webp");
}
