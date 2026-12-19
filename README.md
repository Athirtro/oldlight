# oldlight (nombre temporal)

Prototipo de un juego 4X minimalista de estrategia espacial dura. El jugador controla una IA que se expande por el cosmos mediante drones, con simulación basada en física (escalas reales, latencia de la luz) y un núcleo de lógica desacoplado de la presentación.

Este repositorio está en fase de **prototipo de mapa (Fase 1 de la hoja de ruta)**. El diseño completo está en [`docs/GDD.md`](docs/GDD.md) (fuente de verdad).

## Estado actual (prototipo)

- Mapa de sector galáctico con Sol en el origen y Alpha Centauri (AC-1) a **4.37 años luz**.
- Sistema local de Sol con estrella y 2 planetas en órbitas en UA.
- Campo estelar de fondo generado proceduralmente (determinista por semilla).
- Cálculo de distancia y retraso de la luz Sol ↔ AC-1 mostrado en la UI.
- Cámara con zoom continuo (rueda/pellizco), arrastre y *floating origin* (solo en render).
- Simulación a 10 Hz en Web Worker + render a 60 FPS en hilo principal.
- Controles de velocidad de simulación: 1x / 10x / 100x.

Fuera de alcance por ahora: drones, economía, rutas, Python, IA enemiga, entrelazamiento.

## Estructura

```
oldlight/
├── core/      # Núcleo Rust (coordenadas, sistemas, luz, API plana)
├── web/       # Frontend TypeScript + Vite (render, cámara, worker)
├── docs/      # GDD y decisiones técnicas
├── scripts/   # Build unificado
└── .github/   # CI y despliegue (GitHub Pages)
```

## Requisitos

- Rust estable (probado con `rustc 1.76+`; edición 2024) + `cargo`
- Target WASM: `rustup target add wasm32-unknown-unknown`
- Node.js 20+ y npm
- (Opcional, recomendado) `wasm-pack` para generar el paquete WASM consumible desde `web/`

> Nota: en esta fase el núcleo Rust es la fuente de verdad y se compila/testea en CI. El worker web incluye un espejo TS determinista del modelo de datos para que el prototipo corra incluso sin `wasm-pack` instalado localmente. Ver [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Compilar

Todo en un comando (desde la raíz):

```bash
./scripts/build.sh
```

O paso a paso:

```bash
# Núcleo Rust (tests)
cargo test --manifest-path core/Cargo.toml

# Build WASM (requiere wasm-pack)
wasm-pack build core --target web --out-dir ../web/src/wasm/pkg

# Web
cd web
npm ci
npm run build
```

## Ejecutar en local

```bash
./scripts/build.sh   # opcional, para validar núcleo
cd web
npm install
npm run dev
```

Luego abre la URL que imprime Vite (por defecto `http://localhost:5173`).

Controles:
- Rueda / pellizco: zoom
- Arrastrar: mover cámara
- Doble clic sobre un sistema: entrar a vista local (UA). Doble clic fuera: volver a vista de sector.

## CI / Despliegue

- `.github/workflows/ci.yml`: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, build WASM (`wasm32-unknown-unknown`) y build web en cada push/PR.
- `.github/workflows/deploy.yml`: despliega `web/dist` a GitHub Pages en push a `main`.

Para habilitar Pages (manual, una vez): en GitHub → Settings → Pages → Source: **GitHub Actions**. Luego un push a `main` publicará el sitio.

## Licencia

Pendiente de definir.
