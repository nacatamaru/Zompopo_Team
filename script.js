// =================================================================
// A P P   S T A T E
// Un solo estado compartido evita sprites y bucles duplicados.
// =================================================================
const appState = {
    currentModality: '',
    currentActivity: '',
    activeScreen: null,
    activeMap: null,
    gameLoopId: null,
    collidedLevelNode: null,
    draw: {
        color: null,
        isDrawing: false,
        brushSize: 1,
        lastPoint: null,
        context: null,
        target: null
    },
    levels: {
        1: { screen: 'screen-draw' },
        2: { screen: 'screen-trivia' },
        3: { url: 'Prueba.html' }
    },
    player: {
        x: 0, y: 0, speed: 220, keys: {}, direction: 'right',
        isMoving: false, element: null, spriteElement: null,
        frameX: 0, animationTimer: 0, lastTime: 0
    }
};

// =================================================================
// A U D I O
// No se reproduce nada hasta que la persona interactúe por primera vez.
// =================================================================
class AudioManager {
    constructor() {
        this.unlocked = false;
        this.muted = true;
        this.currentName = null;
        this.desiredName = null;
        this.resumeAfterSuccess = null;
        this.transitionId = 0;
        this.fadeTimer = null;
        this.maxVolume = 0.35;
        this.sources = {
            menu: 'Assets/bgm-menu.mp3',
            map: 'Assets/bgm-map.mp3',
            level: 'Assets/bgm-level.mp3',
            success: 'Assets/sfx-success.mp3'
        };
        // Un único reproductor es la garantía física de que no habrá dos pistas a la vez.
        this.player = new Audio();
        this.player.preload = 'auto';
        this.player.volume = 0;
        this.player.addEventListener('ended', () => {
            if (this.currentName !== 'success' || this.muted || !this.resumeAfterSuccess) return;
            const next = this.resumeAfterSuccess;
            this.resumeAfterSuccess = null;
            this.currentName = null;
            this.play(next);
        });
    }

    unlock() {
        this.unlocked = true;
        this.muted = false;
        this.updateButton();
    }

    fadeTo(targetVolume, transitionId, onComplete) {
        clearInterval(this.fadeTimer);
        const direction = targetVolume > this.player.volume ? 0.04 : -0.04;
        const ceiling = Math.max(this.maxVolume, targetVolume);
        this.fadeTimer = setInterval(() => {
            this.player.volume = Math.max(0, Math.min(ceiling, this.player.volume + direction));
            if (this.player.volume === targetVolume) {
                clearInterval(this.fadeTimer);
                this.fadeTimer = null;
                if (transitionId === this.transitionId) onComplete?.();
            }
        }, 35);
    }

    async startTrack(trackName, transitionId) {
        if (transitionId !== this.transitionId || this.muted) return;
        this.player.pause();
        this.player.currentTime = 0;
        this.player.src = this.sources[trackName];
        this.player.loop = trackName !== 'success';
        this.player.volume = 0;
        this.currentName = trackName;

        try {
            await this.player.play();
            if (transitionId !== this.transitionId || this.muted) return;
            this.fadeTo(trackName === 'success' ? 0.45 : this.maxVolume, transitionId);
        } catch (_) {
            if (transitionId === this.transitionId) this.currentName = null;
        }
    }

    async play(trackName) {
        if (!this.unlocked || this.muted || !this.sources[trackName]) return;
        if (this.currentName === trackName && !this.player.paused) return;
        const transitionId = ++this.transitionId;
        this.desiredName = trackName;
        if (trackName !== 'success') this.resumeAfterSuccess = null;
        this.fadeTo(0, transitionId, () => this.startTrack(trackName, transitionId));
    }

    stop() {
        ++this.transitionId;
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        this.player.pause();
        this.player.currentTime = 0;
        this.player.volume = 0;
        this.currentName = null;
        this.desiredName = null;
        this.resumeAfterSuccess = null;
    }

