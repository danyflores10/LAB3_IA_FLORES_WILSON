// ========================================
// CONFIGURACIÓN Y CONSTANTES
// ========================================
// Detectar si estamos en desarrollo local o usando ngrok
const API_BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
    ? "http://127.0.0.1:5000" 
    : window.location.origin; // Usar la misma URL base de ngrok
    
console.log('🌐 API Base URL:', API_BASE_URL);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];

// Mapeo de nombres de modelos
const MODEL_NAMES = {
    'tf_con_tl': 'TensorFlow con Transfer Learning',
    'tf_sin_tl': 'TensorFlow sin Transfer Learning',
    'pt_con_tl': 'PyTorch con Transfer Learning',
    'pt_sin_tl': 'PyTorch sin Transfer Learning'
};

// Mapeo de nombres de animales
const ANIMAL_NAMES = {
    'crab': 'Cangrejo',
    'panda': 'Panda',
    'zebra': 'Zebra'
};

// Mapeo de iconos Font Awesome
const ANIMAL_ICONS = {
    'crab': '<i class="fas fa-shrimp"></i>',
    'panda': '<i class="fas fa-paw"></i>',
    'zebra': '<i class="fas fa-horse"></i>'
};

// ========================================
// ESTADO DE LA APLICACIÓN
// ========================================
let currentFile = null;
let totalPredictions = 0;
let lastConfidence = 0;
let startTime = 0;

// ========================================
// ELEMENTOS DEL DOM
// ========================================
const elements = {
    dropZone: document.getElementById('dropZone'),
    imageFile: document.getElementById('imageFile'),
    imagePreview: document.getElementById('imagePreview'),
    previewImg: document.getElementById('previewImg'),
    removeImage: document.getElementById('removeImage'),
    classifyBtn: document.getElementById('classifyBtn'),
    uploadForm: document.getElementById('uploadForm'),
    resultsContainer: document.getElementById('resultsContainer'),
    errorMessage: document.getElementById('errorMessage'),
    classifyAgain: document.getElementById('classifyAgain'),
    totalPredictions: document.getElementById('totalPredictions'),
    accuracy: document.getElementById('accuracy')
};

// ========================================
// INICIALIZACIÓN
// ========================================
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadStats();
});

function initializeEventListeners() {
    // Drag and Drop
    elements.dropZone.addEventListener('click', () => elements.imageFile.click());
    elements.dropZone.addEventListener('dragover', handleDragOver);
    elements.dropZone.addEventListener('dragleave', handleDragLeave);
    elements.dropZone.addEventListener('drop', handleDrop);
    
    // File Input
    elements.imageFile.addEventListener('change', handleFileSelect);
    
    // Remove Image
    elements.removeImage.addEventListener('click', removeImage);
    
    // Form Submit
    elements.uploadForm.addEventListener('submit', handleSubmit);
    
    // Classify Again
    elements.classifyAgain.addEventListener('click', resetForm);
}

// ========================================
// MANEJO DE DRAG AND DROP
// ========================================
function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    elements.dropZone.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    elements.dropZone.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    elements.dropZone.classList.remove('drag-over');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
}

// ========================================
// MANEJO DE ARCHIVOS
// ========================================
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
}

function handleFile(file) {
    // Validar tipo de archivo
    if (!ALLOWED_TYPES.includes(file.type)) {
        Swal.fire({
            icon: 'warning',
            title: 'Formato no válido',
            text: 'Por favor selecciona una imagen válida (JPG, JPEG o PNG)',
            confirmButtonColor: '#667eea',
            background: '#1e293b',
            color: '#f1f5f9'
        });
        return;
    }
    
    // Validar tamaño de archivo
    if (file.size > MAX_FILE_SIZE) {
        Swal.fire({
            icon: 'warning',
            title: 'Archivo muy grande',
            text: 'El archivo es demasiado grande. Máximo 10MB',
            confirmButtonColor: '#667eea',
            background: '#1e293b',
            color: '#f1f5f9'
        });
        return;
    }
    
    currentFile = file;
    showImagePreview(file);
    elements.classifyBtn.disabled = false;
}

function showImagePreview(file) {
    const reader = new FileReader();
    
    reader.onload = (e) => {
        elements.previewImg.src = e.target.result;
        elements.imagePreview.classList.remove('hidden');
        elements.dropZone.style.display = 'none';
    };
    
    reader.readAsDataURL(file);
}

function removeImage(e) {
    e.preventDefault();
    e.stopPropagation();
    
    currentFile = null;
    elements.imageFile.value = '';
    elements.imagePreview.classList.add('hidden');
    elements.dropZone.style.display = 'block';
    elements.classifyBtn.disabled = true;
}

