# Portfolio de Josue Trujillo

Sitio estático en español: «Conecto código, procesos y personas». Modelos 3D que se
arman y se mueven con el scroll. GitHub Pages publica el directorio `docs/`; no
requiere compilación.

## Vista local

Con Node.js 22 o posterior, desde la raíz del repositorio:

```powershell
node tools/serve.cjs
```

Abrir <http://127.0.0.1:4177/>. Para otro puerto: `node tools/serve.cjs 8080`.
Evitar abrir el HTML con `file://`: los módulos necesitan HTTP.

## Comprobaciones

```powershell
node --test
```

Con el servidor activo y Playwright disponible, las pruebas de navegador:

```powershell
$env:PLAYWRIGHT_MODULE='ruta/al/modulo/playwright'
node tests/browser-check.cjs
```

## Dónde está cada cosa

- `docs/index.html`: textos, proyectos y ventanas de detalle.
- `docs/assets/style.css`: composición, tamaños y colores.
- `docs/assets/main.mjs`: une el scroll con la escena, las ventanas y el calendario.
- `docs/assets/scene/models.mjs`: un constructor por modelo. `kit.mjs` les da el mismo aspecto.
- `docs/assets/scene/stage.mjs`: dibuja los modelos y los filamentos que viajan entre ellos.
- `docs/assets/scene/timeline.mjs` y `filaments.mjs`: cálculos sin dependencias, con pruebas.
- `docs/assets/images/models/`: imagen fija de cada modelo para quien no puede ver la escena.
  Se regeneran con `node tools/render-stills.cjs`.
- `docs/assets/vendor/`: Three.js 0.188.0 reducido a lo que se usa (licencia MIT).

## Agregar un proyecto

1. Copiar un `<article class="project">` y su `<dialog>` en `docs/index.html`.
2. Crear su modelo en `models.mjs` y usar ese nombre en `data-scene-slot`.
3. Si el modelo usa una clase nueva de Three.js, agregarla al archivo de `vendor/`:
   exportar las clases usadas desde `three` y empaquetar con
   `esbuild --bundle --minify --format=esm`.
4. Regenerar las imágenes fijas.

## Contribuciones

`.github/workflows/contributions.yml` consulta el calendario una vez al día y lo publica
en la rama `output`. Si esa copia no responde, la página usa
`docs/assets/data/contributions.json`.
