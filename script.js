// --- ELEMENTOS DOM ---
const imageUpload = document.getElementById('imageUpload');
const blendModeSelect = document.getElementById('blendMode');
const colorPicker = document.getElementById('colorPicker');
const colorText = document.getElementById('colorText');
const currentModeDisplay = document.getElementById('currentMode');
const canvasOriginal = document.getElementById('canvasOriginal');
const canvasBlended = document.getElementById('canvasBlended');
const originalPlaceholder = document.getElementById('originalPlaceholder');
const blendedPlaceholder = document.getElementById('blendedPlaceholder');
const exportBtn = document.getElementById('exportBtn');

// --- ESTADO ---
let originalImage = null;
let selectedFilter = 'fade';
let fullSizeCanvas = null;

// --- LABELS ---
const modeLabels = {
    fade: 'Fade',
    paris: 'Paris',
    simple: 'Simple',
    losAngeles: 'Los Angeles',
    midnight: 'Midnight',
    jakarta: 'Jakarta',
    grainy: 'Grainy',
    gritty: 'Gritty',
    graphite: 'Graphite',
    hyper: 'Hyper',
    zoomBlur: 'Zoom Blur',
    softLight: 'Soft Light',
    rioJaneiro: 'Rio de Janeiro',
    handheld: 'Handheld',
    loRes: 'Lo-Res'
};

// --- MAPA DE FILTROS CORRIGIDO ---
function getFilterParameters(filterName) {
    switch (filterName) {
        case 'fade':
            return { mode: 'softLight', color: '#E8E8E8', opacity: 0.5 };
        case 'paris':
            return { mode: 'overlay', color: '#4A5F7A', opacity: 0.4 };
        case 'simple':
            return { mode: 'multiply', color: '#333333', opacity: 0.3 };
        case 'losAngeles':
            return { mode: 'overlay', color: '#FF8C00', opacity: 0.4 };
        case 'midnight':
            return { mode: 'multiply', color: '#1E2A3A', opacity: 0.5 };
        case 'jakarta':
            return { mode: 'screen', color: '#678ca2ff' };
        case 'grainy':
            return { mode: 'normal', color: '#000000', opacity: 0, addGrain: true };
        case 'gritty':
            return { mode: 'luminosity', color: '#404040', opacity: 0.6, contrast: 60, desaturate: true };
        case 'graphite':
            return { mode: 'luminosity', color: '#404040', opacity: 0.6, desaturate: true };
        case 'hyper':
            return { mode: 'overlay', color: '#FF00FF', opacity: 0.1, contrast: 15 };
        case 'zoomBlur':
            return { mode: 'normal', color: '#000000', opacity: 0, zoomBlur: true };
        case 'softLight':
            return { mode: 'softLight', color: '#FFFFFF', opacity: 0.4 };
        case 'rioJaneiro':
            return { mode: 'overlay', color: '#FF5722', opacity: 0.5 };
        case 'handheld':
            return { mode: 'normal', color: '#000000', opacity: 0, motionBlur: true };
        case 'loRes':
            return { mode: 'normal', color: '#000000', opacity: 0, pixelate: true };
        default:
            return { mode: 'normal', color: '#000000', opacity: 0 };
    }
}

// --- CÁLCULO DE BLEND SIMPLIFICADO E CORRIGIDO ---
function applyBlendMode(mode, base, blend) {
    const a = base / 255;
    const b = blend / 255;
    let result = a;

    switch (mode) {
        case 'normal':
            result = b;
            break;
        case 'multiply':
            result = a * b;
            break;
        case 'screen':
            result = 1 - (1 - a) * (1 - b);
            break;
        case 'overlay':
            result = a < 0.5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b);
            break;
        case 'softLight':
            if (b < 0.5) {
                result = a - (1 - 2 * b) * a * (1 - a);
            } else {
                result = a + (2 * b - 1) * (Math.sqrt(a) - a);
            }
            break;
        case 'colorDodge':
            result = b === 1 ? 1 : Math.min(1, a / (1 - b));
            break;
        case 'colorBurn':
            result = b === 0 ? 0 : Math.max(0, 1 - (1 - a) / b);
            break;
        case 'linearDodge':
            result = Math.min(1, a + b);
            break;
        case 'linearBurn':
            result = Math.max(0, a + b - 1);
            break;
        case 'vividLight':
            if (b < 0.5) {
                result = b === 0 ? 0 : 1 - (1 - a) / (2 * b);
            } else {
                result = b === 1 ? 1 : a / (2 * (1 - b));
            }
            break;
        case 'linearLight':
            result = b < 0.5 ? 
                Math.max(0, a + 2 * b - 1) : 
                Math.min(1, a + 2 * (b - 0.5));
            break;
        case 'pinLight':
            result = b < 0.5 ? 
                Math.min(a, 2 * b) : 
                Math.max(a, 2 * (b - 0.5));
            break;
        case 'luminosity':
            // Modo luminosity simplificado
            const baseLum = 0.299 * a + 0.587 * a + 0.114 * a;
            const blendLum = 0.299 * b + 0.587 * b + 0.114 * b;
            const lumDiff = blendLum - baseLum;
            result = a + lumDiff * 0.5;
            break;
        default:
            result = a;
    }

    return Math.round(Math.max(0, Math.min(1, result)) * 255);
}