    async toggle() {
        if (this.muted) this.unlock();
        else {
            this.muted = true;
            this.stop();
            this.updateButton();
        }
        if (!this.muted) await this.play(trackForScreen(appState.activeScreen?.id));
    }

    success() {
        if (!this.unlocked || this.muted) return;
        this.resumeAfterSuccess = trackForScreen(appState.activeScreen?.id);
        this.play('success');
    }

    updateButton() {
        const button = document.getElementById('audio-toggle');
        if (!button) return;
        button.textContent = this.muted ? '🔇' : '🔊';
        button.setAttribute('aria-pressed', String(!this.muted));
        button.setAttribute('aria-label', this.muted ? 'Activar música' : 'Silenciar música');
    }
}

const audioManager = new AudioManager();

function trackForScreen(screenId) {
    if (['screen-trivia', 'screen-draw'].includes(screenId)) return 'level';
    if (['screen-modality', 'screen-activity'].includes(screenId)) return 'menu';
    if (['screen-videos', 'screen-manualidades'].includes(screenId)) return null;
    return 'map';
}

// =================================================================
// S C R E E N   N A V I G A T I O N
// =================================================================
function unmountMap() {
    cancelAnimationFrame(appState.gameLoopId);
    appState.gameLoopId = null;
    appState.player.keys = {};
    appState.collidedLevelNode = null;

    if (appState.activeMap) {
        appState.activeMap.querySelectorAll('.highlight').forEach(node => node.classList.remove('highlight'));
    }
    appState.activeMap = null;
    appState.player.element = null;
    appState.player.spriteElement = null;
}

function goToScreen(screenId) {
    unmountMap();
    document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));

    const screen = document.getElementById(screenId);
    if (!screen) return;

    screen.classList.add('active');
    appState.activeScreen = screen;
    if (screenId === 'screen-map') mountMap(screen);
    const musicTrack = trackForScreen(screenId);
    if (musicTrack) audioManager.play(musicTrack);
    else audioManager.stop();
}

function selectModality(modality) {
    appState.currentModality = modality;
    goToScreen('screen-activity');
}

function selectActivity(activity) {
    const destinations = {
        colorear: 'screen-map',
        videos: 'screen-videos',
        manualidades: 'screen-manualidades'
    };
    const destination = destinations[activity];
    if (!destination) return;
    appState.currentActivity = activity;
    goToScreen(destination);
}

function openIntroduction() {
    if (!appState.activeMap) return;
    document.getElementById('intro-back').dataset.targetScreen = 'screen-map';
    goToScreen('screen-intro');
}

function loadLevel(levelNumber) {
    if (!appState.activeMap) return;
    const level = appState.levels[levelNumber];
    if (!level) return;

    if (level.url) {
        const destination = new URL(level.url, window.location.href);
        destination.searchParams.set('modality', appState.currentModality);
        window.location.href = destination.href;
        return;
    }

    goToScreen(level.screen);
    if (level.screen === 'screen-draw') initCanvas();
}

// =================================================================
// P I Z A R R A   L I B R E   &   E V A L U A C I Ó N   V I S U A L
// El lienzo está vacío: la matriz sólo se usa internamente como guía
// para medir parecido, nunca se muestra como dibujo por números.
// =================================================================
function hexToRgb(hex) {
    const normalized = hex.replace('#', '');
    return [
        Number.parseInt(normalized.slice(0, 2), 16),
        Number.parseInt(normalized.slice(2, 4), 16),
        Number.parseInt(normalized.slice(4, 6), 16)
    ];
}

