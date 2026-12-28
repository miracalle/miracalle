import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, Pressable, Text, View } from "react-native";
import { MenuView, type MenuAction } from "@expo/ui/community/menu";
import { Image } from "expo-image";
import * as Picker from "expo-image-picker";
import { SaveFormat, ImageManipulator } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { evidence, type DepthPhoto } from "@/evidence";
import { Icon, c, s } from "@/ui";

type Source = "camera" | "library" | "depth";
type Props = {
  photo?: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  change: (photo?: string) => void;
  allowDepth: boolean;
  applySize: (size: string) => boolean;
};

async function prepare(asset: Picker.ImagePickerAsset) {
  const { uri, width, height } = asset;
  const context = ImageManipulator.manipulate(uri);
  try {
    if (Math.max(width, height) > 1280) context.resize(width >= height ? { width: 1280 } : { height: 1280 });
    const image = await context.renderAsync();
    try {
      const copy = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.78, base64: true });
      new File(copy.uri).delete();
      if (!copy.base64 || copy.base64.length > 1_500_000 || Math.min(copy.width, copy.height) < 100) throw Error();
      return copy.base64;
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

export function Evidence({ photo, busy, setBusy, change, allowDepth, applySize }: Props) {
  const [camera, setCamera] = useState(false);
  const [depth, setDepth] = useState(false);
  const [scan, setScan] = useState<DepthPhoto>();
  const using = useRef(false);
  useEffect(() => {
    let active = true;
    evidence
      ?.hasCamera()
      .then((yes) => {
        if (active) setCamera(yes);
      })
      .catch(() => {});
    evidence
      ?.hasDepth?.()
      .then((yes) => {
        if (active) setDepth(yes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function pick(source: Source) {
    if (using.current || busy) return;
    Keyboard.dismiss();
    using.current = true;
    setBusy(true);
    try {
      if (source !== "library" && !(await Picker.requestCameraPermissionsAsync()).granted) {
        Alert.alert("Cámara sin permiso", "Puedes elegir una foto o continuar sin imagen.");
        return;
      }
      if (source === "depth") {
        const result = await evidence?.captureDepth?.();
        if (!result) return;
        change(result.jpeg);
        setScan(result);
        return;
      }
      const launch = source === "camera" ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync;
      const result = await launch({ mediaTypes: ["images"], exif: false, quality: 1 });
      if (result.canceled) return;
      change(await prepare(result.assets[0]));
      setScan(undefined);
    } catch {
      Alert.alert("No pudimos preparar la foto", "Prueba otra imagen o continúa sin foto.");
    } finally {
      using.current = false;
      setBusy(false);
    }
  }

  const options: MenuAction[] = [
    ...(camera ? [{ id: "camera", title: "Tomar otra foto", image: "camera" as const }] : []),
    ...(depth && allowDepth ? [{ id: "depth", title: "Medir bache con LiDAR", image: "ruler" as const }] : []),
    { id: "library", title: "Cambiar foto", image: "photo" as const },
    { id: "remove", title: "Quitar foto", image: "trash" as const, attributes: { destructive: true } },
  ];
  if (!photo)
    return (
      <View style={s.group}>
        <View style={s.row}>
          <Pressable
            testID="add-photo"
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void pick(camera ? "camera" : "library")}
            style={({ pressed }) => [
              s.row,
              s.grow,
              s.hit,
              {
                minHeight: 66,
                backgroundColor: c.blue,
                borderRadius: 18,
                opacity: pressed || busy ? 0.65 : 1,
                paddingHorizontal: 10,
              },
            ]}
          >
            <Icon name={camera ? "camera" : "image"} color={c.white} size={25} />
            <Text style={[s.label, { color: c.white, flexShrink: 1 }]}>{camera ? "Tomar foto" : "Elegir foto"}</Text>
          </Pressable>
          {camera && (
            <Pressable
              testID="photo-library"
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void pick("library")}
              style={({ pressed }) => [
                s.row,
                s.hit,
                { minHeight: 66, backgroundColor: pressed ? c.pale : c.white, borderRadius: 18, paddingHorizontal: 16 },
              ]}
            >
              <Icon name="image" color={c.blue} />
              <Text style={s.link}>Fototeca</Text>
            </Pressable>
          )}
        </View>
        {depth && allowDepth && (
          <Pressable
            testID="measure"
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void pick("depth")}
            style={[s.row, s.hit]}
          >
            <Icon name="target" color={c.blue} />
            <Text style={s.link}>Medir bache con LiDAR</Text>
          </Pressable>
        )}
      </View>
    );

  const measured = allowDepth && scan?.jpeg === photo ? scan : undefined;
  const size =
    measured?.widthCm && measured.depthCm
      ? `Medición aproximada con LiDAR: ${measured.widthCm} cm de ancho y ${measured.depthCm} cm de profundidad.`
      : undefined;
  return (
    <View style={s.group}>
      <View>
        <Image
          source={{ uri: "data:image/jpeg;base64," + photo }}
          cachePolicy="none"
          contentFit="contain"
          style={{ height: 216, width: "100%", backgroundColor: c.white, borderRadius: 16 }}
          accessibilityLabel="Foto del reporte"
        />
        <View style={{ position: "absolute", bottom: 8, right: 8, borderRadius: 23, backgroundColor: c.white }}>
          <MenuView
            actions={options}
            onPressAction={({ nativeEvent: { event } }) => {
              if (busy) return;
              if (event === "remove") {
                setScan(undefined);
                change();
              }
              if (event === "camera" || event === "library" || event === "depth") void pick(event);
            }}
          >
            <View
              testID="photo-options"
              style={s.hit}
              accessible
              accessibilityRole="button"
              accessibilityLabel="Opciones de la foto"
            >
              <Icon name="more" />
            </View>
          </MenuView>
        </View>
      </View>
      {measured &&
        (size ? (
          <View style={s.card}>
            <Text style={s.body}>{size}</Text>
            <Pressable
              testID="apply-size"
              accessibilityRole="button"
              style={s.hit}
              onPress={() => {
                if (applySize(size)) setScan(undefined);
              }}
            >
              <Text style={s.link}>Agregar a la descripción</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={s.note}>No hay datos suficientes para medir. Puedes usar la foto.</Text>
        ))}
    </View>
  );
}
