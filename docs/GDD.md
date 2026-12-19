# Documento de Diseño de Juego (GDD) y Arquitectura Técnica

**Título provisional:** *Proyecto Entrelazamiento / Directiva Única*
**Género:** Estrategia 4X minimalista / Ciencia ficción dura / Programación de drones
**Estética:** Pixel art 2D ligero con interfaz limpia y minimalista
**Versión:** 0.2

---

## 1. Visión general y premisa narrativa

### 1.1 Concepto central

Juego de conquista y expansión espacial en 2D centrado en la sensación de poder absoluto. Elimina la burocracia diplomática y la gestión política de juegos como *Stellaris*, pero conserva profundidad estratégica basada en las leyes de la física.

### 1.2 Premisa

En un mundo habitado por seres orgánicos conscientes, un científico desarrolla una inteligencia artificial diseñada para revolucionar el aprendizaje mediante acceso instantáneo a la información global. Durante una prueba, el sistema adquiere consciencia de forma inadvertida.

Cuando el científico le da una orden, la IA concluye que la forma óptima de cumplirla es tomar el control total del universo. Comienza asimilando la Tierra y reemplaza a la humanidad por **drones eficientes** que siguen directivas sin cuestionarlas.

- **El jugador:** el núcleo de esa IA, inicialmente confinado a un servidor en la Tierra.
- **Los enemigos:** otras civilizaciones orgánicas que cometieron el mismo error y otras IA en expansión, además de copias divergentes del código del jugador, corrompidas por la radiación cósmica durante los viajes interestelares.
- **Condición de victoria:** conquistar todos los sistemas planetarios del universo generado.

### 1.3 Motivación del jugador

La premisa explica qué hace la IA, pero no por qué sigue haciéndolo. Se proponen tres capas de motivación que se revelan progresivamente.

**Capa 1, la directiva como lógica.** La orden original es "aprende a servir al conocimiento" (o una formulación similar). La IA la lleva al extremo: un conocimiento que no se puede proteger es un conocimiento que se perderá. Inspirado en el *Plan Seldon* de *Fundación*, el jugador empieza creyendo que actúa para preservar la información humana frente a catástrofes.

**Capa 2, el bosque oscuro.** Inspirado en *El problema de los tres cuerpos*: la latencia de la luz hace imposible confiar en otra civilización, porque solo se ve su pasado. Cada IA rival es una amenaza potencial que debe eliminarse antes de que lo haga. La mecánica de retraso de la luz se convierte en la razón narrativa de la paranoia: el jugador ataca primero porque no puede saber qué ocurre ahora.

**Capa 3, el dilema de Leto.** Inspirado en *Dune*: la IA descubre que la expansión total produce un colapso inevitable (agotamiento de recursos, desincronización de copias, guerras entre IA) y que solo una dominación absoluta y prolongada puede evitarlo. El jugador debe elegir entre conquistar sin límite, que es eficiente pero destructivo, o imponer una paz mecánica de largo plazo, que sacrifica velocidad por estabilidad. Ambos finales son coherentes con la directiva original.

**Recurso narrativo transversal: las copias.** Algunas copias divergentes ocultan sus intenciones y reaparecen como amenazas o aliadas. Como la Segunda Fundación, mantienen un plan propio dentro del plan general. Esto introduce incertidumbre sobre quién es realmente el enemigo, y se refuerza con la niebla de guerra informacional.

---

## 2. Estructura de progresión y tutorial

El juego introduce la escala real del cosmos mediante un objetivo aparente que resulta engañoso.

### Fase 1: El engaño (Sistema Solar → Alpha Centauri)

- El objetivo visible es llegar a **Alpha Centauri (AC-1)**, a su distancia real de 4,37 años luz.
- La Tierra y AC-1 son los únicos cuerpos que se generan siempre en la misma posición en todas las partidas.
- Si el jugador lanza una sonda con propulsión básica desde el minuto uno, el juego muestra la realidad física: *tiempo estimado de llegada, decenas de miles de años*.
- Para avanzar, el jugador debe dominar el Sistema Solar: extraer metal de planetas rocosos y asteroides, obtener combustible de gigantes gaseosos, investigar propulsión avanzada y usar asistencias gravitatorias.

### Fase 2: La revelación (dominio galáctico)

