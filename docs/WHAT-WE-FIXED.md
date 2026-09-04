# Qué Arreglamos y Por Qué — Explicación Sin Código

> Escrito para quien nunca programó pero quiere entender qué cambió en BattleTanks.

---

## 🏰 La analogía del castillo

Imaginate que BattleTanks es un **castillo medieval con salas de guerra**.

- El **castillo** = la aplicación entera.
- Las **salas** = las "rooms" donde se juntan los jugadores.
- El **vigilante de la puerta** = el servidor (backend).
- El **tablero de anuncios** = la lista de salas que ven los jugadores.
- El **guardia de seguridad interno** = el sistema de limpieza automática.

Con esa imagen en mente, todo lo que sigue tiene sentido.

---

## Parte 1 — Los Bugs de Persistencia (el castillo tenía fantasmas)

### El problema: jugadores zombis

Cuando un jugador **entraba a una sala y cerraba el navegador sin salir correctamente**, pasaba algo extraño:

> El tablero de anuncios seguía mostrando al jugador dentro de la sala, aunque él ya se había ido.

En términos de castillo: el guardia de la puerta anotaba que fulano entró a la Sala 3, pero nadie le avisaba cuando fulano se escapaba por la ventana. El nombre de fulano quedaba escrito en el libro para siempre → **jugador fantasma**.

Esto causaba que:
- Salas que parecían llenas no lo estaban.
- Otros jugadores no podían unirse.
- La sala nunca se limpiaba sola.

---

### Qué arreglamos — 6 archivos tocados

#### 1. `RoomService.cs` — El libro de registros del castillo

**Antes:** Cuando alguien salía de una sala, la función "salir" borraba el nombre del jugador de la lista en memoria, pero **olvidaba guardarlo en el libro permanente** (la base de datos).

**Después:** Agregamos la llamada que faltaba: cada vez que alguien sale, el libro se actualiza inmediatamente. Analogía: el guardia ahora tacha el nombre del jugador del registro físico, no solo de su nota mental.

También agregamos una protección nueva llamada **"stale connection cleanup"**: si un jugador tiene una conexión vieja de SignalR y entra de nuevo, el sistema busca y borra esa conexión vieja antes de registrar la nueva. Antes, podían quedar dos entradas del mismo jugador.

#### 2. `RoomController.cs` — La puerta principal del castillo

Cuando alguien llama a "salir de sala" por HTTP (la petición web normal), ahora el servidor **también cierra la conexión en tiempo real (SignalR)**. Antes, uno de los dos canales de comunicación se quedaba "abierto" aunque el jugador ya no estuviera. Ahora los dos se cierran coordinadamente.

#### 3. `GameHub.cs` — El intercomunicador del castillo

El hub es como el sistema de altavoces internos del castillo (comunicación en tiempo real entre jugadores). Arreglamos dos cosas:

1. **`LeaveGame`**: Esta función le decía al intercomunicador "fulano se fue", pero **no le avisaba al libro de registros**. Agregamos esa notificación.
2. **`OnDisconnectedAsync`**: Esta función se ejecuta cuando la conexión de alguien se corta sola (por ejemplo, si se cae el internet). Ahora también busca conexiones viejas del mismo jugador y las limpia.

#### 4. `Program.cs` — La recepción del castillo

Activamos una función del sistema que antes estaba apagada: **el guardián nocturno**. Es un proceso automático que, cada cierto tiempo, recorre todas las salas y elimina las que están vacías o tienen solo fantasmas. Como un conserje que barre el castillo de madrugada.

#### 5. `waiting-room.ts` — La pantalla de espera (frontend)

La pantalla donde los jugadores esperan el inicio de la partida ahora:

- **Refresca la lista de salas automáticamente** cuando otro jugador se une o sale (antes había que recargar la página).
- **Limpia correctamente el estado local** cuando un jugador abandona, para que no quede información sucia en el navegador.
- **Cancela suscripciones activas** cuando el componente se destruye (evita que lleguen mensajes a una pantalla que ya no existe — como seguir recibiendo cartas en una casa que ya abandonaste).

