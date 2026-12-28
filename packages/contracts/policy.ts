const locationPrivacy = [
  "Ubicación inicial",
  "Si ya diste permiso, el mapa usa tu ubicación en primer plano. Si no está disponible, Cloudflare puede estimar tu zona a partir de la dirección IP de la conexión. La estimación puede corresponder a otra ciudad. Las coordenadas del dispositivo se consultan localmente. No guardamos la ubicación inicial ni seguimos tus recorridos. Tú eliges si incluyes un punto al preparar un reporte.",
];
const photoPrivacy = [
  "Fotos y sugerencias",
  "En equipos compatibles, Inteligente analiza la foto en el dispositivo y propone una categoría y una descripción que puedes corregir. Las medidas opcionales con LiDAR son aproximadas. Solo se incluye el texto que aceptas. No guardamos los mapas de profundidad.",
];
const appPrivacy = [
  "Actualizaciones de la app",
  "A partir de la versión 1.1, Expo recibe al consultar actualizaciones la dirección IP, un identificador aleatorio de la instalación y datos técnicos de versión y fallos. En Android, Google ML Kit puede recibir datos del dispositivo, identificadores de instalación y métricas de uso y rendimiento. Se usan para prestar y diagnosticar el servicio. Estos datos no incluyen tus fotos ni el texto del reporte.",
];
export const uploadSummary =
  "Verificamos el envío con una clave aleatoria y datos técnicos. Puedes guardar solo un borrador. Retira la publicación desde Mis reportes o escribe a soporte@miracalle.mx.";
