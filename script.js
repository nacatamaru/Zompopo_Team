// =================================================================
// A P P   S T A T E
// =================================================================
const appState = {
    currentModality: '',
    currentActivity: '',
    draw: {
        color: '#363231',
        isDrawing: false,
    },
    levels: {
        1: { type: 'draw', screen: 'screen-draw' },
        2: { type: 'trivia', screen: 'screen-trivia' },
        3: { type: 'draw', screen: 'screen-draw' },
    },
    // Añadido: Configuración del jugador
    player: {
        x: 100, 
        y: 250, 
        speed: 4,
        keys: {},
        direction: 'right',
        isMoving: false,
        element: null,
        spriteElement: null,
        animationTimer: 0,
        frameX: 0
    },
    collidedLevelNode: null,
    mapInitialized: false,
    gameLoopId: null
};

// =================================================================
// S C R E E N   N A V I G A T I O N
// =================================================================
function goToScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const screen = document.getElementById(screenId);
    if (screen) {
        screen.classList.add('active');
    }

    // Si entramos al mapa y no se ha inicializado, lo arrancamos
    if (screenId === 'screen-map' && !appState.mapInitialized) {
        initMapScreen();
        appState.mapInitialized = true;
    }
}

// =================================================================
// G A M E   L O G I C
// =================================================================
function selectModality(modality) {
    appState.currentModality = modality;
    goToScreen('screen-activity');
}

function selectActivity(activity) {
    appState.currentActivity = activity;
    goToScreen('screen-map');
}

function loadLevel(levelNum) {
    const level = appState.levels[levelNum];
    if (!level) return;

    goToScreen(level.screen);

    if (level.type === 'draw') {
        initCanvas();
    }
    
    // Detenemos el movimiento al entrar a un nivel
    appState.player.keys = {};
}

function checkAnswer(isCorrect) {
    if (isCorrect) {
        alert("¡Correcto! Has avanzado al siguiente nivel.");
        goToScreen('screen-map');
    } else {
        alert("Respuesta incorrecta. ¡Inténtalo de nuevo!");
    }
}

