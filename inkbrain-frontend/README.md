# InkBrain Frontend

Aplicación web de InkBrain Tattoo Studio: React 19 + Vite + React-Bootstrap, con un tema propio basado en las guías de interfaz de Apple.

## Scripts

```bash
npm install
npm run dev      # servidor de desarrollo en http://localhost:5173
npm run build    # build de producción en dist/
npm run preview  # sirve dist/ en http://localhost:4173
npm test         # tests con Vitest
```

## Estructura

```
src/
  App.jsx               Estado de la app, navegación y manejadores
  main.jsx              Punto de entrada (carga la fuente Inter y los estilos)
  components/
    AppNavbar.jsx       Barra superior y barra de pestañas inferior (celular y tablet)
    AuthModal.jsx       Inicio de sesión y registro
    cards.jsx           Vista previa del diseño, tarjetas de cita y de diseño
    ui.jsx              Control segmentado, chips, avatar, insignia de estado, estados vacíos
  views/                Una vista por sección (estudio, agendar, mis citas, agenda y diseños del tatuador)
  lib/                  Cotización, formato de precios y fechas, conversión a plantilla
  hooks/useColorMode.js Modo claro y oscuro (sigue al sistema hasta que la persona elige)
  data/demo.js          Datos de ejemplo y opciones de los formularios
  styles/
    _variables.scss     Tema de Bootstrap: tipografía, colores, radios, controles
    _tokens.scss        Colores por función para modo claro y oscuro (--ink-*)
    _components.scss    Estilos propios de InkBrain
```

## Sistema de diseño

- **Tipografía:** SF Pro en equipos Apple, Inter (incluida en el proyecto) en los demás. Cuerpo de 17 px; títulos de 34, 28, 22 y 20 px.
- **Color:** un solo acento (naranja `#ff9f0a`), reservado para acciones. Los textos secundarios cumplen contraste AA en ambos modos.
- **Forma:** radios de 8, 12, 14 y 20 px; campos rellenos sin borde; áreas táctiles de 44 px en pantallas táctiles.
- **Accesibilidad:** foco visible, etiquetas en todos los campos, modal con Esc y foco atrapado, enlace "Saltar al contenido".

Usa las clases `t-large-title`, `t-title-1…3`, `t-headline`, `t-subhead`, `t-footnote` para el texto y las variables `--ink-*` para los colores, en lugar de valores sueltos.