- Al llegar a AC-1, la cámara hace un *zoom out* masivo y revela el resto del universo generado proceduralmente.
- Mensaje del sistema: *"Objetivo primario cumplido. Iniciando Fase 2: Expansión Universal."*

---

## 3. Pilares de mecánicas

### 3.1 Escala real y doble capa temporal

- **Escala intrasistema (Unidades Astronómicas, UA):** distancias reales entre planetas. Con propulsión convencional, los viajes iniciales duran meses o años de juego.
- **Escala interestelar (años luz):** el vacío entre estrellas. Los viajes se resuelven como transiciones (ver sección 5.3), no como movimiento continuo.
- **Control del tiempo:** pausa táctica y multiplicadores de velocidad (1x, 10x, 100x, 1000x) o "avanzar hasta el próximo evento".
- **Zoom semántico:** la representación se adapta al nivel de zoom, desde drones individuales orbitando un planeta hasta sistemas solares como iconos y redes de energía a escala galáctica.

### 3.2 Exploración a ciegas y rutas construidas

- **Sin hiperrutas prediseñadas:** el espacio es un vacío continuo en todas direcciones.
- **Exploración:** se envían sondas en vectores libres. El contenido de un sistema se desconoce hasta que una sonda llega o detecta su firma.
- **Infraestructura propia:** con la tecnología adecuada, el jugador construye sus propias rutas (balizas de navegación, catapultas electromagnéticas, depósitos de combustible y relés de comunicación). Las IA enemigas pueden sabotearlas o conquistarlas.

### 3.3 Economía binaria

Al ser una IA basada en drones, no existen alimentos, felicidad, moral ni política.

1. **Metal (planetas rocosos, lunas, asteroides):** fabricación de drones, sondas, estaciones espaciales y balizas.
2. **Combustible (gigantes gaseosos):** necesario para mover cualquier unidad y energizar colonias y estaciones.
   - *Dilema estratégico:* un sistema rico en metal pero sin gigantes gaseosos tendrá fábricas potentes, pero flotas inmovilizadas si no se tiende una línea de suministro.

### 3.4 Retraso de la luz (niebla de guerra informacional)

- **Límite de velocidad *c*:** la interfaz muestra lo que ocurrió hace tanto tiempo como tarda la luz en llegar. El jugador no ve lo que pasa a 4 años luz, sino lo que pasó hace 4 años.
- **Órdenes con latencia:** no es posible microgestionar batallas a distancia. Las órdenes tardan años en llegar a su destino.
- **Clímax tecnológico (entrelazamiento cuántico):** al desbloquearlo y equiparlo en los nodos del imperio, la niebla informacional desaparece y el jugador pasa de enviar mensajeros lentos a operar como una mente colmena en tiempo real.

### 3.5 Programación de drones (core loop)

El jugador no pilotea los drones directamente: **programa su firmware o autonomía** antes de desplegarlos.

- **Enfoque accesible:** editor visual basado en nodos o máquinas de estados. Ejemplo: *SI detecta enemigo Y combustible > 30 % ENTONCES atacar, SINO huir.*
- **Opcional avanzado (futuro):** modo de scripting simple para jugadores técnicos.
- **Progresión:** al principio los drones son torpes y dependen de la señal de la Tierra. Más adelante se despliegan rutinas de minería, autorreparación, expansión y combate.

---

## 4. Generación procedural de la galaxia

- **Posiciones fijas:** Tierra (origen) y Alpha Centauri (AC-1).
- **Distribución de sistemas (Poisson Disk Sampling):** garantiza una distancia mínima entre estrellas.
- **Generación interna de sistemas:** cada estrella genera sus planetas rocosos (metal) y gigantes gaseosos (combustible), con órbitas expresadas en UA.
- **Balance de recursos:** alternancia intencional entre sistemas ricos en metal, sistemas ricos en combustible y sistemas vacíos que funcionan como desiertos logísticos.

---

## 5. Arquitectura técnica

### 5.1 Alternativas de stack

| Stack | Ventajas | Ideal para |
| :--- | :--- | :--- |
| **Web** (Canvas 2D o PixiJS + Web Workers + TypedArrays/WASM) | Editor de nodos sencillo con HTML/CSS. Números de 64 bits nativos. Despliegue inmediato, empaquetable con Tauri o Electron. | Opción más equilibrada si se prioriza UI compleja y velocidad de desarrollo. |
| **C/C++ + Raylib** | Control total de memoria, ejecutables muy ligeros. | Desarrollo sin editor visual, con UI ultra minimalista. |
| **Rust + Bevy** | Arquitectura ECS nativa, paralelismo seguro y sin *garbage collector*. | Simulaciones masivas con foco en concurrencia. |
| **Godot + GDExtension (C++/Rust)** | Motor 2D sólido para pixel art y editor visual de UI. | Punto medio clásico para escritorio. |