// =================================================================
// C A N V A S   L O G I C   Y   P A L E T A
// =================================================================
function generatePalette() {
    const container = document.querySelector('.palette-container');
    if (!container) return;
    
    // Paleta de 32 colores estilo Pixel Art
    const colors = [
        '#000000', '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764',
        '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86',
        '#333c57', '#ffffff', '#e4c49f', '#c9a173', '#8b6946', '#59463b', '#df7126', '#d9a066',
        '#eec39a', '#fbf236', '#99e550', '#6abe30', '#37946e', '#4b692f', '#524b24', '#323c39'
    ];

    container.innerHTML = '';
    colors.forEach((color, index) => {
        const btn = document.createElement('button');
        btn.className = 'palette-btn';
        btn.style.backgroundColor = color;
        if (index === 0) btn.classList.add('active'); // Selecciona el primero por defecto
        
        btn.addEventListener('click', () => {
            appState.draw.color = color;
            document.querySelectorAll('.palette-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
        container.appendChild(btn);
    });
    appState.draw.color = colors[0];
}

function initCanvas() {
    const canvas = document.getElementById('pixel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Resize canvas to match its displayed size
    const card = canvas.parentElement;
    canvas.width = card.clientWidth;
    canvas.height = card.clientHeight;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    function drawPixel(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        const pixelSize = 10;

        ctx.fillStyle = appState.draw.color;
        ctx.fillRect(
            Math.floor(x / pixelSize) * pixelSize,
            Math.floor(y / pixelSize) * pixelSize,
            pixelSize,
            pixelSize
        );
    }

    canvas.onmousedown = (e) => { appState.draw.isDrawing = true; drawPixel(e); };
    canvas.onmousemove = (e) => { if (appState.draw.isDrawing) drawPixel(e); };
    canvas.onmouseup = () => appState.draw.isDrawing = false;
    canvas.onmouseleave = () => appState.draw.isDrawing = false;
}

// =================================================================
// P L A Y E R   M O V E M E N T   &   M A P   L O G I C
// =================================================================
function handlePlayerKeys(e) {
    const key = e.key.toLowerCase();
    
    // Mapeo de teclas WASD y Flechas
    if (['w', 'arrowup'].includes(key)) appState.player.keys['up'] = (e.type === 'keydown');
    if (['s', 'arrowdown'].includes(key)) appState.player.keys['down'] = (e.type === 'keydown');
    if (['a', 'arrowleft'].includes(key)) appState.player.keys['left'] = (e.type === 'keydown');
    if (['d', 'arrowright'].includes(key)) appState.player.keys['right'] = (e.type === 'keydown');

    // Interacción con niveles (Presionar Enter)
    if (e.type === 'keydown' && key === 'enter' && appState.collidedLevelNode) {
        const level = appState.collidedLevelNode.dataset.level;
        loadLevel(parseInt(level, 10));
    }
}

function animatePlayer() {
    const player = appState.player;
    
    if (!player.isMoving) {
        player.frameX = 0; // Frame de pie (idle)
    } else {
        player.animationTimer++;
        // Cambia de cuadro cada 5 ciclos para controlar la velocidad de animación
        if (player.animationTimer > 5) { 
            player.animationTimer = 0;
            player.frameX = (player.frameX + 1) % 8; // Tu spritesheet tiene 8 columnas
        }
    }

    // Voltea el sprite si camina hacia la izquierda
    if (player.direction === 'left') {
        player.spriteElement.style.transform = 'scaleX(-1)';
    } else if (player.direction === 'right') {
        player.spriteElement.style.transform = 'scaleX(1)';
    }

    // Desplaza la imagen de fondo para crear la animación
    const frameWidth = 48; // Tamaño de cada frame según tu CSS
    player.spriteElement.style.backgroundPosition = `-${player.frameX * frameWidth}px 0px`;
}

function checkNodeCollision() {
    const playerRect = appState.player.element.getBoundingClientRect();
    let didCollide = false;

    document.querySelectorAll('#screen-map .node-box, #screen-map .node-badge').forEach(node => {
        const nodeRect = node.getBoundingClientRect();
        
        // Ajustamos la hitbox para que sea un poco más permisiva
        if (playerRect.left < nodeRect.right - 10 && 
            playerRect.right > nodeRect.left + 10 &&
            playerRect.top < nodeRect.bottom - 10 && 
            playerRect.bottom > nodeRect.top + 10) {
            
            node.classList.add('highlight');
            appState.collidedLevelNode = node;
            didCollide = true;
        } else {
            node.classList.remove('highlight');
        }
    });

    if (!didCollide) {
        appState.collidedLevelNode = null;
    }
}

function gameLoop() {
    // Solo procesar físicas si estamos en la pantalla del mapa
    if (document.getElementById('screen-map').classList.contains('active')) {
        const player = appState.player;
        let isMoving = false;

        // Movimiento con límites de pantalla (dinámicos)
        const container = document.getElementById('game-container');
        const maxW = container.clientWidth;
        const maxH = container.clientHeight;
        if (player.keys['up'] && player.y > 0) { player.y -= player.speed; isMoving = true; }
        if (player.keys['down'] && player.y < maxH - 48) { player.y += player.speed; isMoving = true; }
        if (player.keys['left'] && player.x > 0) { player.x -= player.speed; player.direction = 'left'; isMoving = true; }
        if (player.keys['right'] && player.x < maxW - 48) { player.x += player.speed; player.direction = 'right'; isMoving = true; }

        player.isMoving = isMoving;

        // Actualizar posición en pantalla
        player.element.style.left = player.x + 'px';
        player.element.style.top = player.y + 'px';

        animatePlayer();
        checkNodeCollision();
    }

    appState.gameLoopId = requestAnimationFrame(gameLoop);
}

function initMapScreen() {
    appState.player.element = document.getElementById('player-sprite');
    
    // Convertimos el img en un div con la clase del spritesheet de tu CSS
    appState.player.element.innerHTML = '<div class="player-sprite-img" style="width: 100%; height: 100%;"></div>';
    appState.player.spriteElement = appState.player.element.querySelector('.player-sprite-img');

    // Posicionar al jugador
    appState.player.element.style.left = appState.player.x + 'px';
    appState.player.element.style.top = appState.player.y + 'px';

    // Iniciar bucle de juego si no está corriendo
    if (!appState.gameLoopId) {
        appState.gameLoopId = requestAnimationFrame(gameLoop);
    }
}

// =================================================================
// E V E N T   L I S T E N E R S
// =================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Generar la paleta de colores primero
    generatePalette();

    // Iniciar la primera pantalla
    goToScreen('screen-modality');

    // Escuchar teclado globalmente para el movimiento
    window.addEventListener('keydown', handlePlayerKeys);
    window.addEventListener('keyup', handlePlayerKeys);

    // Selección de Modalidad
    document.querySelectorAll('#screen-modality .btn-pixel-pill').forEach(button => {
        button.addEventListener('click', () => selectModality(button.dataset.modality));
    });

    // Selección de Actividad
    document.querySelectorAll('#screen-activity .btn-pixel-pill').forEach(button => {
        button.addEventListener('click', () => selectActivity(button.dataset.activity));
    });

    // Respuestas de Trivia
    document.querySelectorAll('#screen-trivia .btn-option').forEach(button => {
        button.addEventListener('click', () => checkAnswer(button.dataset.correct === 'true'));
    });

    // Botones de Inicio/Volver
    document.querySelectorAll('.btn-home-top, .btn-home-icon').forEach(button => {
        button.addEventListener('click', () => goToScreen(button.dataset.targetScreen));
    });
});