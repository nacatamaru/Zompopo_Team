-- ============================================================
-- SCRIPT DE BASE DE DATOS: JUDDENITO GAME (2FN / 3FN)
-- Arquitectura de Datos para Plataforma Educativa Gamificada
-- ============================================================

DROP DATABASE IF EXISTS juddenito_db;
CREATE DATABASE juddenito_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE juddenito_db;


CREATE TABLE Roles (
    id_rol INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(30) NOT NULL UNIQUE,
    descripcion VARCHAR(150) NOT NULL,
    nivel_acceso INT NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(120) NOT NULL,
    correo VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INT NOT NULL DEFAULT 2,
    estado ENUM('activo', 'inactivo', 'suspendido') DEFAULT 'activo',
    ultimo_acceso DATETIME NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_rol) REFERENCES Roles(id_rol) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE Bitacora_Acceso (
    id_log INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    ip_origen VARCHAR(45) NULL,
    accion ENUM('login', 'logout', 'intento_fallido') NOT NULL,
    fecha_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario) ON DELETE CASCADE
);


CREATE TABLE Categorias_Derechos (
    id_categoria INT AUTO_INCREMENT PRIMARY KEY,
    nombre_categoria VARCHAR(80) NOT NULL,
    descripcion TEXT NOT NULL,
    nivel_educativo ENUM('Primaria', 'Secundaria', 'General') NOT NULL
);

CREATE TABLE Plantillas_PixelArt (
    id_plantilla INT AUTO_INCREMENT PRIMARY KEY,
    titulo_obra VARCHAR(100) NOT NULL,
    personaje_historico VARCHAR(100) NOT NULL,
    dimensiones VARCHAR(20) DEFAULT '32x32',
    matriz_colores JSON NOT NULL, -- Datos de píxeles y paleta de color
    dificultad ENUM('Facil', 'Intermedio', 'Avanzado') DEFAULT 'Facil',
    id_categoria INT NOT NULL,
    FOREIGN KEY (id_categoria) REFERENCES Categorias_Derechos(id_categoria) ON DELETE RESTRICT
);

CREATE TABLE Preguntas_Trivia (
    id_pregunta INT AUTO_INCREMENT PRIMARY KEY,
    id_plantilla INT NOT NULL,
    enunciado TEXT NOT NULL,
    explicacion_didactica TEXT NOT NULL,
    puntos_recompensa INT DEFAULT 100,
    FOREIGN KEY (id_plantilla) REFERENCES Plantillas_PixelArt(id_plantilla) ON DELETE CASCADE
);

CREATE TABLE Opciones_Respuesta (
    id_opcion INT AUTO_INCREMENT PRIMARY KEY,
    id_pregunta INT NOT NULL,
    texto_opcion VARCHAR(255) NOT NULL,
    es_correcta BOOLEAN NOT NULL DEFAULT FALSE,
    FOREIGN KEY (id_pregunta) REFERENCES Preguntas_Trivia(id_pregunta) ON DELETE CASCADE
);


CREATE TABLE Partidas_Progreso (
    id_progreso INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_plantilla INT NOT NULL,
    porcentaje_dibujo DECIMAL(5,2) DEFAULT 0.00,
    puntaje_obtenido INT DEFAULT 0,
    estado_partida ENUM('en_progreso', 'completado', 'abandonado') DEFAULT 'en_progreso',
    tiempo_jugado_segundos INT DEFAULT 0,
    fecha_completado DATETIME NULL,
    FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_plantilla) REFERENCES Plantillas_PixelArt(id_plantilla) ON DELETE RESTRICT
);


CREATE INDEX idx_usuarios_correo ON Usuarios(correo);
CREATE INDEX idx_partidas_usuario ON Partidas_Progreso(id_usuario);
CREATE INDEX idx_preguntas_plantilla ON Preguntas_Trivia(id_plantilla);



CREATE VIEW v_ranking_estudiantes AS
SELECT 
    u.id_usuario,
    u.nombre_completo,
    SUM(p.puntaje_obtenido) AS puntaje_total,
    COUNT(CASE WHEN p.estado_partida = 'completado' THEN 1 END) AS obras_terminadas
FROM Usuarios u
JOIN Partidas_Progreso p ON u.id_usuario = p.id_usuario
GROUP BY u.id_usuario, u.nombre_completo
ORDER BY puntaje_total DESC;



INSERT INTO Roles (nombre_rol, descripcion, nivel_acceso) VALUES
('Admin', 'Administrador global del sistema con permisos CRUD', 99),
('Usuario', 'Estudiante/Jugador con acceso al mapa y lienzo', 1),
('Auditor', 'Perfil de solo lectura para evaluadores y jurado', 10);

INSERT INTO Categorias_Derechos (nombre_categoria, descripcion, nivel_educativo) VALUES
('Derecho a la Educación', 'Luchas y logros por el acceso a la educación femenina.', 'Primaria'),
('Derechos Políticos y Voto', 'Historia del sufragio e igualdad de participación.', 'Secundaria');

INSERT INTO Usuarios (nombre_completo, correo, password_hash, id_rol) VALUES
('Coordinador General', 'admin@juddenito.edu', '$2a$12$eImiTXuWVxfM37uY4JANjO', 1),
('Estudiante Demo', 'alumno@juddenito.edu', '$2a$12$eImiTXuWVxfM37uY4JANjO', 2),
('Evaluador Hackathon', 'auditor@hackathon.org', '$2a$12$eImiTXuWVxfM37uY4JANjO', 3);