function colorDistance(first, second) {
    return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

async function loadJosefaTarget() {
    if (appState.draw.target) return appState.draw.target;

    const response = await fetch('Assets/imagen.json');
    if (!response.ok) throw new Error('No se pudo cargar la referencia de Josefa.');
    const data = await response.json();
    const matrix = Array.from({ length: data.height }, () => Array(data.width).fill(0));
    data.pixels.forEach(({ color, x, y }) => { matrix[y][x] = Number(color); });

    const backgroundId = matrix[0][0];
    const target = {
        width: data.width,
        height: data.height,
        matrix,
        palette: data.palette,
        backgroundId,
        backgroundRgb: hexToRgb(data.palette[backgroundId])
    };
    target.normalized = normalizeRaster({
        width: target.width,
        height: target.height,
        getPixel: (x, y) => {
            const colorId = target.matrix[y][x];
            return {
                foreground: colorId !== target.backgroundId,
                rgb: hexToRgb(target.palette[colorId])
            };
        }
    });
    appState.draw.target = target;
    return target;
}

function generatePalette(colors) {
    const container = document.querySelector('#screen-draw .palette-container');
    if (!container || !colors) return;
    container.replaceChildren();

    Object.entries(colors).forEach(([colorId, color], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'palette-btn';
        button.style.backgroundColor = color;
        button.setAttribute('aria-label', `Seleccionar color ${colorId}`);
        button.addEventListener('click', () => {
            appState.draw.color = color;
            container.querySelectorAll('.palette-btn').forEach(item => item.classList.remove('active'));
            button.classList.add('active');
        });
        if (index === 0) {
            appState.draw.color = color;
            button.classList.add('active');
        }
        container.append(button);
    });
}

function resetFreeCanvas() {
    const { context, target } = appState.draw;
    if (!context || !target) return;
    context.save();
    context.fillStyle = target.palette[target.backgroundId];
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    context.restore();
    appState.draw.lastPoint = null;
    appState.draw.isDrawing = false;
}

function canvasPoint(event, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: Math.max(0, Math.min(canvas.width - 1, Math.floor((event.clientX - rect.left) * canvas.width / rect.width))),
        y: Math.max(0, Math.min(canvas.height - 1, Math.floor((event.clientY - rect.top) * canvas.height / rect.height)))
    };
}

function paintFreeStroke(from, to) {
    const { context, color, brushSize } = appState.draw;
    if (!context || !color) return;
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
    const offset = Math.floor(brushSize / 2);
    context.fillStyle = color;
    for (let index = 0; index <= steps; index++) {
        const x = Math.round(from.x + (to.x - from.x) * index / steps);
        const y = Math.round(from.y + (to.y - from.y) * index / steps);
        context.fillRect(x - offset, y - offset, brushSize, brushSize);
    }
}

async function initCanvas() {
    const canvas = document.getElementById('pixel-canvas');
    if (!canvas) return;

    try {
        const target = await loadJosefaTarget();
        canvas.width = target.width;
        canvas.height = target.height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.imageSmoothingEnabled = false;
        appState.draw.context = context;
        generatePalette(target.palette);
        resetFreeCanvas();
    } catch (error) {
        console.error(error);
        showDrawFeedback('No se pudo cargar la referencia. Abre el proyecto con Live Server.', false);
        return;
    }

    canvas.onpointerdown = event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        appState.draw.isDrawing = true;
        appState.draw.lastPoint = canvasPoint(event, canvas);
        canvas.setPointerCapture(event.pointerId);
        paintFreeStroke(appState.draw.lastPoint, appState.draw.lastPoint);
    };
    canvas.onpointermove = event => {
        if (!appState.draw.isDrawing || !appState.draw.lastPoint) return;
        const point = canvasPoint(event, canvas);
        paintFreeStroke(appState.draw.lastPoint, point);
        appState.draw.lastPoint = point;
    };
    canvas.onpointerup = canvas.onpointercancel = event => {
        appState.draw.isDrawing = false;
        appState.draw.lastPoint = null;
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
}

function findForegroundBounds(width, height, getPixel) {
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let count = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (!getPixel(x, y).foreground) continue;
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
            count++;
        }
    }
    return count ? { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1, count } : null;
}

