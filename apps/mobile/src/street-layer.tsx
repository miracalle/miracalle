import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import { Svg, Path, G, Text as TextShape, Image as Raster, Circle as Dot } from "react-native-svg";
import { cameraAt } from "@miracalle/contracts/start-location.ts";
import { locate as readLocation } from "./initial-location";
import {
  bounds,
  clusters,
  colors,
  distance,
  gesture,
  heatOpacity,
  labelsFor,
  minZoom,
  maxZoom,
  moveCamera,
  nearbyCrossing,
  nearZone,
  osmSource,
  overlaps,
  position,
  streetSource,
  world,
  zoom,
  type Atlas,
  type Base,
  type Camera,
  type Cluster,
  type Filter,
  type Frame,
  type Junction,
  type Point,
  type Roads,
  type Zone,
} from "@miracalle/contracts/streets.ts";
import type { CommunityCluster, CommunityPin } from "@miracalle/contracts/drafts.ts";
import { Circle, Icon, Surface, c, s, open } from "@/ui";

export const atlas: Atlas = require("@miracalle/contracts/cartography/requests.json");
export const base: Base = {
  roads: require("@miracalle/contracts/cartography/inegi.json"),
  land: require("@miracalle/contracts/cartography/openstreetmap.json"),
};
export const referenceAt = (point: Point) =>
  nearbyCrossing(base.roads, require("@miracalle/contracts/cartography/junctions.json") as Junction[], point);
const images: Record<Filter, number> = {
  all: require("@miracalle/contracts/cartography/all.png"),
  bacheo: require("@miracalle/contracts/cartography/bacheo.png"),
  alumbrado: require("@miracalle/contracts/cartography/alumbrado.png"),
  coladeras: require("@miracalle/contracts/cartography/coladeras.png"),
  falta_agua: require("@miracalle/contracts/cartography/falta_agua.png"),
  fuga_agua: require("@miracalle/contracts/cartography/fuga_agua.png"),
  via_publica: require("@miracalle/contracts/cartography/via_publica.png"),
  desazolve: require("@miracalle/contracts/cartography/desazolve.png"),
  recoleccion: require("@miracalle/contracts/cartography/recoleccion.png"),
};
const parks = base.land.parks.join(""),
  water = base.land.water.join("");
const Land = memo(function Land() {
  return (
    <G>
      <Path fill={colors.parks} fillRule="evenodd" d={parks} />
      <Path fill={colors.water} fillRule="evenodd" d={water} />
    </G>
  );
});
const Streets = memo(function Streets({ tile, scale }: { tile: Roads["tiles"][number]; scale: number }) {
  const [, x, y, small, medium, wide] = tile;
  return (
    <G x={x} y={y} strokeLinecap="round" strokeLinejoin="round" fill="none">
      {small && <Path d={small} stroke={colors.street} strokeWidth={Math.max(0.55 / scale, 1.3)} />}
      {medium && <Path d={medium} stroke={colors.edge} strokeWidth={Math.max(2.6 / scale, 3)} />}
      {wide && <Path d={wide} stroke={colors.edge} strokeWidth={Math.max(4.1 / scale, 4.3)} />}
      {medium && <Path d={medium} stroke={colors.main} strokeWidth={Math.max(1.7 / scale, 2.45)} />}
      {wide && <Path d={wide} stroke={colors.main} strokeWidth={Math.max(3 / scale, 3.7)} />}
    </G>
  );
});

