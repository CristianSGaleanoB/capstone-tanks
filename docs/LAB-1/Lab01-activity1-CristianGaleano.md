# Lab 01 - Actividad 1: Configuración del Entorno de Desarrollo

**Estudiante:** Cristian Galeano  
**Fecha:** 10-07-2026 
**Rama:** `LB-1/Initial-Configuration-and-investigation`

## 1. Verificación de herramientas instaladas

### Node.js y npm

```
Comando: node --version
```

![text](images/image.png)

```
Comando: npm --version
```
![alt text](images/2.png)

### pnpm
```
Comando: pnpm --version
```
![alt text](images/3.png)

### Angular CLI
```
Comando: ng version
```
![alt text](images/4.png)
### .NET SDK
```
Comando: dotnet --version
```
![alt text](images/5.png)
### Docker
```
Comando: docker --version
```
![alt text](images/6.png)

```
Comando: docker compose version
```
![alt text](images/7.png)

### Git
```
Comando: git --version
```
![alt text](images/8.png)


## 2. Creación del proyecto Angular

### Comando ejecutado
```bash
ng new BattleTanks-Frontend --routing --style=scss --package-manager=pnpm
```

### Opciones seleccionadas
| Opción | Valor |
|---|---|
| Lenguaje | TypeScript |
| Routing | Sí |
| Estilos | SCSS |
| Package Manager | pnpm |

### Salida del comando
![alt text](images/9.png)

### Verificación
```bash
cd BattleTanks-Frontend
ng serve
```
![alt text](images/10.png)

## 3. Creación del proyecto .NET

### Comando ejecutado
```bash
dotnet new webapi -n BattleTanks-Backend
```

### Salida del comando

![alt text](images/11.png)

### Verificación
```bash
cd BattleTanks-Backend
dotnet run
```

![alt text](images/12.png)

## 4. Configuración de Docker (PostgreSQL + Redis)

### Archivo docker-compose.yml
```yaml
services:
  postgres:
    image: postgres:17
    container_name: capstone-tanks-db
    environment:
      POSTGRES_DB: battle_tanks
      POSTGRES_USER: battletanks
      POSTGRES_PASSWORD: Tanks123!
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    networks:
      - battle_net

  redis:
    image: redis:7
    container_name: capstone-tanks-cache
    ports:
      - "6379:6379"
    volumes:
      - redisdata:/data
    networks:
      - battle_net

volumes:
  pgdata:
  redisdata:

networks:
  battle_net:
    driver: bridge

```

### Comando para levantar servicios
```bash
docker compose up -d
```

### Salida del comando

![alt text](images/13.png)

### Verificación de contenedores
```bash
docker compose ps
```
![alt text](images/14.png)

## 5. Estructura final del proyecto

![alt text](images/15.png)

## 6. Extensiones de VSCode instaladas

| Extensión | Propósito |
|---|---|
| ESLint | Análisis de código estático en JavaScript/TypeScript |
| Prettier | Formateador de código |
| C# for Visual Studio Code | Soporte para C# |
| Angular Language Service | Autocompletado y verificación de errores en Angular |
| PostgreSQL Syntax | Resaltado de sintaxis para PostgreSQL |


## 7. Comandos ejecutados (resumen)

```bash
# Rama
git checkout -b LB-1/Initial-Configuration-and-investigation

# Angular
ng new BattleTanks-Frontend --routing --style=scss --package-manager=pnpm

# .NET
dotnet new webapi -n BattleTanks-Backend

# Docker
docker compose up -d
```

## 8. Referencias

- Documentación oficial de Angular: https://angular.dev
- Documentación oficial de .NET: https://learn.microsoft.com/dotnet
- Documentación oficial de Docker Compose: https://docs.docker.com/compose
- Documentación de PostgreSQL: https://www.postgresql.org/docs
- Documentación de Redis: https://redis.io/docs