// --- FUNÇÃO DE DESSATURAÇÃO ---
function applyDesaturation(imageData) {
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        const luminance = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        data[i] = luminance;     // Red
        data[i + 1] = luminance; // Green  
        data[i + 2] = luminance; // Blue
    }
    return imageData;
}

// --- FUNÇÃO DE CONTRASTE CORRIGIDA ---
function adjustContrast(imageData, contrast) {
    const data = imageData.data;
    // Converte contraste de 0-100 para fator apropriado
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    
    // Garante que o fator seja válido
    if (!isFinite(factor) || factor < 0) {
        console.warn('Valor de contraste inválido:', contrast);
        return imageData;
    }
    
    for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.max(0, Math.min(255, factor * (data[i] - 128) + 128));
        data[i + 1] = Math.max(0, Math.min(255, factor * (data[i + 1] - 128) + 128));
        data[i + 2] = Math.max(0, Math.min(255, factor * (data[i + 2] - 128) + 128));
    }
    return imageData;
}

// --- EFEITOS GRANULADO ---
function addGrainEffect(imageData, intensity = 0.05) {
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        if (i % 4 === 3) continue; // Pula canal alpha
        
        const grain = (Math.random() - 0.5) * intensity * 255;
        data[i] = Math.max(0, Math.min(255, data[i] + grain));
        if (i + 1 < data.length) data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
        if (i + 2 < data.length) data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
    }
    return imageData;
}

function applyZoomBlur(ctx, width, height) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    tempCanvas.width = width;
    tempCanvas.height = height;
    
    // Camada original
    tempCtx.drawImage(ctx.canvas, 0, 0);
    
    // Aplica blur radial
    ctx.clearRect(0, 0, width, height);
    const layers = 2;
    
    for (let i = 0; i < layers; i++) {
        const scale = 1 + (i * 0.02);
        const offsetX = (width - width * scale) / 2;
        const offsetY = (height - height * scale) / 2;
        
        ctx.globalAlpha = 0.6 / layers;
        ctx.drawImage(tempCanvas, offsetX, offsetY, width * scale, height * scale);
    }
    
    ctx.globalAlpha = 1;
}

function applyMotionBlur(ctx, width, height) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    tempCanvas.width = width;
    tempCanvas.height = height;
    tempCtx.drawImage(ctx.canvas, 0, 0);

    ctx.clearRect(0, 0, width, height);
    const distance = 15;
    
    for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 0.2;
        ctx.drawImage(tempCanvas, i * 3, 0);
    }
    
    ctx.globalAlpha = 1;
}

// --- EFEITOS PIXEL ---
function applyPixelate(ctx, width, height) {
    const pixelSize = 3;
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    
    for (let y = 0; y < height; y += pixelSize) {
        for (let x = 0; x < width; x += pixelSize) {
            // Calcula cor média do bloco
            let r = 0, g = 0, b = 0, count = 0;
            
            for (let py = y; py < y + pixelSize && py < height; py++) {
                for (let px = x; px < x + pixelSize && px < width; px++) {
                    const idx = (py * width + px) * 4;
                    r += data[idx];
                    g += data[idx + 1];
                    b += data[idx + 2];
                    count++;
                }
            }
            
            if (count > 0) {
                r = Math.round(r / count);
                g = Math.round(g / count);
                b = Math.round(b / count);
                
                // Aplica cor média a todo o bloco
                for (let py = y; py < y + pixelSize && py < height; py++) {
                    for (let px = x; px < x + pixelSize && px < width; px++) {
                        const idx = (py * width + px) * 4;
                        data[idx] = r;
                        data[idx + 1] = g;
                        data[idx + 2] = b;
                    }
                }
            }
        }
    }
    
    ctx.putImageData(imageData, 0, 0);
}

