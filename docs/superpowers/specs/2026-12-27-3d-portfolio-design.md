# Portfolio 3D: diseño

Fecha: 2026-12-27. Estado: aprobado por Josue en el chat. Sustituye la escena de `2026-10-17-portfolio-design.md`; conserva su identidad (negro tinta, blanco cálido, naranja `#ff8759`, retrato de filamentos) y su frase.

## Propósito
Que reclutadores y desarrolladores vean la experiencia real de Josue: Electronic Cats, proyectos personales y contribuciones, con modelos 3D que se mueven con el scroll.

## Recorrido
1. **Inicio.** El retrato se deshace en filamentos que forman el primer modelo.
2. **Electronic Cats.** Placa electrónica 3D; cada chip es un tema: compras y pagos, inventario, lectura de facturas, KiCad con Odoo, punto de venta. Cifra: total de contribuciones en GitHub.
3. **Proyectos con modelo.** VoyMX (autobús), CastBridge (tele), Qrono (quiosco QR), Terrario Vivo (terrario), SD-Turbo sin conexión (imagen que sale del ruido), Frecuencia 93.7 (radio). «Ver más» abre problema, aportación, tecnologías, capturas y enlace si es público.
4. **Más proyectos.** Lista compacta con los demás, incluidos los que ya estaban en la página.
5. **Contribuciones.** Calendario como ciudad de barras 3D, actualizado a diario, más calendario plano consultable.
6. **Trayectoria, formación, herramientas y contacto.** Se conservan, más compactos. «Otra experiencia» separa el trabajo ajeno a la carrera.

## Límites
- Electronic Cats: solo problemas resueltos, sin cifras de PR. Sin capturas, código, enlaces, proveedores ni nombres de compañeros.
- Proyectos privados: visibles, marcados «Código privado», sin enlace.
- No inventar métricas, capturas ni resultados. Los prototipos se nombran como prototipos.
- Scroll nativo. Sin WebGL, sin JavaScript o con movimiento reducido: imágenes fijas de los mismos modelos y todo el contenido disponible.
- Sitio estático en `docs/`, sin compilación. En móvil, menos filamentos y menor resolución.
- El README del perfil no admite 3D: se actualiza para llevar a la página.

## Enfoques considerados
- **Three.js local con modelos construidos por código (elegido).** Peso bajo, estilo uniforme, los filamentos se toman de las aristas de cada modelo.
- **Archivos GLB descargados o generados.** Más detalle, pero pesados y con estilos distintos entre sí.
- **Video ligado al scroll.** Se ve pulido, pero pesa mucho y no reacciona ni se adapta al móvil.

## Decisiones propias del constructor
Biblioteca Three.js incluida en el repo; datos de contribuciones generados por GitHub Actions en la rama `output`, con copia incluida en el sitio como respaldo.