function normalizeRaster({ width, height, getPixel, size = 32 }) {
    const bounds = findForegroundBounds(width, height, getPixel);
    if (!bounds) return null;
    const cells = Array.from({ length: size * size }, () => ({ foreground: false, rgb: null }));

    for (let gridY = 0; gridY < size; gridY++) {
        for (let gridX = 0; gridX < size; gridX++) {
            const fromX = Math.floor(bounds.minX + gridX * bounds.width / size);
            const toX = Math.min(bounds.maxX, Math.ceil(bounds.minX + (gridX + 1) * bounds.width / size) - 1);
            const fromY = Math.floor(bounds.minY + gridY * bounds.height / size);
            const toY = Math.min(bounds.maxY, Math.ceil(bounds.minY + (gridY + 1) * bounds.height / size) - 1);
            let red = 0;
            let green = 0;
            let blue = 0;
            let foregroundCount = 0;

            for (let y = fromY; y <= toY; y++) {
                for (let x = fromX; x <= toX; x++) {
                    const pixel = getPixel(x, y);
                    if (!pixel.foreground) continue;
                    foregroundCount++;
                    red += pixel.rgb[0];
                    green += pixel.rgb[1];
                    blue += pixel.rgb[2];
                }
            }

            if (foregroundCount) {
                cells[gridY * size + gridX] = {
                    foreground: true,
                    rgb: [red / foregroundCount, green / foregroundCount, blue / foregroundCount]
                };
            }
        }
    }
    return { size, cells, sourcePixels: bounds.count };
}

function dilateMask(cells, size) {
    const dilated = new Array(cells.length).fill(false);
    cells.forEach((cell, index) => {
        if (!cell.foreground) return;
        const x = index % size;
        const y = Math.floor(index / size);
        for (let offsetY = -1; offsetY <= 1; offsetY++) {
            for (let offsetX = -1; offsetX <= 1; offsetX++) {
                const neighborX = x + offsetX;
                const neighborY = y + offsetY;
                if (neighborX >= 0 && neighborX < size && neighborY >= 0 && neighborY < size) {
                    dilated[neighborY * size + neighborX] = true;
                }
            }
        }
    });
    return dilated;
}

function evaluateVisualSimilarity() {
    const { context, target } = appState.draw;
    if (!context || !target) return null;
    const imageData = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
    const user = normalizeRaster({
        width: imageData.width,
        height: imageData.height,
        getPixel: (x, y) => {
            const index = (y * imageData.width + x) * 4;
            const rgb = [imageData.data[index], imageData.data[index + 1], imageData.data[index + 2]];
            return { foreground: colorDistance(rgb, target.backgroundRgb) > 18, rgb };
        }
    });
    if (!user || user.sourcePixels < 20) return null;

    const targetCells = target.normalized.cells;
    const userCells = user.cells;
    const targetDilated = dilateMask(targetCells, target.normalized.size);
    const userDilated = dilateMask(userCells, user.size);
    let precisionHits = 0;
    let userPixels = 0;
    let recallHits = 0;
    let targetPixels = 0;
    let colorTotal = 0;
    let colorSamples = 0;

    userCells.forEach((cell, index) => {
        if (!cell.foreground) return;
        userPixels++;
        if (targetDilated[index]) precisionHits++;
    });
    targetCells.forEach((cell, index) => {
        if (!cell.foreground) return;
        targetPixels++;
        if (userDilated[index]) recallHits++;
        if (userCells[index].foreground) {
            colorTotal += 1 - Math.min(colorDistance(cell.rgb, userCells[index].rgb) / 180, 1);
            colorSamples++;
        }
    });

    const precision = precisionHits / Math.max(userPixels, 1);
    const recall = recallHits / Math.max(targetPixels, 1);
    const shapeScore = (2 * precision * recall) / Math.max(precision + recall, 0.0001);
    const colorScore = colorTotal / Math.max(colorSamples, 1);
    return { shapeScore, colorScore, score: shapeScore * 0.85 + colorScore * 0.15 };
}