const noZones: Zone[] = [];
const none: CommunityCluster[] = [];
export function StreetLayer({
  cam,
  change,
  frame,
  onFrame,
  filter = "all",
  heat = false,
  visible = noZones,
  showClusters = false,
  shared = none,
  chooseShared,
  choose,
  selecting = false,
  selected,
  small = false,
  readOnly = false,
  safeTop = 0,
  safeBottom = 0,
  onMyLocation,
}: {
  cam: Camera;
  change?: (value: Camera) => void;
  frame: Frame;
  onFrame: (f: Frame) => void;
  filter?: Filter;
  heat?: boolean;
  shared?: CommunityCluster[];
  chooseShared?: (items: CommunityPin[]) => void;
  visible?: Zone[];
  showClusters?: boolean;
  choose?: (rows: Zone[]) => void;
  selecting?: boolean;
  selected?: Point;
  small?: boolean;
  readOnly?: boolean;
  safeTop?: number;
  safeBottom?: number;
  onMyLocation?: (p: Point) => void;
}) {
  const last = useRef<ReturnType<typeof gesture> | undefined>(undefined);
  const start = useRef<Point | null>(null);
  const camera = useRef(cam);
  const request = useRef(0);
  const [busy, setBusy] = useState(false);
  const { width, height } = frame;
  const [left, top, right, bottom] = bounds(cam, frame);
  const [x, y, w, h] = atlas.frames[filter];
  const [dx, dy] = [width / 2 - cam.x * cam.scale, height / 2 - cam.y * cam.scale];
  const { regional, indicator = 0 } = cam;
  const location = cam.origin && !small ? position(cam.origin, cam, frame) : undefined;
  const town = regional?.at(cam);
  const marker = selecting ? { x: width / 2, y: height / 2 } : selected ? position(selected, cam, frame) : undefined;
  const pins = useMemo(
    () =>
      showClusters
        ? clusters(visible, filter, cam, frame).filter(
            (p) =>
              p.y > safeTop + 25 &&
              p.y < frame.height - safeBottom - 55 &&
              p.x > 23 &&
              p.x < frame.width - 23 &&
              (p.x < frame.width - 76 || p.y < frame.height - safeBottom - 204),
          )
        : [],
    [showClusters, visible, filter, cam, frame, safeTop, safeBottom],
  );
  const neighbors = useMemo(
    () =>
      shared.filter(
        (p) =>
          p.y > safeTop + 25 &&
          p.y < height - safeBottom - 55 &&
          p.x > 23 &&
          p.x < width - 23 &&
          (p.x < width - 76 || p.y < height - safeBottom - 204),
      ),
    [shared, safeTop, safeBottom, width, height],
  );
  const labels = useMemo(
    () =>
      labelsFor(
        base,
        cam,
        frame,
        [
          [0, 0, width, safeTop],
          [0, height - safeBottom, width, height],
          [0, height - safeBottom - (small ? (selecting ? 87 : 24) : 56), 175, height],
          ...(readOnly
            ? []
            : [[width - 64, height - safeBottom - 197, width, height] as [number, number, number, number]]),
          ...[...pins, ...neighbors].map(
            (p) => [p.x - 20, p.y - 20, p.x + 20, p.y + 20] as [number, number, number, number],
          ),
        ],
        atlas.zones,
      ),
    [cam, frame, pins, neighbors, height, width, safeTop, safeBottom, small, readOnly, selecting],
  );
  useLayoutEffect(() => {
    if (camera.current !== cam) {
      request.current++;
      camera.current = cam;
      setBusy(false);
    }
  }, [cam]);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const move = useCallback(
    (next: Camera) => {
      request.current++;
      setBusy(false);
      camera.current = next;
      change?.(next);
    },
    [change],
  );
  async function locate() {
    const ticket = ++request.current;
    setBusy(true);
    try {
      const coords = await readLocation(true);
      if (!coords) throw Error();
      const next = await cameraAt(atlas, coords, "button");
      if (ticket !== request.current) return;
      if (!next || (small && next.regional)) {
        Alert.alert("Sin calles en esta zona", "Puedes indicar tu ciudad y el cruce al reportar.");
        return;
      }
      move(next);
      onMyLocation?.({ x: next.x, y: next.y });
    } catch {
      if (ticket === request.current)
        Alert.alert("Ubicación no disponible", "Busca una calle o elige el punto en el mapa.");
    } finally {
      if (request.current === ticket) setBusy(false);
    }
  }
  function touch(e: GestureResponderEvent) {
    const touches = e.nativeEvent.touches;
    if (!touches.length) return;
    const points = touches.map((t) => ({ x: t.locationX, y: t.locationY }));
    const next = gesture(points);
    if (!last.current) start.current = next;
    if (next.span) start.current = null;
    if (last.current && (!start.current || distance(start.current, next) > 5)) {
      start.current = null;
      const before = last.current;
      if (!!next.span === !!before.span)
        move(moveCamera(camera.current, frame, before, next, before.span ? next.span / before.span : 1));
    }
    last.current = next;
  }
  function release(e: GestureResponderEvent) {
    const point = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
    if (start.current && distance(point, start.current) < 7) {
      if (selecting) move({ ...world(point, cam, frame), scale: cam.scale });
      else if (regional) move({ ...cam, ...world(point, cam, frame) });
      else if (choose) {
        const zone = nearZone(visible, cam, frame, point);
        if (zone) choose([zone]);
      }
    }
    start.current = null;
    last.current = undefined;
  }
  return (
    <View
      testID="streets"
      style={{ flex: 1, backgroundColor: colors.ground, overflow: "hidden" }}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== frame.width || height !== frame.height) onFrame({ width, height });
      }}
    >
      <View
        style={StyleSheet.absoluteFill}
        accessibilityRole="image"
        accessibilityLabel={selecting ? "Punto del reporte" : regional ? "Mapa de municipios" : "Mapa de calles"}
        onStartShouldSetResponder={() => !readOnly}
        onMoveShouldSetResponder={() => !readOnly}
        onResponderGrant={touch}
        onResponderMove={touch}
        onResponderRelease={release}
        onResponderTerminate={() => {
          start.current = null;
          last.current = undefined;
        }}
      >
        {width > 0 && height > 0 && (
          <Svg width={width} height={height} pointerEvents="none">
            <G transform={`translate(${dx} ${dy}) scale(${cam.scale})`}>
              {regional ? (
                regional
                  .visible([left, top, right, bottom])
                  .map((p) => (
                    <Path
                      key={p.code}
                      d={p.path}
                      scale={p.scale}
                      fillRule="evenodd"
                      fill={regional.color(p, indicator)}
                      strokeLinejoin="round"
                      stroke={town === p ? c.blue : c.white}
                      strokeWidth={(town === p ? 3 : 1.25) / p.scale / cam.scale}
                    />
                  ))
              ) : (
                <>
                  <Land />
                  {base.roads.tiles.map(
                    (tile) =>
                      overlaps(tile[0], [left, top, right, bottom]) && (
                        <Streets key={tile[1] + "/" + tile[2]} tile={tile} scale={cam.scale} />
                      ),
                  )}
                  {heat && (
                    <Raster
                      opacity={heatOpacity(cam.scale)}
                      href={images[filter]}
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      preserveAspectRatio="none"
                    />
                  )}
                </>
              )}
            </G>
            {labels.map(({ x, y, title, angle, type, size }) => (
              <G key={title + "/" + x + "/" + y} transform={`translate(${x} ${y}) rotate(${angle})`}>
                <TextShape
                  y={size * 0.35}
                  fontSize={size}
                  textAnchor="middle"
                  fontWeight={type === "place" ? "bold" : "normal"}
                  fill={c.white}
                  stroke={c.white}
                  strokeOpacity={0.9}
                  strokeWidth={2.8}
                >
                  {title}
                </TextShape>
                <TextShape
                  y={size * 0.35}
                  fontSize={size}
                  textAnchor="middle"
                  fontWeight={type === "place" ? "bold" : "normal"}
                  fill={type === "place" ? colors.label : colors.sub}
                >
                  {title}
                </TextShape>
              </G>
            ))}
            {location && <Dot cx={location.x} cy={location.y} r={7} stroke={c.white} strokeWidth={3} fill={c.blue} />}
            {marker && (
              <G transform={`translate(${marker.x - 18} ${marker.y - 44})`}>
                <Path
                  d="M18 44C15 40 2 28 2 18a16 16 0 1 1 32 0c0 10-13 22-16 26Z"
                  stroke={c.white}
                  strokeWidth={2.6}
                  fill={c.blue}
                />
                <Dot cx={18} cy={18} r={6} fill={c.white} />
              </G>
            )}
          </Svg>
        )}
      </View>
      {pins.map((pin: Cluster) => (
        <Pressable
          accessibilityRole="button"
          key={pin.zones[0].code + pin.zones[0].name}
          accessibilityLabel={pin.count + " solicitudes en " + pin.zones.map((z) => z.name).join(", ")}
          onPress={() => choose?.(pin.zones)}
          style={[
            s.hit,
            { position: "absolute", top: pin.y - 22, left: pin.x - 22, borderRadius: 22, backgroundColor: "#1746d923" },
          ]}
        >
          <View style={[s.hit, { backgroundColor: c.white, minWidth: 37, minHeight: 37, borderRadius: 20 }]}>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{
                width: 33,
                textAlign: "center",
                color: c.white,
                fontWeight: "700",
                fontSize: 13,
                lineHeight: 33,
                backgroundColor: c.blue,
                borderRadius: 17,
                overflow: "hidden",
              }}
            >
              {pin.count}
            </Text>
          </View>
        </Pressable>
      ))}
      {neighbors.map((group) => (
        <Pressable
          key={group.items[0].path}
          accessibilityRole="button"
          accessibilityLabel={
            group.items.length === 1 ? group.items[0].title : group.items.length + " reportes de Miracalle"
          }
          onPress={() => chooseShared?.(group.items)}
          style={[
            s.hit,
            { position: "absolute", left: group.x - 22, top: group.y - 22, backgroundColor: c.blue, borderRadius: 22 },
          ]}
        >
          {group.items.length > 1 ? (
            <Text style={[s.label, { color: c.white }]}>{group.items.length}</Text>
          ) : (
            <Icon name="pin" color={c.white} />
          )}
        </Pressable>
      ))}
      {!readOnly && (
        <View style={{ position: "absolute", right: small ? 9 : 14, bottom: small ? 32 : safeBottom + 32, gap: 9 }}>
          <Surface active style={{ borderRadius: 23 }}>
            {busy ? (
              <ActivityIndicator style={s.hit} color={c.blue} />
            ) : (
              <Circle icon="target" label="Usar mi ubicación" testID="locate" onPress={() => void locate()} />
            )}
          </Surface>
          <Surface style={{ borderRadius: 23 }}>
            <Circle
              icon="plus"
              label="Acercar"
              testID="zoom-in"
              disabled={cam.scale >= maxZoom}
              onPress={() => move(zoom(cam, 1.6))}
            />
            <Circle
              icon="minus"
              label="Alejar"
              testID="zoom-out"
              disabled={cam.scale <= minZoom}
              onPress={() => move(zoom(cam, 1 / 1.6))}
            />
          </Surface>
        </View>
      )}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={regional ? "Marco Geoestadístico del INEGI" : "Cartografía del INEGI y de OpenStreetMap"}
        onPress={() =>
          regional
            ? open(regional.source)
            : Alert.alert("Cartografía", "Calles y límites del INEGI. Parques, agua y colonias de OpenStreetMap.", [
                { text: "INEGI", onPress: () => open(streetSource) },
                { text: "OpenStreetMap", onPress: () => open(osmSource) },
                { text: "Cerrar", style: "cancel" },
              ])
        }
        style={{
          position: "absolute",
          left: small ? 8 : 14,
          bottom: small ? 0 : safeBottom,
          minHeight: 44,
          justifyContent: "flex-end",
          paddingBottom: 4,
        }}
      >
        <Text
          style={{
            fontSize: 11,
            color: c.ink,
            backgroundColor: "#ffffffdf",
            paddingHorizontal: 6,
            paddingVertical: 3,
            borderRadius: 5,
            overflow: "hidden",
          }}
        >
          {cam.estimated && !small ? "Zona aproximada · " : ""}
          {regional ? "INEGI · 2024" : "INEGI · © OpenStreetMap"}
        </Text>
      </Pressable>
    </View>
  );
}
