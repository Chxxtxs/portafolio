# Portafolio de Javier Miranda Lanyon

**https://chxxtxs.github.io/portafolio/**

![Portada: el nombre flota en la bahía de Valparaíso y un bote suelta la línea](img/portada.png)

Mi CV en una página: la línea de pesca baja con el scroll y cada metro de profundidad es un mes hacia atrás en mi carrera.

## Cómo está hecho

HTML, CSS y JavaScript, sin librerías ni paso de compilación.

| Archivo | Qué hace |
|---|---|
| `index.html` | Contenido en español |
| `ingles.js` | Traducción al inglés, por clave `data-i` |
| `estilos.css` | Colores del agua por profundidad, tipografía y diseño |
| `mar.js` | Línea, anzuelo, sonda, peces y algas en un `<canvas>` |
| `cv/` | CV en PDF |

- La sonda calcula la profundidad con las fechas de `data-fecha` y `data-hasta`, así que avanza sola cada mes.
- Respeta `prefers-reduced-motion` y tiene un botón para pausar el movimiento.
- Funciona sin JavaScript: el texto está completo en el HTML.

## Probarlo

```bash
python -m http.server 8000
```

Luego abre http://localhost:8000.

## Cambiar algo

- **Texto:** edita `index.html` y la misma clave en `ingles.js`.
- **Trabajo nuevo:** copia un `<article class="trabajo">` y pon la fecha más reciente en `data-fecha` y la más antigua en `data-hasta`, con formato `AAAA-MM`. Los trabajos van del más nuevo al más antiguo.
- **CV:** reemplaza el PDF en `cv/` con el mismo nombre.

## Créditos

Tipografía Asap, de Omnibus-Type (SIL Open Font License, en `fuentes/`).
