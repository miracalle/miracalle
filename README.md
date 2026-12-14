# Miracalle

[![Pruebas de Miracalle](https://github.com/miracalle/miracalle/actions/workflows/checks.yml/badge.svg)](https://github.com/miracalle/miracalle/actions/workflows/checks.yml)

[Miracalle](https://miracalle.mx) permite explorar la infraestructura de las calles y comparar servicios públicos en México. Es un proyecto independiente. Los trámites se realizan en los canales oficiales de cada localidad.

- [Alumbrado y agua](https://miracalle.mx/servicios) en 2,478 municipios y alcaldías, con inventarios y solicitudes de 2024.
- [Entorno urbano](https://miracalle.mx/entorno) según las calles de 1,512,867 manzanas del Censo 2020.
- [Solicitudes en CDMX](https://miracalle.mx/mapa/cdmx/solicitudes) agrupadas por zona y tema, de junio de 2019 a diciembre de 2022.
- [Datos para descargar](https://miracalle.mx/datos) y [novedades](https://miracalle.mx/novedades).

Los mapas distinguen las observaciones del censo, las percepciones de la población y los trámites históricos. La fecha y la cobertura importan. Una solicitud no demuestra que el problema siga presente ni que se haya reparado. La app guarda los borradores y las fotos en el dispositivo. La recepción de reportes públicos está desactivada.

## Desarrollo local

Usa Git, Node.js 26, Bun 1.4.4, Python 3.13 y [uv](https://docs.astral.sh/uv/). Para ejecutar las pruebas con los agregados incluidos puedes trabajar sin credenciales de producción.

```sh
git clone https://github.com/miracalle/miracalle.git
cd miracalle
bun install --frozen-lockfile
bun run check
```

Inicia la web con `bun run web` o la app con `bun run mobile`. Los componentes de la web y la app comparten datos y cálculos en [packages/contracts](packages/contracts). Las pruebas de dispositivo están en [.argent/e2e](.argent/e2e).

## Fuentes y contribuciones

Los [procesos de datos](apps/ingest) conservan los [enlaces originales y las fechas disponibles](packages/contracts/references.json). Al proponer una corrección, indica la publicación, la tabla, el periodo, la cobertura geográfica y cómo reproducir el cálculo. Evita incluir fotos, domicilios particulares o registros individuales en incidencias y cambios de código.

- INEGI. [Gobiernos municipales 2025](https://www.inegi.org.mx/programas/cngmd/2025/#datos_abiertos), [Censo 2020](https://www.inegi.org.mx/programas/ccpv/2020/#Microdatos) y [Encuesta Nacional de Seguridad Pública Urbana](https://www.inegi.org.mx/programas/ensu/). Selección, agregación y cálculos de Miracalle.
- Agencia Digital de Innovación Pública de la Ciudad de México. [Solicitudes *0311](https://datos.cdmx.gob.mx/dataset/0311), con agrupación de Miracalle bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Dirección de Servicios Públicos de Chalco. [Reporte para reparación de luminarias](https://datosabiertos.chalco.gob.mx/repositorio/reporte-para-reparacion-de-luminarias/). Conteos por zona de Miracalle.

Para informar de una vulnerabilidad, usa el [canal privado de GitHub](https://github.com/miracalle/miracalle/security/advisories/new).

## Licencia

El código original se distribuye bajo la [licencia MIT](LICENSE). Copyright © 2026 Miracalle contributors.

La licencia del código excluye la marca, los logotipos, las fotografías, las ilustraciones y los datos de terceros. Cada fuente conserva sus propios términos y requisitos de atribución. Consulta [cómo citar los datos](https://miracalle.mx/datos).
