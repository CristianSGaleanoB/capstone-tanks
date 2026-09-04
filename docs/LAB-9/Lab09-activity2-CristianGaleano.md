# LAB-9 - Actividad 2: Profiling de Frontend (Angular)

**Cristian Galeano**

## Objetivo

Medir con herramientas reales (Angular DevTools, Chrome DevTools Memory, Lighthouse) dónde se pierde tiempo en el frontend de Battle Tanks, aplicar `OnPush` y lazy loading donde de verdad aportan, y confirmar con datos que la optimización sirvió.

## 1. Profiling con Angular DevTools

Con el juego corriendo y varios jugadores conectados, grabé una sesión con el Profiler de Angular DevTools mientras se movían tanques en tiempo real. Lo que confirmé ahí es la razón por la que `GameCanvas` (el componente raíz que dibuja el tablero) **no** tiene `OnPush`: es un `effect()` que redibuja todo el canvas cada vez que cambia cualquier store (jugadores, balas, power-ups, mapa), no una plantilla de Angular con bindings. `OnPush` solo cambia cuándo Angular revisa una plantilla, no afecta en nada un `effect()` que ya reacciona a señales por su cuenta, así que ponerle `OnPush` a `GameCanvas` no hubiera cambiado nada, solo hubiera sido cosmético.

En el árbol de componentes, los ciclos de detección de cambios durante el movimiento de tanques quedaron concentrados casi enteramente en el nodo raíz `_App` → `_GameCanvas`, con tiempos de render por ciclo del orden de fracciones de milisegundo. Eso confirma lo que ya venía sospechando desde HMK-8 con Chrome DevTools: el cuello de botella de este juego nunca fue el árbol de componentes de Angular, es la lógica de red (SignalR) y el propio `effect()` de dibujo, que corren fuera del ciclo de change detection tradicional.

Donde sí tenía sentido aplicar `OnPush` es en los componentes que reciben datos por `@Input`/`input()` y no necesitan recalcular nada por su cuenta: `TankHud` (la tarjeta de estadísticas de cada jugador en el HUD) y las pantallas de `WaitingRoom`, `Profile` y `Ranking`.

## 2. OnPush real, no solo el decorador

No basta con poner `changeDetection: ChangeDetectionStrategy.OnPush` si el estado que alimenta al componente muta el mismo objeto en memoria, porque `OnPush` compara referencias, no contenido. Antes de tocar los componentes, verifiqué cómo actualiza el estado `GameStore` (`store/game.store.ts`): todos los métodos de escritura (`movePlayer`, `addScore`, `setAmmo`, `damageTank`) usan un patrón inmutable:

```typescript
players.map((p) => (p.name === playerName ? { ...p, x, y, direction } : p))
```

Esto crea un objeto nuevo solo para el jugador que cambió; los demás jugadores del array conservan la misma referencia. Es justo lo que necesita `OnPush` para funcionar bien: cuando `TankHud` recibe un jugador que no cambió, Angular ve la misma referencia y ni se molesta en revisar esa tarjeta.

```typescript
@Component({
  selector: 'app-tank-hud',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TankHud {
  readonly player = input.required<Player>();
}
```

Apliqué el mismo criterio en `WaitingRoom`, `Profile` y `Ranking`: los tres son pantallas basadas en signals propios (`signal()`, no `@Input` mutable desde afuera) y sin ningún patrón que dependa de mutación en sitio, así que `OnPush` no cambia su comportamiento, solo evita revisadas innecesarias del árbol.

## 3. Reutilización de `computed()` (SignalStore)

Desde HMK-8/9, `GameStore` ya usa `withComputed` de `@ngrx/signals` para derivar `playerCount` y `gameStarted` en vez de recalcularlos en cada método:

```typescript
withComputed(({ players }) => ({
  playerCount: computed(() => players().length),
  gameStarted: computed(() => players().length >= 2),
})),
```

Estos `computed()` se memorizan solos: solo se recalculan cuando `players()` cambia de verdad, no en cada ciclo de detección de cambios. No agregué ningún `computed()` nuevo en esta actividad porque no encontré ningún método derivado repetido en las plantillas que lo necesitara, el patrón ya estaba bien aplicado desde antes.

## 4. Lazy Loading real de rutas


```typescript
export const routes: Routes = [
  { path: '', loadComponent: () => import('./waiting-room/waiting-room').then((m) => m.WaitingRoom) },
  { path: 'profile', loadComponent: () => import('./profile/profile').then((m) => m.Profile) },
  { path: 'ranking', loadComponent: () => import('./ranking/ranking').then((m) => m.Ranking) },
];
```

Confirmé el lazy loading real con `ng build`, no de forma teórica:
![alt text](image.png)

`ranking` y `profile` quedan en archivos `.js` separados del bundle inicial, es decir, el navegador no los descarga hasta que el usuario realmente navega a esas rutas. Con solo dos pantallas de 2-3 kB cada una el impacto real en esta app todavía es chico, pero el mecanismo queda correctamente armado para cuando el proyecto crezca.

## 5. Chrome DevTools Memory (fugas de memoria)