function showDrawFeedback(message, success) {
    const modal = document.getElementById('draw-feedback');
    document.getElementById('draw-feedback-title').textContent = message;
    document.getElementById('draw-trophy').hidden = !success;
    modal.classList.toggle('is-correct', success);
    modal.classList.add('active');
    document.getElementById('draw-feedback-close').focus();
}

function evaluateJosefaDrawing() {
    const result = evaluateVisualSimilarity();
    if (!result) return;
    const score = Math.round(result.score * 100);
    const silhouette = Math.round(result.shapeScore * 100);
    const colors = Math.round(result.colorScore * 100);

    if (result.shapeScore >= 0.55) {
        audioManager.success();
        showDrawFeedback(`¡Sí se parece a Josefa! Similitud ${score}% · silueta ${silhouette}% · colores ${colors}%.`, true);
    } else if (result.shapeScore >= 0.35) {
        showDrawFeedback(`¡Va tomando forma! Similitud ${score}% · silueta ${silhouette}% · colores ${colors}%. Observa la forma del cabello, rostro y ropa.`, false);
    } else {
        showDrawFeedback(`Aún no se parece lo suficiente (${score}%). Usa la referencia y dibuja una silueta más completa de Josefa.`, false);
    }
}

// =================================================================
// P L A Y E R   &   M A P
// =================================================================
function mountMap(screen) {
    const player = appState.player;
    appState.activeMap = screen;
    player.element = screen.querySelector('#player-sprite');
    if (!player.element) return;

    player.spriteElement = player.element.querySelector('.player-sprite-img');
    if (!player.spriteElement) {
        player.element.innerHTML = '<div class="player-sprite-img" aria-hidden="true"></div>';
        player.spriteElement = player.element.firstElementChild;
    }

    const start = screen.querySelector('.node-inicio').getBoundingClientRect();
    const mapBounds = screen.getBoundingClientRect();
    player.x = start.right - mapBounds.left + 12;
    player.y = start.top - mapBounds.top + (start.height - player.element.offsetHeight) / 2;
    placePlayer();
    player.lastTime = performance.now();
    appState.gameLoopId = requestAnimationFrame(gameLoop);
}

function placePlayer() {
    const { player, activeMap } = appState;
    if (!activeMap || !player.element) return;
    player.x = Math.max(0, Math.min(player.x, activeMap.clientWidth - player.element.offsetWidth));
    player.y = Math.max(0, Math.min(player.y, activeMap.clientHeight - player.element.offsetHeight));
    player.element.style.left = `${player.x}px`;
    player.element.style.top = `${player.y}px`;
}

function animatePlayer(delta) {
    const player = appState.player;
    player.frameX = player.isMoving
        ? (player.animationTimer += delta, Math.floor(player.animationTimer / 100) % 8)
        : 0;
    player.spriteElement.style.transform = `scaleX(${player.direction === 'left' ? -1 : 1})`;
    player.spriteElement.style.backgroundPosition = `-${player.frameX * 64}px 0`;
}

function overlaps(first, second, inset = 8) {
    return first.left + inset < second.right - inset && first.right - inset > second.left + inset
        && first.top + inset < second.bottom - inset && first.bottom - inset > second.top + inset;
}

function checkNodeCollision() {
    const { activeMap, player } = appState;
    if (!activeMap || !player.element) return;
    const playerRect = player.element.getBoundingClientRect();
    let closestNode = null;
    let closestDistance = Infinity;

    activeMap.querySelectorAll('.node-box, .node-badge').forEach(node => {
        const nodeRect = node.getBoundingClientRect();
        const hit = overlaps(playerRect, nodeRect);
        node.classList.toggle('highlight', hit);
        if (hit) {
            const distance = Math.hypot(playerRect.left - nodeRect.left, playerRect.top - nodeRect.top);
            if (distance < closestDistance) {
                closestNode = node;
                closestDistance = distance;
            }
        }
    });
    appState.collidedLevelNode = closestNode;
}

