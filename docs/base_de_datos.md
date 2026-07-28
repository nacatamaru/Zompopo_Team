#  Arquitectura de Base de Datos - Juego Pixel Art por Números

Este documento define el diseño arquitectónico de la base de datos para el juego web interactivo de **Pixel Art (Coloreado por Números)**. La arquitectura está diseñada para gestionar eficientemente la definición de niveles, la plantilla de colores por píxel y el guardado persistente del progreso de los jugadores.

---

##  1. Diagrama Entidad-Relación (ERD en Mermaid)

El siguiente diagrama modela la estructura relacional entre las entidades principales del juego: **Niveles**, **Pixeles**, **Usuarios**, **Progreso_Niveles** y **Progreso_Pixeles**.

```mermaid
erDiagram
    NIVELES ||--|{ PIXELES : "1 nivel se compone de N píxeles"
    USUARIOS ||--o{ PROGRESO_NIVELES : "1 usuario registra N progresos"
    NIVELES ||--o{ PROGRESO_NIVELES : "1 nivel tiene N registros de progreso"
    PROGRESO_NIVELES ||--o{ PROGRESO_PIXELES : "1 progreso rastrea N píxeles pintados"

    NIVELES {
        int id_nivel PK
        string nombre
        string categoria
        int ancho
        int alto
        string dificultad
        string imagen_previa_url
        boolean desbloqueado_por_defecto
        json paleta_colores
        timestamp fecha_creacion
    }

    PIXELES {
        bigint id_pixel PK
        int id_nivel FK
        int posicion_x
        int posicion_y
        int numero_color
        string color_hex_objetivo
    }

    USUARIOS {
        int id_usuario PK
        string nombre_usuario
        string email
        timestamp fecha_registro
    }

    PROGRESO_NIVELES {
        bigint id_progreso PK
        int id_usuario FK
        int id_nivel FK
        boolean completado
        decimal porcentaje_avance
        json matriz_coloreada
        int tiempo_jugado_segundos
        timestamp fecha_ultimo_guardado
    }

    PROGRESO_PIXELES {
        bigint id_progreso_pixel PK
        bigint id_progreso FK
        int posicion_x
        int posicion_y
        int numero_color_aplicado
        boolean es_correcto
    }
```

---

## 2. Especificación Detallada de las Tablas

### 2.1. Tabla: `Niveles`
Almacena los metadatos globales del nivel o lienzo de dibujo (dimensiones, paleta de colores, estado inicial).

| Campo | Tipo de Dato | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_nivel` | `INT` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identificador único del nivel. |
| `nombre` | `VARCHAR(100)` | `NOT NULL` | Nombre descriptivo del nivel (ej: "Zompopo Retro"). |
| `categoria` | `VARCHAR(50)` | `NOT NULL`, `INDEX` | Categoría temática (ej: "Naturaleza", "Cultura"). |
| `ancho` | `INT` | `NOT NULL` | Número de columnas de la cuadrícula (ej: 16, 32, 64). |
| `alto` | `INT` | `NOT NULL` | Número de filas de la cuadrícula (ej: 16, 32, 64). |
| `dificultad` | `VARCHAR(20)` | `CHECK ('Fácil','Medio','Difícil')` | Clasificación de dificultad. |
| `imagen_previa_url` | `VARCHAR(255)` | `NULL` | Enlace a la miniatura en vista previa. |
| `desbloqueado_por_defecto` | `BOOLEAN` | `DEFAULT FALSE` | Indica si está disponible sin desbloqueo previo. |
| `paleta_colores` | `JSON` | `NOT NULL` | Mapeo de número a código HEX `{"1": "#FF0000", "2": "#00FF00"}`. |
| `fecha_creacion` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha de alta del nivel. |

---

### 2.2. Tabla: `Pixeles`
Define la plantilla solución de cada celda `(x, y)` dentro de la cuadrícula del nivel.

| Campo | Tipo de Dato | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_pixel` | `BIGINT` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identificador único del píxel plantilla. |
| `id_nivel` | `INT` | `FOREIGN KEY -> Niveles(id_nivel)` | Referencia al nivel al que pertenece. |
| `posicion_x` | `INT` | `NOT NULL` | Coordenada X (columna, empezando en 0). |
| `posicion_y` | `INT` | `NOT NULL` | Coordenada Y (fila, empezando en 0). |
| `numero_color` | `INT` | `NOT NULL` | Número asignado a la celda que el usuario debe pintar. |
| `color_hex_objetivo` | `VARCHAR(7)` | `NOT NULL` | Código hexadecimal del color esperado (ej: `#FF5733`). |