export const privacy = [
  [
    "Consultas y borradores",
    "Puedes explorar y comparar sin cuenta ni GPS. Las búsquedas y el mapa de calles funcionan en tu dispositivo. Tus borradores, pines y fotos se guardan en la app o en este navegador hasta que los elimines o borres sus datos. Puedes copiar el texto en la web o compartirlo desde la app sin incluir la foto. El sistema operativo puede incluir datos locales en sus copias de seguridad.",
  ],
  locationPrivacy,
  photoPrivacy,
  appPrivacy,
  [
    "Cuando envías un reporte",
    "Solo si aceptas, Miracalle recibe el tema, el área, la referencia vial, un punto aproximado cuando elegiste uno, la fecha, el texto y la foto opcional. Quitamos los metadatos de la foto antes de la revisión. No incluyas datos personales, rostros ni placas. Usamos una clave aleatoria del dispositivo para reconocer tus envíos y bloqueos. No la hacemos pública.",
  ],
  [
    "Verificación del envío",
    "Antes de recibir un reporte verificamos la solicitud con Cloudflare Turnstile en la web, App Attest de Apple en iOS o Play Integrity de Google en Android. Pueden procesar datos de red, aplicación y dispositivo para evitar abusos. El proveedor recibe un reto aleatorio, sin el texto, la foto ni el pin. Miracalle guarda temporalmente una huella del envío. En iOS conservamos la clave pública de la instalación y un contador para evitar repeticiones.",
  ],
  [
    "Revisión con OpenAI",
    "Con tu autorización, enviamos el tema, la ciudad, la referencia vial, el texto, la fecha y la foto procesada a OpenAI para revisar pertinencia, privacidad y seguridad mediante Decisions. No enviamos el pin, tus credenciales ni la clave del dispositivo a OpenAI. El procesamiento puede realizarse fuera de México. OpenAI puede conservar registros de prevención de abusos hasta 30 días, con excepciones de seguridad o legales. La revisión puede equivocarse. No acredita que el reporte sea verdadero.",
  ],
  [
    "Publicación y conservación",
    "Si se aprueba, la ficha y la foto serán públicas hasta el retiro. Cualquier persona podrá verlas y los buscadores podrán indexarlas. Si la revisión falla o bloquea el envío, no guardamos ese texto ni la foto en el servidor de Miracalle. Conservamos referencias técnicas seudónimas para evitar reintentos duplicados, gestionar avisos y aplicar bloqueos. No vendemos tus datos ni entregamos el reporte a una autoridad.",
  ],
  [
    "Control y retiro",
    "En Mis reportes, abre el reporte y selecciona Retirar de Miracalle. La ficha y la imagen dejan de estar disponibles en el sitio. Elimina también la copia local si así lo deseas. Las copias de buscadores o de terceros pueden persistir. Si cambias de dispositivo o borras los datos del navegador, puedes solicitar el retiro por correo.",
  ],
  [
    "Soporte y derechos",
    "Para solicitar acceso, rectificación, cancelación u oposición, revocar tu autorización, limitar el uso de tus datos o cuestionar una revisión, escribe a soporte@miracalle.mx con la referencia o la URL y tu solicitud. No adjuntes identificaciones ni imágenes sensibles. El correo que nos envíes se usará para atender tu petición. Publicaremos aquí cualquier cambio al aviso.",
  ],
];
const localPrivacy = [
  privacy[0],
  [
    "Fotos y permisos",
    "La cámara y la galería son opcionales. Usamos la foto que eliges para preparar una copia de menor tamaño en tu dispositivo.",
  ],
  locationPrivacy,
  photoPrivacy,
  appPrivacy,
];
const localControl = [
  [
    "Cómo borrar tus datos locales",
    "En Mis reportes, abre el borrador y elige Más opciones y luego Eliminar copia local. Para quitar una zona guardada, abre su ficha y elige Quitar de guardados en el mismo menú. En la versión 1.0, los borradores están en Actividad y las zonas se quitan con el marcador. La eliminación no afecta las fotos originales de tu galería, las copias de seguridad ni los mensajes que ya compartiste.",
  ],
  [
    "Enlaces y soporte",
    "Los enlaces externos abren sitios con sus propias políticas. Si contactas a soporte, usaremos tu dirección y mensaje para atender tu solicitud. Evita enviar identificaciones o imágenes sensibles. Consulta en Ayuda los canales disponibles para solicitar acceso, rectificación, cancelación u oposición al uso de tus datos.",
  ],
];
export const privatePrivacy = [
  ...localPrivacy,
  [
    "Sin envíos de reportes",
    "En esta versión no recibimos ni publicamos tus borradores. No enviamos el contenido a una autoridad ni a un servicio de inteligencia artificial en la nube. Cuando eliges compartir texto, decides qué otra aplicación lo recibe.",
  ],
  ...localControl,
];
export const zonePrivacy = [
  [
    "Reportes por zona",
    "En la web puedes publicar sin cuenta. Al tocar Publicar compartes la categoría, el problema del catálogo, el día de observación y la ciudad o municipio. Si marcaste un punto, el navegador lo redondea a una cuadrícula de 250 m antes de enviarlo. La foto, la calle escrita, las notas y el punto preciso se quedan en tu dispositivo. La app 1.0 solo guarda borradores privados.",
  ],
  [
    "Revisión con OpenAI",
    "Decisions revisa solo la categoría y el problema elegido. No recibe la zona, la fecha, las claves, la foto ni tus notas. El procesamiento puede ocurrir fuera de México. OpenAI puede conservar registros de seguridad hasta 30 días, salvo excepciones legales o de seguridad. La revisión puede equivocarse.",
  ],
  [
    "Verificación y alojamiento",
    "Cloudflare aloja la web y las publicaciones. Al publicar, Turnstile procesa señales como la IP y datos del navegador para frenar abusos. El servicio de reportes no guarda esas señales con la publicación. El procesamiento puede ocurrir fuera de México.",
  ],
  [
    "Publicación y retiro",
    "Las fichas aprobadas aparecen en el directorio y los puntos aproximados en el mapa. Pedimos a los buscadores que no indexen las fichas. Cualquier persona puede verlas o copiarlas. Las retiras desde Mis reportes en el mismo navegador o enviando el enlace a soporte. Las copias de recuperación de Cloudflare pueden persistir hasta 30 días tras el retiro.",
  ],
  [
    "Claves de acceso",
    "El navegador guarda una clave distinta para cada publicación. Conservamos su huella, el estado y registros técnicos para verificar el envío, evitar duplicados y permitir retiros. Los avisos para ocultar contenido usan otra clave.",
  ],
  ...localPrivacy,
  ...localControl,
];
export const terms = [
  [
    "Uso responsable",
    "Miracalle es un proyecto independiente. No representa a gobiernos, no atiende emergencias, no inicia trámites y no garantiza una reparación. Ante peligro inmediato en México, llama al 911.",
  ],
  [
    "Qué se permite",
    "Para publicar debes ser mayor de edad. Comparte únicamente observaciones de espacios públicos o propuestas concretas con material propio o autorizado. Al autorizar la publicación nos das permiso no exclusivo para mostrar esa ficha e imagen en Miracalle hasta que las retires.",
  ],
  [
    "Qué se excluye",
    "No se permiten datos personales, acusaciones, amenazas, odio, acoso, violencia, abuso, contenido sexual, publicidad, suplantación ni manipulación de la revisión. No publiques imágenes de personas identificables. Podemos dejar sin publicar o retirar el material y bloquear a los responsables.",
  ],
  [
    "Avisos y apelaciones",
    "Desde una ficha puedes avisar de una infracción o bloquear al autor en la app. Para pedir una corrección o apelar, escribe a soporte@miracalle.mx. Si identificas datos personales, avisa sin reproducirlos.",
  ],
];
export const privateTerms = [
  terms[0],
  [
    "Guías y mapas",
    "Consulta la fecha, la unidad y la fuente de cada cifra. Los datos históricos pueden tener faltantes. Confirma el canal y la competencia del municipio antes de enviar una solicitud.",
  ],
  [
    "Borradores privados",
    "Documenta solo el espacio público desde un lugar seguro. Evita rostros, placas, domicilios y datos de contacto. Tú eliges si compartes el texto. Miracalle no registra tu solicitud ante el municipio ni asigna un folio oficial.",
  ],
  [
    "Correcciones",
    "En Ayuda encontrarás información para solicitar una corrección. Indica la página y el dato que quieres revisar sin reproducir datos personales.",
  ],
];
export const zoneTerms = [
  ...privateTerms,
  [
    "Publicar en Miracalle",
    "Debes tener 18 años o más. Elige un problema del catálogo que refleje lo que observaste en un espacio público. Al publicar, autorizas la revisión automática y la difusión del problema, la zona y la fecha hasta que se retire el reporte. La revisión no verifica los hechos.",
  ],
  [
    "Avisos y retiro",
    "No se admiten delitos, emergencias, acusaciones, datos personales ni envíos engañosos. Podemos rechazar o retirar contenido por seguridad o abuso. Para avisar de un problema usa Avisar u ocultar. Para apelar, escribe a soporte@miracalle.mx.",
  ],
];
export const dataPolicy = "https://developers.openai.com/api/docs/guides/your-data";