// --- PROCESSAMENTO PRINCIPAL CORRIGIDO ---
function processImageAtSize(img, w, h, mode, color, opacity, effects = {}) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = w;
    canvas.height = h;
    
    // Desenha imagem original
    ctx.drawImage(img, 0, 0, w, h);
    
    // Aplica efeitos especiais (Zoom Blur, Motion Blur, Pixelate)
    if (effects.zoomBlur) {
        applyZoomBlur(ctx, w, h);
    }
    if (effects.motionBlur) {
        applyMotionBlur(ctx, w, h);
    }
    if (effects.pixelate) {
        applyPixelate(ctx, w, h);
    }
    
    // Obtém ImageData para processamento de pixels
    let imgData = ctx.getImageData(0, 0, w, h);
    
    // APLICA DESSATURAÇÃO PRIMEIRO (se necessário)
    if (effects.desaturate) {
        imgData = applyDesaturation(imgData);
        ctx.putImageData(imgData, 0, 0);
        // Recupera ImageData atualizada
        imgData = ctx.getImageData(0, 0, w, h);
    }
    
    // Aplica ajuste de contraste DEPOIS da dessaturação
    if (effects.contrast && effects.contrast !== 0) {
        imgData = adjustContrast(imgData, effects.contrast);
        ctx.putImageData(imgData, 0, 0);
        // Recupera ImageData atualizada
        imgData = ctx.getImageData(0, 0, w, h);
    }
    
    // Se há blend mode para aplicar
    if (mode !== 'normal' && opacity > 0) {
        const data = imgData.data;
        const rgb = {
            r: parseInt(color.slice(1, 3), 16),
            g: parseInt(color.slice(3, 5), 16),
            b: parseInt(color.slice(5, 7), 16)
        };
        
        for (let i = 0; i < data.length; i += 4) {
            const currentR = data[i];
            const currentG = data[i + 1];
            const currentB = data[i + 2];

            // Calcula os valores blendados
            const blendedR = applyBlendMode(mode, currentR, rgb.r);
            const blendedG = applyBlendMode(mode, currentG, rgb.g);
            const blendedB = applyBlendMode(mode, currentB, rgb.b);

            // Aplica a opacidade
            if (opacity < 1) {
                data[i] = Math.round(currentR * (1 - opacity) + blendedR * opacity);
                data[i + 1] = Math.round(currentG * (1 - opacity) + blendedG * opacity);
                data[i + 2] = Math.round(currentB * (1 - opacity) + blendedB * opacity);
            } else {
                data[i] = blendedR;
                data[i + 1] = blendedG;
                data[i + 2] = blendedB;
            }
        }
        
        ctx.putImageData(imgData, 0, 0);
    }
    
    // Aplica granulação por último
    if (effects.addGrain) {
        imgData = ctx.getImageData(0, 0, w, h);
        addGrainEffect(imgData);
        ctx.putImageData(imgData, 0, 0);
    }
    
    return canvas;
}

// --- ATUALIZAÇÃO DA INTERFACE ---
function processImage() {
    if (!originalImage) return;
    
    const filterParams = getFilterParameters(selectedFilter);
    console.log('Aplicando filtro:', selectedFilter, filterParams);
    
    const ctxO = canvasOriginal.getContext('2d');
    const ctxB = canvasBlended.getContext('2d');

    const maxSize = 400;
    let w = originalImage.width;
    let h = originalImage.height;

    if (w > maxSize || h > maxSize) {
        const ratio = Math.min(maxSize / w, maxSize / h);
        w = Math.floor(w * ratio);
        h = Math.floor(h * ratio);
    }

    canvasOriginal.width = w;
    canvasOriginal.height = h;
    canvasBlended.width = w;
    canvasBlended.height = h;

    // Imagem original
    ctxO.drawImage(originalImage, 0, 0, w, h);

    // Imagem com filtro
    const blended = processImageAtSize(
        originalImage, 
        w, 
        h, 
        filterParams.mode, 
        filterParams.color, 
        filterParams.opacity, 
        filterParams
    );
    ctxB.drawImage(blended, 0, 0);

    // Canvas em tamanho real para exportação
    fullSizeCanvas = processImageAtSize(
        originalImage,
        originalImage.width,
        originalImage.height,
        filterParams.mode,
        filterParams.color,
        filterParams.opacity,
        filterParams
    );

    // Atualiza UI
    canvasOriginal.classList.add('active');
    canvasBlended.classList.add('active');
    originalPlaceholder.classList.add('hidden');
    blendedPlaceholder.classList.add('hidden');
    exportBtn.classList.remove('hidden');
}

// --- EVENTOS ---
imageUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            originalImage = img;
            processImage();
        };
        img.onerror = () => {
            console.error('Erro ao carregar imagem');
            alert('Erro ao carregar a imagem. Tente novamente.');
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
});

blendModeSelect.addEventListener('change', (e) => {
    selectedFilter = e.target.value;
    currentModeDisplay.textContent = modeLabels[selectedFilter] || selectedFilter;
    if (originalImage) {
        processImage();
    }
});

exportBtn.addEventListener('click', () => {
    if (!fullSizeCanvas) {
        alert('Nenhuma imagem processada para exportar.');
        return;
    }
    const link = document.createElement('a');
    link.download = `filter-${selectedFilter}-${Date.now()}.png`;
    link.href = fullSizeCanvas.toDataURL('image/png');
    link.click();
});

// --- INICIALIZAÇÃO ---
currentModeDisplay.textContent = modeLabels[selectedFilter];

// Debug helper
console.log('Blending de Pixels carregado. Aguardando imagem...');