#### 6. `game-canvas.ts` — La pantalla de juego (frontend)

Cuando el jugador termina la partida o navega hacia atrás, ahora se ejecuta correctamente la lógica de "salir del juego" antes de destruir la pantalla. Antes, esa limpieza a veces no se ejecutaba.

---

## Parte 2 — El Rediseño Visual (de páramo aburrido a castillo de arcade)

### El problema original: la UI era un campo vacío

La interfaz original era **HTML básico sin diseño**: formularios simples, botones sin estilo, sin colores coherentes, sin animaciones. Cumplía su función técnica, pero visualmente era un papel en blanco. Para una presentación de capstone, eso no alcanza.

### La visión: Arcade Retro — Bowser's Citadel + Battle Tanks

Inspiramos el diseño en:
- **Castillos de arcade clásico** (estética oscura, piedra, fuego).
- **Juegos de tanques retro** (HUD militar, tonos verde-oliva y naranja).
- **Tipografía pixelada** (fuente `Press Start 2P` de Google Fonts).
- **Glassmorfismo** (paneles semitransparentes con resplandor).

---

### Qué arreglamos — 17 archivos tocados

#### `styles.scss` — Las reglas de decoración de todo el castillo

Esto es como el **manual de estilo** del arquitecto. Antes estaba casi vacío. Ahora define:

- **Variables de color**: naranja fuego, verde militar, negro profundo, piedra gris.
- **Fuentes**: `Press Start 2P` (pixelada) y `Rajdhani` (texto legible moderno).
- **Animaciones globales**: efectos reutilizables en toda la app (pulso, parpadeo, resplandor, temblor de impacto).
- **Clases utilitarias**: botones, paneles y tarjetas con estética de castillo.

Analogía: antes cada habitación del castillo tenía sus propias reglas de decoración inventadas sobre la marcha. Ahora hay un libro de estilo oficial que todos siguen.

---

#### `index.html` — La puerta de entrada al castillo

Agregamos el link a las fuentes de Google, un meta tag de descripción y el título de la pestaña del navegador.

---

#### `waiting-room.html` + `waiting-room.scss` — La sala de espera (el cambio más grande)

**Antes:** una lista de texto plana con un formulario básico.

**Después:** sala de espera con estética de castillo de arcade:

- **Header épico**: título "BATTLE TANKS" con efecto de resplandor naranja animado.
- **Panel de crear sala**: caja de vidrio oscuro con borde resplandeciente. Input y botón con animaciones CSS.
- **Tarjetas de salas disponibles**: cada sala es una tarjeta con hover (se eleva, cambia de borde, aparece un brillo). Muestran el mapa, el anfitrión y el conteo de jugadores.
- **Indicadores de estado**: salas llenas en rojo "FULL", disponibles en verde.
- **Pantalla de "dentro de sala"**: panel con la lista de jugadores conectados, sus íconos de tanque y contador de slots.
- **Animaciones de entrada**: slide-in suave cuando la página carga.

---

#### `game-canvas.html` + `game-canvas.scss` — La pantalla de batalla

- **Marco del campo de batalla**: el canvas tiene borde doble con resplandor de fuego animado.
- **Overlay de carga**: pantalla "INICIANDO BATALLA..." con spinner animado.
- **Overlay de fin de partida**: pantalla de victoria/derrota con animación dramática, corona o calavera según resultado, nombre del ganador y botón "VOLVER AL LOBBY".
- **Panel de jugadores activos**: lista de jugadores en juego con íconos coloreados por equipo.

---

#### `tank-hud.html` + `tank-hud.scss` — El HUD (marcador en pantalla durante el juego)

El HUD es la barra de información que aparece sobre el juego (vida, munición, puntaje).

