# lasidra.es

Web estática de divulgación cultural sobre la sidra. HTML, CSS y JavaScript sin dependencias, publicada con GitHub Pages desde la raíz de `main`.

## Pasar a indexar

1. Quitar `<meta name="robots" content="noindex, follow">` de `index.html`, `aviso-legal.html` y `privacidad.html`. El 404 la conserva.
2. Añadir a `robots.txt`: `Sitemap: https://lasidra.es/sitemap.xml`

## DNS

Los registros de Cloudflare van sin proxy (solo DNS) para que GitHub emita el certificado. Si algún día se activa el proxy, el modo SSL debe ser «Full (strict)».

## Idiomas futuros

Estructura prevista: `/en/`, `/fr/` y `/cs/`, cada una con su `index.html`, su canónica y sus etiquetas `hreflang`. `/ast/` está por decidir. No se crean páginas vacías.