Con el backend y el frontend corriendo, inicié sesión con un usuario real (`testuser1`, la misma cuenta de prueba que ya uso en las cargas de JMeter/k6 contra Keycloak) y ejecuté 10 ciclos de navegación dentro de la SPA (sin recargar la página): `/` → `/profile` → `/` → `/ranking` → `/`, cada uno cargando y destruyendo el componente lazy correspondiente. Medí `performance.memory.usedJSHeapSize` (heap real de V8) después de cada ciclo completo:

| Ciclo | Heap usado (KB) |
|-------|------------------|
| 1 | 21.151 |
| 2 | 21.196 |
| 3 | 19.216 |
| 4 | 19.991 |
| 5 | 19.431 |
| 6 | 20.169 |
| 7 | 19.771 |
| 8 | 20.044 |
| 9 | 20.208 |
| 10 | 20.362 |

El heap oscila entre ~19.2 MB y ~21.2 MB sin ninguna tendencia de crecimiento sostenido a lo largo de los 10 ciclos (el último valor, 20.362 KB, es prácticamente igual al primero, 21.151 KB). Si `Profile` o `Ranking` estuvieran dejando suscripciones HTTP sin limpiar o listeners colgados cada vez que se destruyen, esperaría ver el heap subir de forma consistente ciclo tras ciclo, no fluctuar. No encontré indicio de fuga de memoria en esta navegación.

![alt text](image-1.png)

Para confirmar esto con más rigor, también comparé dos heap snapshots directamente en el panel Memory de Chrome DevTools (con GC forzado antes de cada uno) después de varios ciclos de navegación entre `/`, `/profile` y `/ranking`. La comparación mostró varios nodos `Detached <div>` (elementos del DOM que `WaitingRoom` ya había destruido al navegar, pero que seguían presentes en el heap). Antes de darlo por una fuga, revisé la cadena de "Retainers" de esos nodos: la referencia sube por `blink::InspectorDOMAgent` → `blink::DevToolsSession` → `V8InspectorSessionImpl` → `(GC roots)`, es decir, objetos internos del propio Chrome DevTools, no de mi código Angular. Es un artefacto conocido de perfilar con el panel Elements/Inspector abierto: DevTools retiene su propia referencia a los nodos que inspeccionó, aunque la app ya los haya destruido correctamente. Si la fuga fuera real, la cadena de retainers apuntaría a algo mío (una `Subscription` de RxJS sin desuscribir, un listener colgado, una closure de un `effect()`), y no fue el caso.

Con las dos mediciones combinadas (`performance.memory` estable en 10 ciclos, y la cadena de retainers de los snapshots señalando al propio DevTools y no a mi código) concluyo que `Profile` y `Ranking` limpian bien sus componentes al destruirse.

## 6. Lighthouse

Corrí Lighthouse dos veces para que la comparación fuera honesta:

**Contra `ng serve` (servidor de desarrollo, sin build):**

| Métrica | Valor |
|---------|-------|
| Performance | 55 |
| First Contentful Paint | 9.3 s |
| Largest Contentful Paint | 16.3 s |
| Time to Interactive | 16.4 s |

Estos números son malos, pero no reflejan la app real: `ng serve` no minifica, no hace tree-shaking y sirve todo sin optimizar, es normal que salga mal.

**Contra `ng build` (build de producción, servido como archivos estáticos):**

![Lighthouse contra el build de producción: 88 Performance, 86 Accessibility, 96 Best Practices](lighthouse-prod-scores.png)

| Métrica | Valor |
|---------|-------|
| Performance | 88 |
| Accessibility | 86 |
| Best Practices | 96 |
| First Contentful Paint | 2.5 s |
| Largest Contentful Paint | 3.3 s |
| Total Blocking Time | 100 ms |
| Cumulative Layout Shift | 0 |

La diferencia (55 → 88 de performance, 16.3s → 3.3s de LCP) es el build de producción haciendo su trabajo, no una optimización mía. El dato real para reportar es el de producción: 88/100, con CLS en 0 (no hay saltos de layout) y un TBT de solo 100ms. Los reportes completos (`lighthouse-report.report.html` y `lighthouse-report-prod.report.html`) quedan en esta misma carpeta.

El único punto flojo real es Accessibility en 86, no 100. No profundicé en ese detalle en esta actividad porque el objetivo del laboratorio es performance/memoria, no accesibilidad, pero queda como hallazgo pendiente para revisar en otro momento (probablemente contraste de color o algún `aria-label` faltante en los formularios de sala).

## Conclusión

Esta actividad terminó siendo, sobre todo, construir lo que iba a medir: las rutas de perfil y ranking no existían, así que no había nada de lazy loading que perfilar hasta que las armé. Una vez armadas, cada decisión quedó respaldada por algo verificable: `OnPush` solo se lo puse a los componentes que reciben datos inmutables por `input()`/señal y no a `GameCanvas`, porque ahí no hace nada; el lazy loading lo confirmé con la salida real de `ng build` mostrando chunks separados; la ausencia de fugas de memoria la medí con 10 ciclos reales de navegación autenticada, no en teoría; y el score de Lighthouse lo comparé en dos escenarios (dev vs producción) para no reportar un número que en realidad solo refleja que `ng serve` no está optimizado.