// ========================================
// ENVÍO DEL FORMULARIO
// ========================================
async function handleSubmit(e) {
    e.preventDefault();
    
    if (!currentFile) {
        showError('Por favor selecciona una imagen');
        return;
    }
    
    const selectedModel = document.querySelector('input[name="model"]:checked').value;
    
    // Mostrar estado de carga
    showLoading();
    hideError();
    
    // Registrar tiempo de inicio
    startTime = performance.now();
    
    try {
        const formData = new FormData();
        formData.append('file', currentFile);
        formData.append('model_id', selectedModel);
        
        const response = await fetch(`${API_BASE_URL}/predict`, {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Calcular tiempo de inferencia
        const inferenceTime = ((performance.now() - startTime) / 1000).toFixed(2);
        
        // Mostrar resultados
        displayResults(data, selectedModel, inferenceTime);
        
        // Actualizar estadísticas
        updateStats(data);
        
        // Mostrar alerta de éxito
        const confidence = (Math.max(...Object.values(data.probabilities)) * 100).toFixed(1);
        Swal.fire({
            icon: 'success',
            title: '¡Clasificación Exitosa!',
            html: `Animal detectado: <strong>${ANIMAL_NAMES[data.prediction]}</strong><br>Confianza: <strong>${confidence}%</strong>`,
            confirmButtonColor: '#667eea',
            background: '#1e293b',
            color: '#f1f5f9',
            timer: 3000,
            timerProgressBar: true,
            showConfirmButton: false
        });
        
    } catch (error) {
        console.error('Error:', error);
        showError('Error al comunicarse con el servidor. Verifica que la API esté ejecutándose.');
    } finally {
        hideLoading();
    }
}

// ========================================
// VISUALIZACIÓN DE RESULTADOS
// ========================================
function displayResults(data, modelId, inferenceTime) {
    // Ocultar formulario
    document.querySelector('.upload-section').style.display = 'none';
    
    // Obtener datos
    const prediction = data.prediction;
    const probabilities = data.probabilities;
    
    // Actualizar icono y nombre
    document.getElementById('resultEmoji').innerHTML = ANIMAL_ICONS[prediction];
    document.getElementById('resultName').textContent = ANIMAL_NAMES[prediction];
    
    // Actualizar confianza
    const confidence = (probabilities[prediction] * 100).toFixed(1);
    document.getElementById('resultConfidence').textContent = `${confidence}%`;
    
    // Actualizar barras de probabilidad con animación
    setTimeout(() => {
        updateProbabilityBar('crab', probabilities.crab);
        updateProbabilityBar('panda', probabilities.panda);
        updateProbabilityBar('zebra', probabilities.zebra);
    }, 100);
    
    // Actualizar información del modelo
    document.getElementById('modelUsed').textContent = MODEL_NAMES[modelId];
    document.getElementById('inferenceTime').textContent = `${inferenceTime}s`;
    
    // Mostrar contenedor de resultados
    elements.resultsContainer.classList.remove('hidden');
}

function updateProbabilityBar(animal, probability) {
    const percentage = (probability * 100).toFixed(1);
    document.getElementById(`prob${capitalize(animal)}`).textContent = `${percentage}%`;
    document.getElementById(`bar${capitalize(animal)}`).style.width = `${percentage}%`;
}

// ========================================
// ESTADÍSTICAS
// ========================================
function updateStats(data) {
    totalPredictions++;
    lastConfidence = Math.max(...Object.values(data.probabilities)) * 100;
    
    elements.totalPredictions.textContent = totalPredictions;
    elements.accuracy.textContent = `${lastConfidence.toFixed(1)}%`;
    
    saveStats();
}

function loadStats() {
    const savedStats = localStorage.getItem('classifierStats');
    if (savedStats) {
        const stats = JSON.parse(savedStats);
        totalPredictions = stats.totalPredictions || 0;
        lastConfidence = stats.lastConfidence || 0;
        
        elements.totalPredictions.textContent = totalPredictions;
        elements.accuracy.textContent = lastConfidence ? `${lastConfidence.toFixed(1)}%` : '--';
    }
}

function saveStats() {
    const stats = {
        totalPredictions,
        lastConfidence
    };
    localStorage.setItem('classifierStats', JSON.stringify(stats));
}

// ========================================
// RESETEAR FORMULARIO
// ========================================
function resetForm() {
    // Ocultar resultados
    elements.resultsContainer.classList.add('hidden');
    
    // Mostrar formulario
    document.querySelector('.upload-section').style.display = 'block';
    
    // Limpiar imagen
    removeImage(new Event('click'));
    
    // Scroll suave al inicio
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ========================================
// LOADING Y ERRORES
// ========================================
function showLoading() {
    elements.classifyBtn.disabled = true;
    document.querySelector('.btn-text').classList.add('hidden');
    document.querySelector('.btn-loader').classList.remove('hidden');
}

function hideLoading() {
    elements.classifyBtn.disabled = false;
    document.querySelector('.btn-text').classList.remove('hidden');
    document.querySelector('.btn-loader').classList.add('hidden');
}

function showError(message) {
    Swal.fire({
        icon: 'error',
        title: 'Error',
        text: message,
        confirmButtonColor: '#667eea',
        background: '#1e293b',
        color: '#f1f5f9',
        confirmButtonText: 'Entendido'
    });
}

function hideError() {
    elements.errorMessage.classList.add('hidden');
}

// ========================================
// UTILIDADES
// ========================================
function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// ========================================
// MANEJO DE ERRORES GLOBALES
// ========================================
window.addEventListener('error', (e) => {
    console.error('Error global:', e.error);
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('Promise no manejada:', e.reason);
    Swal.fire({
        icon: 'error',
        title: 'Error Inesperado',
        text: 'Ocurrió un error inesperado. Por favor intenta nuevamente.',
        confirmButtonColor: '#667eea',
        background: '#1e293b',
        color: '#f1f5f9'
    });
});