function gameLoop(now) {
    if (!appState.activeMap || !appState.activeScreen?.classList.contains('active')) return;
    const player = appState.player;
    const delta = Math.min(now - player.lastTime, 32);
    const step = player.speed * delta / 1000;
    player.lastTime = now;

    let horizontal = (player.keys.right ? 1 : 0) - (player.keys.left ? 1 : 0);
    let vertical = (player.keys.down ? 1 : 0) - (player.keys.up ? 1 : 0);
    if (horizontal && vertical) { horizontal *= Math.SQRT1_2; vertical *= Math.SQRT1_2; }
    player.isMoving = Boolean(horizontal || vertical);
    if (horizontal) player.direction = horizontal < 0 ? 'left' : 'right';
    player.x += horizontal * step;
    player.y += vertical * step;
    placePlayer();
    animatePlayer(delta);
    checkNodeCollision();
    appState.gameLoopId = requestAnimationFrame(gameLoop);
}

function handlePlayerKeys(event) {
    if (!appState.activeMap || !appState.activeScreen?.classList.contains('active')) return;
    const key = event.key.toLowerCase();
    const directions = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
    if (directions[key]) {
        event.preventDefault();
        appState.player.keys[directions[key]] = event.type === 'keydown';
        return;
    }
    if (key === 'enter' && event.type === 'keydown' && !event.repeat && appState.collidedLevelNode) {
        event.preventDefault();
        appState.collidedLevelNode.classList.contains('node-inicio')
            ? openIntroduction()
            : loadLevel(Number(appState.collidedLevelNode.dataset.level));
    }
}

function checkAnswer(isCorrect) {
    if (!isCorrect) return alert('Respuesta incorrecta. ¡Inténtalo de nuevo!');
    audioManager.success();
    goToScreen('screen-map');
}

// =================================================================
// E V E N T   L I S T E N E R S
// =================================================================
document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('activity') === 'colorear') {
        appState.currentModality = params.get('modality') || '';
        selectActivity('colorear');
    } else goToScreen('screen-modality');

    window.addEventListener('keydown', handlePlayerKeys);
    window.addEventListener('keyup', handlePlayerKeys);
    window.addEventListener('blur', () => { appState.player.keys = {}; });
    document.querySelectorAll('[data-modality]').forEach(button => button.addEventListener('click', () => selectModality(button.dataset.modality)));
    document.querySelectorAll('[data-activity]').forEach(button => button.addEventListener('click', () => selectActivity(button.dataset.activity)));
    document.querySelector('.node-inicio')?.addEventListener('click', openIntroduction);
    document.querySelectorAll('.btn-option').forEach(button => button.addEventListener('click', () => checkAnswer(button.dataset.correct === 'true')));
    document.querySelectorAll('.btn-home-top, .btn-home-icon').forEach(button => button.addEventListener('click', () => { if (button.dataset.targetScreen) goToScreen(button.dataset.targetScreen); }));
    document.getElementById('draw-evaluate').addEventListener('click', evaluateJosefaDrawing);
    document.getElementById('draw-clear').addEventListener('click', resetFreeCanvas);
    document.getElementById('draw-brush-size').addEventListener('input', event => {
        appState.draw.brushSize = Number(event.target.value);
    });
    document.getElementById('draw-feedback-close').addEventListener('click', () => document.getElementById('draw-feedback').classList.remove('active'));
    document.getElementById('audio-toggle').addEventListener('click', () => audioManager.toggle());
    document.addEventListener('pointerdown', () => {
        if (!audioManager.unlocked) {
            audioManager.unlock();
            audioManager.play(trackForScreen(appState.activeScreen?.id));
        }
    }, { once: true });
});