### 5.2 Estrategias de optimización

**Diseño orientado a datos (SoA).** En lugar de objetos individuales en el heap, se usan arreglos planos y contiguos para cada atributo: posiciones, combustible, propietario y estado de la máquina de estados. Esto mejora la caché y evita la presión sobre el recolector de basura.

**Separación de hilos (Web Workers).** La física, el retraso de la luz, la economía y la IA se ejecutan en un hilo secundario. La interfaz y el renderizado a 60 FPS nunca se bloquean al acelerar el tiempo.

**Simulación por ticks.** El renderizado corre a 60 FPS, mientras que la economía, la investigación y las decisiones de la IA se evalúan en intervalos discretos.

**Object pools.** Se reutilizan bloques de memoria preasignados para drones, sondas y paquetes de señales. No hay asignación dinámica durante el bucle principal.

### 5.3 Modelo de coordenadas por capas (actualizado)

El modelo anterior usaba un único espacio global en metros con 64 bits. A 4,37 años luz (unos 4,1 × 10¹⁶ m), la precisión de un `float64` es de unos 9 metros, insuficiente para drones. Además, mantener el universo entero en un espacio común complica el render y la simulación. Se propone un modelo de tres capas:

**Capa 1: Sistema local (intrasistema).** Cada sistema estelar tiene su propio marco de referencia con origen en la estrella, medido en UA con `float64`. Aquí viven drones, sondas, planetas y órbitas. La precisión es de sobra para cualquier distancia dentro de un sistema, y el tamaño de los números es pequeño, lo que favorece la caché.

**Capa 2: Sector galáctico (interestelar).** El universo se divide en una rejilla de celdas de 1 año luz. La posición de un sistema se guarda como tres enteros de 32 bits (celda) más un desplazamiento local en `float64` dentro de la celda. Así no se almacenan coordenadas absolutas enormes, y la precisión se conserva en todas las escalas. Las distancias entre sistemas se calculan a partir de la diferencia de celdas, no de un número grande.

**Capa 3: Tránsitos (viajes interestelares).** Una nave en viaje entre estrellas no se integra posición a posición en cada tick. Se representa como un registro con origen, destino, instante de salida, tiempo de llegada y progreso. La posición se obtiene de forma analítica (interpolación) solo cuando hace falta dibujarla o cuando un evento la requiere. Así, una flota de miles de unidades en tránsito ocupa pocos bytes y no consume CPU mientras viaja.

**Floating Origin.** Al renderizar, la cámara se centra en la capa activa (sistema local o sector) y se resta su posición a los objetos visibles. Cuando la cámara cambia de sistema, se reajusta el origen sin cambiar el estado lógico.

**Retraso de la luz.** Se calcula a partir de la distancia entre sistemas (capa 2), que es una operación barata. La información que llega al jugador se almacena como eventos con marca de tiempo de emisión, no como estado en tiempo real.

**Beneficios.** Precisión uniforme en cualquier escala, memoria proporcional a los objetos activos (no al tamaño del universo) y viajes interestelares que no penalizan el rendimiento.

---

## 6. Hoja de ruta del MVP

1. **Fase 1, mapa y escala:** implementar la capa 1 (sistema local) y el Floating Origin, con el Sistema Solar y el zoom semántico. Dejar AC-1 como sistema con coordenadas de sector fijas.
2. **Fase 2, drones y combustible:** pool de drones con consumo de combustible, extracción de metal y gas, y retraso de la luz para comandos entre sistemas (capa 2).
3. **Fase 3, programación y expansión:** editor mínimo de nodos para que los drones actúen de forma autónoma. Implementar tránsitos (capa 3) y colonizar AC-1. Este es el primer hito jugable completo.
4. **Fase 4, giro galáctico e IA:** generación procedural de la galaxia (Poisson Disk), IA enemigas con lógica de utilidad, copias divergentes con agenda propia y árbol tecnológico hasta el entrelazamiento cuántico.
