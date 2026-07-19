## Actividad 2 


### Introducción

El manejo de estado en aplicaciones Angular ha evolucionado significativamente desde la adopción de Signals como primitiva reactiva nativa del framework. NgRx, tradicionalmente la solución más adoptada para estado global, presentó SignalStore como alternativa liviana basada en Signals. Esta investigación compara ambas soluciones desde la perspectiva práctica de una aplicación en tiempo real como Battle Tanks.


### 1. ¿Qué ventajas ofrece SignalStore frente a NgRx?

La principal ventaja de SignalStore es la reducción drástica de boilerplate. Mientras que NgRx clásico requiere al menos cuatro archivos separados por feature (actions, reducer, selectors, effects), SignalStore condensa todo en una sola función `signalStore()` usando `withState`, `withComputed`, `withMethods` y opcionalmente `withHooks`. En el PoC que implementé para esta semana, el store completo de jugadores ocupa un solo archivo de aproximadamente 60 líneas en NgRx clásico habría requerido al menos tres archivos con más de 100 líneas en total. SignalStore se integra de forma natural con el sistema de Signals de Angular. Los selectores en NgRx clásico devuelven observables que requieren `async pipe` o `store.selectSignal()` para consumirse. En SignalStore, todo es un signal: `store.players()`, `store.playerCount()`, `store.selectedPlayer()`. Esto elimina la necesidad de manejar suscripciones manualmente y simplifica los templates.

Otra ventaja importante es la composición mediante `signalStoreFeature`. Se pueden crear features reutilizables (como manejo de loading status, paginación, filtros) y combinarlas en cualquier store. En NgRx clásico esto implicaría crear meta-reducers o abstracciones más complejas. Además, SignalStore permite usar `patchState` con actualizaciones parciales del estado sin necesidad de escribir reducers completos.

### 2. ¿Cuál es más adecuado para aplicaciones en tiempo real y por qué?

Para aplicaciones en tiempo real como Battle Tanks, donde los eventos WebSocket llegan constantemente con posiciones de jugadores, disparos y cambios de estado, SignalStore ofrece ventajas concretas. Los eventos del servidor se traducen directamente a llamadas a métodos del store sin pasar por el pipeline actions → effects → reducer. Cuando llega un `PlayerMoved`, solo se ejecuta `store.movePlayer(id, dx, dy)` con un `patchState` inmediato. Esto hace que la latencia entre la llegada del evento y la actualización de la UI sea mínima.La reactividad granular de Signals evita actualizaciones innecesarias del DOM. Si solo cambia la posición de un jugador, Angular solo re-renderiza ese elemento específico en lugar de verificar todo el árbol de componentes. En el contexto de un juego con múltiples jugadores moviéndose simultáneamente, esto tiene un impacto directo en la fluidez. Dicho esto, NgRx clásico sigue siendo superior cuando se requiere auditoría estricta de cada cambio de estado, trazabilidad completa con Redux DevTools, o cuando los side effects involucran múltiples fuentes asíncronas encadenadas. Para un juego en tiempo real de complejidad moderada, SignalStore es la opción más pragmática.

### 3. ¿Cómo afecta cada uno al rendimiento y mantenibilidad del código?

**Rendimiento:** SignalStore aprovecha el sistema de change detection zoneless de Angular. Los signals actualizan solo los componentes que los consumen, sin recorrer el árbol completo. NgRx clásico, incluso con `OnPush`, depende de observables que notifican a través de `async` pipes, lo que puede generar verificaciones innecesarias si no se estructuran correctamente. En benchmarks prácticos, SignalStore tiene un bundle size de aproximadamente 4KB comprimido, frente a 15-20KB del stack completo de NgRx clásico.

**Mantenibilidad:** Aquí hay un trade-off importante. SignalStore reduce la cantidad de archivos y la curva de aprendizaje, lo que facilita la incorporación de nuevos desarrolladores. Un desarrollador que conoce Signals en Angular puede entender SignalStore rápidamente. Sin embargo, NgRx clásico impone una estructura rígida que, aunque verbosa, hace que cualquier flujo de datos sea explícito y rastreable. En equipos grandes, la separación forzada entre actions, reducers y effects evita que la lógica de negocio se disperse.

Mi experiencia personal con ambos: para el HMK de Signals trabajé con `signal()` y `computed()` directamente. Al implementar SignalStore en el PoC, la transición fue natural. Para el proyecto Battle Tanks, donde el estado de juego se actualiza constantemente, prefiero SignalStore por la simplicidad del flujo.

### 4. ¿Qué nuevas características trae SignalStore en Angular 19+?

A partir de NgRx 19, SignalStore incluye varias características que mejoran su expresividad:

- **`withProps()`**: permite definir propiedades arbitrarias dentro del store, como servicios inyectados o recursos, sin tener que pasarlos como parámetros en cada método.
- **`signalMethod()`**: helper que convierte automáticamente los argumentos de un método en signals, facilitando la conexión con inputs de componentes o eventos del DOM.
- **`rxMethod()`**: para integrar operadores RxJS cuando se necesita, manteniendo la compatibilidad con flujos asíncronos existentes sin abandonar el ecosistema de signals.
- **Integración con Resource API**: se puede usar la nueva API `resource()` directamente dentro del store para data fetching reactivo con loading/error states automáticos.
- **`withEntities()`**: maneja colecciones de entidades con operaciones CRUD predefinidas (`addEntity`, `removeEntity`, `updateEntity`, `setAllEntities`), eliminando la necesidad de escribir lógica repetitiva para cada colección.
- **DevTools plugin**: las herramientas de depuración ahora soportan SignalStore, permitiendo inspeccionar el estado y las transiciones.
- **Lifecycle hooks**: `withHooks` permite ejecutar lógica en `onInit` y `onDestroy` del store, lo que facilita la carga inicial de datos sin ensuciar los componentes.


### Conclusión

SignalStore representa un avance significativo en la gestión de estado para Angular, especialmente en aplicaciones nuevas o de complejidad moderada que ya usan Signals. Para el proyecto Battle Tanks, donde los eventos en tiempo real y las actualizaciones frecuentes de posición son la norma, SignalStore ofrece el equilibrio correcto entre simplicidad y rendimiento. NgRx clásico sigue siendo una opción válida para aplicaciones empresariales que requieren trazabilidad estricta, pero para este proyecto, SignalStore es la elección más natural.


### Referencias

- NgRx official documentation  SignalStore guide. https://ngrx.io/guide/signals/signal-store
- SharpSkill  NgRx Signal Store vs Classic NgRx in 2026: Complete Comparison Guide. https://sharpskill.dev/en/blog/angular/ngrx-signal-store-vs-classic-ngrx-comparison
- Offering Solutions Comparing Angular State Management: NgRx Classic, Signal Store, and the Events Plugin (Fabian Gosebrink, May 2025). https://offering.solutions/blog/articles/2025/05/13/angular-state-management-comparison/
- ABP Community  Angular 22 State Management: Signals, SignalStore, or NgRx? (Sumeyye Kurtulus, June 2026). https://abp.io/community/articles/angular-22-state-management-signals-signalstore-or-ngrx-yq8zg0nw
- Angular Architects  Using the Resource API with the NGRX Signal Store (Manfred Steyer, June 2025). https://www.angulararchitects.io/blog/using-the-resource-api-with-the-ngrx-signal-store
- GitHub  angularexample/angular-signalstore-example (JC Lango). https://github.com/angularexample/angular-signalstore-example
