# Pixel Perfect Toolkit – Frontend MVP

Interfaz web para disparar y revisar validaciones de pixel perfect entre un frame de Figma y una implementación real (captura, URL o snippet HTML). La aplicación está pensada como punto de partida para tu flujo de handoff y QA visual.

## Características principales

- Formulario único para capturar los parámetros clave del frame de Figma y de la implementación a contrastar.
- Opciones para validar contra una URL responsive, una captura de pantalla o directamente HTML + CSS pegado.
- Configuración de tolerancias y selección de chequeos (diff visual, layout/spacing, tokens de estilo).
- Panel de resultados que resume el porcentaje de diferencia estimado y los hallazgos prioritarios, incluyendo una previsualización cuando se carga una captura.
- Tips rápidos para integrar el flujo con automatizaciones reales (Playwright, API de Figma, pipelines de CI/CD).

> Nota: hoy los resultados son mockeados para reflejar la experiencia final. El siguiente paso es conectar los endpoints reales que generen capturas, comparaciones visuales y análisis de estilos.

## Requisitos

- Node.js ≥ 20
- npm (incluido en Node ≥ 20)

## Scripts disponibles

```bash
# Instalar dependencias
npm install

# Ejecutar en modo desarrollo
npm run dev

# Build de producción (usa TypeScript + Vite)
npm run build

# Vista previa del build
npm run preview
```

## Cómo usar el MVP

1. Ejecutá `npm run dev` y accedé a `http://localhost:5173`.
2. Pegá la URL completa del archivo en Figma (incluye `file key` y `node-id`); el sistema los extrae automáticamente. Podés sumar un token personal si tenés la API habilitada.
3. Elegí qué fuente querés validar (`URL`, `Captura`, `HTML`). Cada opción habilita los campos correspondientes.
4. Ajustá tolerancias y los chequeos que querés activar.
5. Presioná "Generar comparación" para simular el resultado. El panel derecho mostrará la ficha de hallazgos.

## Integración real sugerida

- **Capturas automáticas:** usar Playwright/Puppeteer (mobile y desktop) con viewport controlado para generar screenshots.
- **Referencias desde Figma:** consumir la API para exportar PNG/SVG y tokens de estilo del frame elegido.
- **Diff perceptual:** ejecutar Pixelmatch, Resemble.js o LooksSame para producir mapas de calor y porcentajes.
- **Chequeos semánticos:** extraer estilos desde el DOM (CSSOM) y compararlos con los tokens de diseño.
- **Publicación:** guardar resultados y adjuntar el diff (PNG/HTML) para revisión en Slack/Teams o dentro de un pipeline de CI.

Conectá estos pasos a un backend pequeño (Node/Express, Cloud Functions, etc.) y reemplazá la generación mockeada del resultado por la respuesta real de tu servicio.

## Próximos pasos

- Conectar servicios reales y mostrar el diff visual (overlay o slider) dentro del panel.
- Agregar historial de corridas y comentarios entre UX y devs.
- Exportar reportes (PDF/Notion) para documentar entregas y QA.
- Integrar autenticación ligera para guardar tokens de Figma y configuraciones personales.
