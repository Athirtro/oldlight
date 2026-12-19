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

## 10. Galaxia polar + "gravedad aparente" (no N-body)

- **Decisión:** la galaxia se genera en coordenadas polares alrededor del centro galáctico y se convierte a Cartesian para el contrato público (`SectorPos`, cámara, render). Cada cuerpo recibe una `omega` calculada una sola vez al init y la conserva durante toda la simulación.
- **Modelo:** `theta(t) = theta0 + omega * t`; rotación rígida en el núcleo, rotación diferencial suave hacia afuera. No se integran fuerzas; el objetivo es que se vea natural, no que sea físicamente exacto.
- **Motivo:** N-body O(n²) es inviable para 12k puntos y mucho menos para millones. El costo es O(n) y permite derivar la posición visual desde un único `simTimeYears`.
- **Buffer:** un único `Float32Array` plano con 5 floats por estrella (`x, y, size, alpha, omega`) transferido una sola vez desde el worker. El snapshot periódico solo lleva tiempo/sistemas/cuerpos; no se copia el starfield cada tick.
- **Render:** Canvas 2D rota cada punto en el frame usando su `omega` fija y el tiempo del snapshot. El worker usa step fijo de 1/60 s con acumulador para evitar jitter.

## 11. Marco de referencia galáctico: Centro Galáctico como origen (0,0,0)

- **Decisión:** el Centro Galáctico (Sagittarius A*) es el origen (0,0,0) del sistema de coordenadas sector. Todas las posiciones (starfield, Sol, AC-1) son relativas al Centro Galáctico.
- **Plano de referencia:** el ángulo 0 rad está definido por la línea imaginaria que conecta el Centro Galáctico con Sol. Esto da relevancia histórica al Sol como punto de referencia angular.
- **Motivo:** cumple la solicitud de tener un estándar estable a nivel galáctico y un plano de referencia bien definido.

## 12. Tiempo galáctico como unidad estándar

- **Decisión:** el tiempo de simulación se mide en años terrestres internamente, pero se expone como **Años Galácticos** en el HUD. 1 Año Galáctico = tiempo que tarda Sol en completar una órbita alrededor del Centro Galáctico (~225 millones de años terrestres).
- **Funciones de conversión:** `galactic_years_to_sim_years()` y `sim_years_to_galactic_years()` en `core/src/system.rs`.
- **Motivo:** da sentido físico al movimiento observado: al avanzar el tiempo, el jugador ve la galaxia girar alrededor del Centro Galáctico y puede medir ese progreso en unidades galácticas.

## 13. Sol y AC-1 orbitando el Centro Galáctico

- **Decisión:** Sol y AC-1 giran rígidamente alrededor del Centro Galáctico (origen) con la misma `omega` (calculada desde el radio galáctico de Sol). Su separación es constante (4.37 ly).
- **Generación:** se elimina la zona de exclusión fija alrededor de Sol. En su lugar, cada estrella candidata se testa con una verificación analítica: su distancia mínima a Sol durante los próximos 10,000 años simulados debe ser mayor que 4.37 ly (distancia Sol-AC-1). Esto garantiza que AC-1 siga siendo el sistema más cercano durante al menos 10,000 años. Las estrellas dentro de ±30 ly del radio galáctico de Sol comparten el `omega` de Sol (grupo rígido local).
- **Nota:** los 12,000 puntos son mundos/sistemas visuales futuros, no sistemas jugables. Sol y AC-1 siguen siendo los dos únicos sistemas conocidos por el tutorial.

## 14. Coordenadas canónicas vs representación interna

- **Decisión:** `GalacticPos` (en `core/src/coords.rs`) representa posiciones en el marco galáctico con origen en (0,0,0). `SectorPos` y `LocalPos` se mantienen para las capas inferiores (GDD 5.3). Polar es la representación interna de generación/rotación galáctica; Cartesian sigue siendo el contrato público.
- **Motivo:** simplifica la rotación galáctica y los brazos espirales sin rehacer las capas inferiores existentes.

## 15. Brazos espirales geométricos + onda de densidad visual

- **Problema:** el modelo anterior (rotación diferencial pura) enrollaba los brazos en anillos (classic winding problem).
- **Solución de dos capas:**
  1. **Geometría base:** estrellas colocadas directamente en espirales logarítmicas (`theta = armBase + r * cot(pitch)`) con dispersión gaussiana + disco exponencial suave + núcleo denso. Esto da brazos que "existen" en la distribución inicial.
  2. **Onda de densidad visual (render):** un patrón logarítmico que rota rigidamente a `patternSpeed` (0.8 rad/año) modula `size` y `alpha` de las estrellas que pasan por los brazos en cada frame. El patrón no se enrolla; las estrellas fluyen a través de él.
- **Parámetros clave:** `galaxyPitchDeg` (14°), `galaxyArmFraction` (0.7), `galaxyArmDispersionLy` (1.5), `galaxyDiskScaleLengthLy` (120), `galaxyCoreScaleLy` (8), `galaxyCoreFraction` (0.15), `galaxyPatternSpeed`, `galaxyPatternWidthLy`, `galaxyPatternContrast`.
- **Resultado visual:** brazos definidos que mantienen forma mientras rotan lentamente; estrellas individuales cruzan los brazos con distinta velocidad orbital (efecto "granular" realista).