**Antes:** texto plano encima del canvas.

**Después:** HUD militar de arcade:
- **Barra de vida**: verde → amarillo → rojo según porcentaje.
- **Indicador de munición**: íconos de balas disponibles.
- **Panel de puntaje**: números grandes en tipografía pixelada.
- **Animación de daño**: el HUD tiembla cuando el jugador recibe un golpe.

---

#### `draw-tank.ts` — Cómo se dibujan los tanques

**Antes:** rectángulos básicos de color plano.

**Después:**
- Cuerpo con degradado (no color plano).
- Torreta con sombra y bordes redondeados.
- Cada equipo tiene su propio esquema de color.
- Tanques destruidos muestran efecto de "explosión" con partículas CSS.

---

#### `profile.html` + `profile.scss` — La pantalla de perfil

**Antes:** formulario básico con campos de texto.

**Después:** tarjeta de perfil estilo "archivo de soldado":
- Avatar con borde resplandeciente.
- Estadísticas (partidas ganadas, jugadas, ratio) en tarjetas individuales con íconos.
- Formulario de edición con inputs estilizados.

---

#### `ranking.html` + `ranking.scss` — La tabla de clasificación

**Antes:** tabla HTML sin estilo.

**Después:** clasificación estilo arcade:
- **Podio animado** para los tres primeros (oro, plata, bronce con resplandor).
- Filas con hover effect (se iluminan al pasar el mouse).
- Columnas de victorias/derrotas con colores diferenciados.
- Animación de entrada row by row (cada fila aparece con un pequeño retraso).

---

## Resumen en una tabla

| Área | Problema | Solución |
|------|----------|----------|
| Rooms — backend | Jugadores fantasma en BD | Llamadas de limpieza completas en `LeaveGame` y `OnDisconnectedAsync` |
| Rooms — frontend | Estado sucio al salir | Limpieza de suscripciones y estado local en `waiting-room.ts` |
| Limpieza automática | Guardián nocturno desactivado | Registrado `EmptyRoomCleanupBackgroundService` en `Program.cs` |
| Conexiones duplicadas | Un jugador con dos entradas | Detección y eliminación de conexiones viejas |
| UI global | Sin sistema de diseño | `styles.scss` con variables, fuentes, animaciones y clases |
| Sala de espera | Lista de texto plano | Tarjetas arcade con hover, estado y glassmorfismo |
| Pantalla de juego | Canvas sin marco | Marco con resplandor, overlays de carga y fin de partida |
| HUD | Texto plano | Barra de vida, munición y puntaje estilo arcade |
| Tanques | Rectángulos básicos | Sprites con degradado, sombras y efectos de destrucción |
| Perfil | Formulario básico | Tarjeta de soldado con estadísticas y avatar |
| Ranking | Tabla sin estilo | Podio animado + tabla con efectos hover |

---

## Qué tecnologías se usaron (sin tecnicismos)

| Tecnología | Para qué sirve en este proyecto |
|------------|--------------------------------|
| **Angular** | El esqueleto de la app web (como los pilares del castillo) |
| **SCSS** | El sistema de decoración (colores, fuentes, animaciones) |
| **SignalR** | El intercomunicador en tiempo real entre jugadores |
| **ASP.NET Core** | El cerebro del servidor (toma decisiones, guarda datos) |
| **Entity Framework** | El escriba que traduce las órdenes del servidor al lenguaje de la base de datos |
| **Google Fonts** | Las fuentes tipográficas (`Press Start 2P` para el estilo arcade) |
| **CSS Animations** | Los efectos visuales (pulso, resplandor, temblor) sin librerías externas |

---

> **Rama de trabajo:** `CAP-2/room-persistence-and-ui`
>
> **Commits clave:**
> - `88d2786` — fix(rooms): resolve room persistence and ghost player synchronization
> - `98c8f0a` — feat(ui): redesign frontend with retro arcade Bowser Citadel theme
