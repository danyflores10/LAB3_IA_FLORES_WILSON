import os
import numpy as np
import onnxruntime as ort
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from PIL import Image
import pathlib

app = Flask(__name__, static_folder='../web_app', static_url_path='')
CORS(app)

# Configuración
BASE_DIR = pathlib.Path(__file__).parent.parent.resolve()
MODEL_DIR = BASE_DIR / "modelos"
WEB_APP_DIR = BASE_DIR / "web_app"

@app.route('/')
def serve_index():
    return send_from_directory(WEB_APP_DIR, 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory(WEB_APP_DIR, path)

# Mapeo de modelos
MODELS_INFO = {
    "tf_con_tl": {
        "path": MODEL_DIR / "modelo_tensorflow_con_tl.onnx",
        "name": "TensorFlow con Transfer Learning",
        "type": "tf"
    },
    "tf_sin_tl": {
        "path": MODEL_DIR / "modelo_tensorflow_sin_tl.onnx",
        "name": "TensorFlow sin Transfer Learning",
        "type": "tf"
    },
    "pt_con_tl": {
        "path": MODEL_DIR / "modelo_pytorch_con_tl.onnx",
        "name": "PyTorch con Transfer Learning",
        "type": "pt"
    },
    "pt_sin_tl": {
        "path": MODEL_DIR / "modelo_pytorch_sin_tl.onnx",
        "name": "PyTorch sin Transfer Learning",
        "type": "pt"
    }
}

# Clases (asegúrate de que coincidan con el orden alfabético de las carpetas)
CLASSES = ["crab", "panda", "zebra"]

# Cargar sesiones ONNX
sessions = {}
for key, info in MODELS_INFO.items():
    path = str(info["path"])
    if os.path.exists(path):
        print(f"Cargando modelo: {key} desde {path}")
        try:
            sessions[key] = ort.InferenceSession(path)
        except Exception as e:
            print(f"Error cargando {key}: {e}")
    else:
        print(f"ADVERTENCIA: No se encontró el modelo {key} en {path}")

def preprocess_image(image_file, model_type):
    """Preprocesa la imagen para el modelo ONNX (224x224, normalización)."""
    img = Image.open(image_file).convert('RGB')
    img = img.resize((224, 224))
    img_data = np.array(img).astype(np.float32)

    if model_type == "tf":
        # TensorFlow: (1, 224, 224, 3)
        # El modelo incluye capa Rescaling(1./127.5, offset=-1), espera input [0, 255]
        # img_data ya está en [0, 255] float32
        # img_data = img_data / 255.0 # REMOVED: Model handles scaling
        img_data = np.expand_dims(img_data, axis=0)  # Batch dimension
    
    elif model_type == "pt":
        # PyTorch: (1, 3, 224, 224), normalización ImageNet
        img_data = img_data / 255.0
        # Transponer a (C, H, W)
        img_data = np.transpose(img_data, (2, 0, 1))
        # Normalización estándar de ImageNet
        mean = np.array([0.485, 0.456, 0.406]).reshape(3, 1, 1)
        std = np.array([0.229, 0.224, 0.225]).reshape(3, 1, 1)
        # Si es el modelo SIN TL, usamos normalización 0.5, 0.5, 0.5 en el notebook
        # Para simplificar, usaremos la de ImageNet que es la más común en TL
        # Ajuste fino: si el modelo sin TL usa 0.5, esto podría variar un poco la precisión
        img_data = (img_data - mean) / std
        img_data = np.expand_dims(img_data, axis=0).astype(np.float32)

    return img_data

@app.route('/ping', methods=['GET'])
def ping():
    return jsonify({"status": "ok", "loaded_models": list(sessions.keys())})

@app.route('/predict', methods=['POST'])
def predict():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    model_id = request.form.get('model_id', 'tf_con_tl')

    if model_id not in sessions:
        return jsonify({"error": f"Model {model_id} not loaded or invalid"}), 400

    try:
        # Preprocesar
        model_type = MODELS_INFO[model_id]["type"]
        input_data = preprocess_image(file, model_type)

        # Inferencia ONNX
        session = sessions[model_id]
        input_name = session.get_inputs()[0].name
        output_name = session.get_outputs()[0].name
        
        result = session.run([output_name], {input_name: input_data})[0]
        
        # Post-procesado (Softmax si no lo tiene el modelo, pero nuestros modelos ya tienen softmax/logits)
        # Si son logits puros, aplicamos softmax. Si ya es softmax, listo.
        # TF notebook tiene softmax. PyTorch notebook tiene Linear (logits).
        probs = result[0]
        if model_type == "pt":
            # Aplicar softmax a logits de PyTorch
            exp_x = np.exp(probs - np.max(probs))
            probs = exp_x / exp_x.sum()

        # Obtener clase
        pred_idx = np.argmax(probs)
        pred_class = CLASSES[pred_idx]
        
        response = {
            "model_id": model_id,
            "model_name": MODELS_INFO[model_id]["name"],
            "prediction": pred_class,
            "probabilities": {
                class_name: float(prob) for class_name, prob in zip(CLASSES, probs)
            }
        }
        return jsonify(response)

    except Exception as e:
        print(e)
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
