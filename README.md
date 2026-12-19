# oldlight (nombre temporal)

Prototipo de un juego 4X minimalista de estrategia espacial dura. El jugador controla una IA que se expande por el cosmos mediante drones, con simulación basada en física (escalas reales, latencia de la luz) y un núcleo de lógica desacoplado de la presentación.

Este repositorio está en fase de **prototipo de mapa (Fase 1 de la hoja de ruta)**. El diseño completo está en [`docs/GDD.md`](docs/GDD.md) (fuente de verdad).

## Estado actual (prototipo)

- Mapa de sector galáctico con Sol en el origen y Alpha Centauri (AC-1) a **4.37 años luz**.
- Sistema local de Sol con estrella y 2 planetas en órbitas en UA.
- **Marco galáctico:** Centro Galáctico (Sagittarius A*) en el origen (0,0,0). El plano de referencia (ángulo 0) es la línea Centro Galáctico → Sol.
- Galaxia visual de **12,000 puntos** generada con **brazos espirales logarítmicos geométricos** + disco exponencial suave + núcleo denso (sin zonas duras ni anillos artificiales). 12k estrellas en ~12k intentos (colocación directa, sin rejection sampling).
- **Dos capas de brazos:**
  1. Geometría base: estrellas en espirales logarítmicas (`pitch 14°`) con dispersión natural.
  2. Onda de densidad visual: patrón logarítmico que rota rigidamente a `Ωp=0.8 rad/año` modulando brillo/tamaño en el render. Los brazos mantienen forma; las estrellas fluyen a través de ellos.
- **Tiempo:** 1 segundo real = 1 segundo de simulación. El HUD muestra tiempo en años terrestres y Años Galácticos (1 Año Galáctico = órbita completa de Sol alrededor del Centro Galáctico).
- Rotación aparente tipo "gravedad": `omega` se calcula una vez por cuerpo y se mantiene fija; no es N-body.
- Sol y AC-1 orbitan rígidamente alrededor del Centro Galáctico con la misma `omega` y mantienen su separación de 4.37 ly. AC-1 se mantiene como el sistema más cercano a Sol (burbuja de exclusión de 50 ly + banda rígida local).
- Cálculo de distancia y retraso de la luz Sol ↔ AC-1 mostrado en la UI.
- Cámara con zoom continuo (rueda/pellizco), arrastre y *floating origin* (solo en render).
- Simulación con paso fijo de 1/60 s en Web Worker (~60 Hz) + render a 60 FPS en hilo principal; las posiciones visuales se derivan de un único `simTimeYears`.
- Control de tiempo con slider logarítmico: 0.1× (izquierda) → ⏸ pausa (centro) → 1× (tiempo real, ligeramente a la derecha) → 1,000,000× (derecha).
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
- Rueda / pellizco: zoom continuo (sector ↔ sistema)
- Arrastrar: mover cámara
- Doble clic: centrar la cámara
- Slider de tiempo (arriba a la derecha): control logarítmico de velocidad de simulación (0.1× a 1,000,000×, centro = pausa)

## CI / Despliegue

- `.github/workflows/ci.yml`: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, build WASM (`wasm32-unknown-unknown`) y build web en cada push/PR.
- `.github/workflows/deploy.yml`: despliega `web/dist` a GitHub Pages en push a `main`.

Para habilitar Pages (manual, una vez): en GitHub → Settings → Pages → Source: **GitHub Actions**. Luego un push a `main` publicará el sitio.

## Licencia

Pendiente de definir.
