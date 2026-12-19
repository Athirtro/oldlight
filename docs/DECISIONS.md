# Decisiones técnicas (prototipo de mapa)

Registro de decisiones tomadas durante la preparación de la infraestructura (Fase 1 / prototipo de mapa). Si una decisión contradice el GDD, se priorizó la instrucción de la tarea y se anota aquí.

## 1. Núcleo Rust sin dependencia dura de `wasm-bindgen` por defecto

- **Decisión:** `core/` define la lógica como Rust puro (testeable con `cargo test`). La capa WASM está detrás del feature `wasm` (`wasm-bindgen` opcional). El build WASM del prototipo se valida con `cargo build --target wasm32-unknown-unknown`.
- **Motivo:** el entorno de ejecución disponible no tenía `cc`/linker del sistema (impide compilar proc-macros para host) ni `wasm-pack` preinstalado. Mantener el core compilable/testeable en CI (donde sí hay toolchain completa) y sin dependencias innecesarias cumple el alcance.
- **Alternativas:** (a) añadir `wasm-bindgen` obligatorio y depender de `wasm-pack` local; (b) usar `wasm-bindgen` con feature. Se eligió (b) por ser la más simple y no bloquear desarrollo.
- **Pendiente:** en entorno con toolchain completa, habilitar `wasm-pack build --target web` y generar bindings reales en `web/src/wasm/pkg`.

## 2. Worker web con espejo TS determinista del core (puente provisional)

- **Decisión:** `web/src/worker.ts` implementa un espejo determinista del modelo de datos del core (mismos valores fijos: Sol/AC-1, 4.37 ly, PRNG xorshift64* equivalente, starfield). `core-bridge.ts` abstrae la interfaz.
- **Motivo:** permite ejecutar el prototipo de mapa (`npm run dev`) sin toolchain WASM local, manteniendo la separación “núcleo en worker / render en hilo principal / mensajes con ArrayBuffer transferible”.
- **Riesgo controlado:** duplicación de lógica mínima (solo datos del prototipo). La fuente de verdad sigue siendo `core/` y sus tests. Al integrar wasm-pack, el worker debe cargar el WASM real y este espejo se elimina.
- **Alineación con GDD 5.2:** render 60 FPS en hilo principal, simulación/cálculo en Web Worker, datos planos/typed arrays.

## 3. Coordenadas por capas (GDD 5.3) implementadas como tipos explícitos

- **Decisión:** `LocalPos` (UA, f64), `SectorCell` (i32 x3) + `SectorPos` (celda + offset f64 en ly), `Transit` (origen/destino/tiempos, posición analítica por interpolación). Sin integración por tick.
- **Motivo:** sigue literalmente el GDD 5.3 y evita floats globales grandes.

## 4. PRNG propio (xorshift64*) sin dependencia

- **Decisión:** PRNG pequeño y determinista en `core/src/system.rs`.
- **Motivo:** determinismo reproducible por semilla (`u64`) sin dependencias del SO/`rand`. Suficiente para starfield/prototipo.

## 5. Renderizado con Canvas 2D (sin PixiJS)

- **Decisión:** Canvas 2D nativo.
- **Motivo:** prototipo mínimo, sin dependencias extra; cumple 60 FPS y mantiene el bundle pequeño. PixiJS queda como opción si la escena crece.

## 6. Vite + TypeScript sin framework de UI

- **Decisión:** Vite + TS vanilla, HTML estático.
- **Motivo:** instrucción explícita (sin frameworks pesados) y UI mínima.

## 7. `cargo test` local limitado por falta de linker de sistema

- **Decisión:** se validó `cargo fmt --check`, `cargo clippy -- -D warnings` y `cargo build --target wasm32-unknown-unknown` localmente. `cargo test` (host) no pudo enlazar por ausencia de `cc`/`libc` en el entorno.
- **Motivo:** limitación del entorno, no del código. CI (ubuntu-latest) incluye toolchain completo y ejecutará `cargo test`.
- **Cómo verificar localmente con toolchain completa:** `cargo test --manifest-path core/Cargo.toml`.

## 8. Zoom perceptual

- **Decisión:** factor multiplicativo por paso de rueda (`zoom *= factor`), equivalente a escala logarítmica en percepción; límites min/max por modo (sector/local). Parámetros en `web/src/config.ts`.
- **Motivo:** cumple “mapeo de zoom logarítmico o por capas” del GDD 5.3 y es simple de ajustar.

## 9. Despliegue a GitHub Pages

- **Decisión:** workflow `deploy.yml` con `actions/deploy-pages`. No se activa automáticamente si Pages no está habilitado en el repo.
- **Pasos manuales:** Settings → Pages → Source = GitHub Actions; hacer push a `main`.