> **Nota de Restricción Única:** Se aplica un índice único compuesto `UNIQUE (id_nivel, posicion_x, posicion_y)` para asegurar que no existan píxeles duplicados en una misma coordenada de un nivel.

---

### 2.3. Tabla: `Usuarios`
Registra la información del jugador para asociar el progreso persistente.

| Campo | Tipo de Dato | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_usuario` | `INT` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identificador único del jugador. |
| `nombre_usuario` | `VARCHAR(50)` | `NOT NULL`, `UNIQUE` | Nickname o alias del usuario. |
| `email` | `VARCHAR(100)` | `NOT NULL`, `UNIQUE` | Correo electrónico de registro. |
| `fecha_registro` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha en que se creó la cuenta. |

---

### 2.4. Tabla: `Progreso_Niveles` (Estado General por Usuario y Nivel)
Guarda la sesión de juego del usuario sobre un nivel específico, optimizando la sincronización con el frontend.

| Campo | Tipo de Dato | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_progreso` | `BIGINT` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identificador de la sesión de progreso. |
| `id_usuario` | `INT` | `FOREIGN KEY -> Usuarios(id_usuario)` | Usuario que está jugando. |
| `id_nivel` | `INT` | `FOREIGN KEY -> Niveles(id_nivel)` | Nivel que está jugando. |
| `completado` | `BOOLEAN` | `DEFAULT FALSE` | `TRUE` si el nivel fue terminado al 100%. |
| `porcentaje_avance` | `DECIMAL(5,2)` | `DEFAULT 0.00` | Porcentaje completado (0.00% a 100.00%). |
| `matriz_coloreada` | `JSON` | `NULL` | Snapshot JSON de la cuadrícula pintada por el usuario. |
| `tiempo_jugado_segundos` | `INT` | `DEFAULT 0` | Tiempo total invertido en el nivel. |
| `fecha_ultimo_guardado` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Última actualización de guardado. |

---

### 2.5. Tabla: `Progreso_Pixeles` (Detalle Granular de Píxeles - Opcional para Historial)
Rastrea de forma granular el estado individual de cada celda pintada por el jugador si se requiere auditoría paso a paso o undo/redo remoto.

| Campo | Tipo de Dato | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_progreso_pixel` | `BIGINT` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identificador único de acción en píxel. |
| `id_progreso` | `BIGINT` | `FOREIGN KEY -> Progreso_Niveles(id_progreso)` | Enlace a la sesión de progreso. |
| `posicion_x` | `INT` | `NOT NULL` | Coordenada X del celda pintada. |
| `posicion_y` | `INT` | `NOT NULL` | Coordenada Y del celda pintada. |
| `numero_color_aplicado` | `INT` | `NOT NULL` | Número de color que aplicó el usuario. |
| `es_correcto` | `BOOLEAN` | `NOT NULL` | Evaluado automáticamente en backend/frontend. |

---

##  3. Diagrama de Flujo de Datos (Frontend HTML/JS ↔ Base de Datos)

```mermaid
sequenceDiagram
    autonumber
    participant Client as Frontend (HTML/CSS/JS)
    participant API as API Server (Node/Python/PHP)
    participant DB as Base de Datos (SQL)

    Note over Client, DB: Carga de Nivel y Plantilla
    Client->>API: GET /api/niveles/:id
    API->>DB: SELECT * FROM Niveles WHERE id_nivel = :id
    DB-->>API: Datos del Nivel (Dimensiones, Paleta)
    API->>DB: SELECT posicion_x, posicion_y, numero_color FROM Pixeles WHERE id_nivel = :id
    DB-->>API: Colección de Píxeles (Plantilla)
    API-->>Client: JSON { nivel, paleta, pixeles }
    Client->>Client: Renderiza Cuadrícula y Colores por Número

    Note over Client, DB: Guardado de Progreso del Juego
    Client->>Client: El usuario pinta celdas en el Canvas/Grid
    Client->>API: POST /api/progreso/guardar { id_usuario, id_nivel, matriz_coloreada, tiempo }
    API->>DB: INSERT / UPDATE Progreso_Niveles SET matriz_coloreada = :matriz, porcentaje_avance = :porcentaje
    DB-->>API: OK (Progreso Guardado)
    API-->>Client: 200 OK { mensaje: "Progreso guardado correctamente" }
```

---

##  4. Estrategia de Optimización y Rendimiento

1. **Enfoque Híbrido (Relacional + JSON):**
   - Para un lienzo de `64x64` píxeles existen **4,096 celdas**. Si 1,000 usuarios juegan 10 niveles, almacenar cada celda como una fila individual en la tabla de progreso generaría **> 40,000,000 de registros**.
   - **Solución Recomendada:** Usar la tabla `Pixeles` de forma relacional para la plantilla original del nivel, y guardar el progreso activo del usuario como un objeto **JSON comprimido** (`matriz_coloreada`) en `Progreso_Niveles`. La tabla `Progreso_Pixeles` se mantiene opcional para analítica o historial de trazos.

2. **Índices Críticos para Consultas Rápidas:**
   ```sql
   -- Búsqueda de plantilla de píxeles de un nivel
   CREATE INDEX idx_pixeles_nivel ON Pixeles(id_nivel);

   -- Búsqueda de progreso por usuario y nivel
   CREATE INDEX idx_progreso_usuario_nivel ON Progreso_Niveles(id_usuario, id_nivel);

   -- Filtrado de niveles por categoría y dificultad
   CREATE INDEX idx_niveles_cat_dif ON Niveles(categoria, dificultad);
   ```

---

##  5. Script SQL DDL (PostgreSQL / MySQL)

```sql
-- 1. Tabla de Niveles
CREATE TABLE Niveles (
    id_nivel INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    categoria VARCHAR(50) NOT NULL,
    ancho INT NOT NULL,
    alto INT NOT NULL,
    dificultad VARCHAR(20) CHECK (dificultad IN ('Fácil', 'Medio', 'Difícil')),
    imagen_previa_url VARCHAR(255),
    desbloqueado_por_defecto BOOLEAN DEFAULT FALSE,
    paleta_colores JSON NOT NULL,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabla de Pixeles (Plantilla del Nivel)
CREATE TABLE Pixeles (
    id_pixel BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_nivel INT NOT NULL,
    posicion_x INT NOT NULL,
    posicion_y INT NOT NULL,
    numero_color INT NOT NULL,
    color_hex_objetivo VARCHAR(7) NOT NULL,
    FOREIGN KEY (id_nivel) REFERENCES Niveles(id_nivel) ON DELETE CASCADE,
    CONSTRAINT uk_pixel_posicion UNIQUE (id_nivel, posicion_x, posicion_y)
);

-- 3. Tabla de Usuarios
CREATE TABLE Usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre_usuario VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabla de Progreso de Niveles
CREATE TABLE Progreso_Niveles (
    id_progreso BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_nivel INT NOT NULL,
    completado BOOLEAN DEFAULT FALSE,
    porcentaje_avance DECIMAL(5,2) DEFAULT 0.00,
    matriz_coloreada JSON NULL,
    tiempo_jugado_segundos INT DEFAULT 0,
    fecha_ultimo_guardado TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_nivel) REFERENCES Niveles(id_nivel) ON DELETE CASCADE,
    CONSTRAINT uk_usuario_nivel UNIQUE (id_usuario, id_nivel)
);

-- 5. Tabla de Progreso Granular por Píxel (Opcional)
CREATE TABLE Progreso_Pixeles (
    id_progreso_pixel BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_progreso BIGINT NOT NULL,
    posicion_x INT NOT NULL,
    posicion_y INT NOT NULL,
    numero_color_aplicado INT NOT NULL,
    es_correcto BOOLEAN NOT NULL,
    FOREIGN KEY (id_progreso) REFERENCES Progreso_Niveles(id_progreso) ON DELETE CASCADE
);
```

---

##  6. Ejemplo de Integración en JSON (JavaScript Payload)

### Ejemplo de respuesta API para cargar un Nivel:
```json
{
  "id_nivel": 1,
  "nombre": "Zompopo Retro",
  "dimensiones": { "ancho": 4, "alto": 4 },
  "paleta_colores": {
    "1": "#8B4513",
    "2": "#00FF00",
    "3": "#000000"
  },
  "pixeles": [
    { "x": 0, "y": 0, "n": 1 },
    { "x": 1, "y": 0, "n": 1 },
    { "x": 2, "y": 0, "n": 2 },
    { "x": 3, "y": 0, "n": 2 },
    { "x": 0, "y": 1, "n": 1 },
    { "x": 1, "y": 1, "n": 3 },
    { "x": 2, "y": 1, "n": 3 },
    { "x": 3, "y": 1, "n": 2 }
  ]
}
```

---

##  Resumen y Conclusión

Este diseño cumple con:
- **Estructura relacional limpia** para definir los niveles y sus soluciones.
- **Rendimiento de alto nivel** preparado para cuadrículas de alta densidad mediante carga híbrida JSON/Relacional.
- **Formato Mermaid.js integrado** listo para visualizarse automáticamente al renderizar en GitHub.
