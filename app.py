import os
import json
import logging
from datetime import datetime
from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import requests
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

app = Flask(__name__)
CORS(app)

# Configuration defaults
DEFAULT_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

def get_api_key():
    """Retrieve Gemini API key safely from environment variables."""
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key or key == "YOUR_GEMINI_API_KEY_HERE":
        return None
    return key


@app.route("/")
def index():
    """Render the main chatbot UI."""
    return render_template("index.html")


@app.route("/api/health", methods=["GET"])
def health_check():
    """Backend status check and API key verification endpoint."""
    api_key = get_api_key()
    has_key = bool(api_key)
    
    return jsonify({
        "status": "online",
        "has_api_key": has_key,
        "active_model": DEFAULT_MODEL,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    })


@app.route("/api/chat", methods=["POST"])
def chat():
    """
    Handles user chat messages, formats request for Gemini API,
    and returns generated AI response.
    """
    api_key = get_api_key()
    if not api_key:
        return jsonify({
            "success": False,
            "error": "API Key Missing",
            "details": "GEMINI_API_KEY is not configured in backend .env file. Please add your key to .env to start chatting."
        }), 400

    data = request.get_json() or {}
    user_message = data.get("message", "").strip()
    chat_history = data.get("history", [])
    requested_model = data.get("model", DEFAULT_MODEL)

    if not user_message:
        return jsonify({
            "success": False,
            "error": "Empty Message",
            "details": "Message text cannot be empty."
        }), 400

    # Format history for Gemini REST API payload
    # Gemini API contents format: [{"role": "user"|"model", "parts": [{"text": "..."}]}]
    formatted_contents = []

    # Process conversation history if provided
    for entry in chat_history:
        role = entry.get("role")
        text = entry.get("text", "")
        if role in ["user", "model"] and text:
            formatted_contents.append({
                "role": role,
                "parts": [{"text": text}]
            })

    # Append current user message
    formatted_contents.append({
        "role": "user",
        "parts": [{"text": user_message}]
    })

    # Prepare payload with optional system instruction & safety settings
    payload = {
        "contents": formatted_contents,
        "systemInstruction": {
            "parts": [{
                "text": (
                    "You are a helpful, intelligent, polite, and markdown-savvy AI assistant powered by Google Gemini. "
                    "Provide clear, concise, and structured answers. Use code blocks with appropriate language tags for code snippet requests. "
                    "Format text cleanly using bolding, lists, and headings where helpful."
                )
            }]
        },
        "generationConfig": {
            "temperature": 0.7,
            "topP": 0.95,
            "maxOutputTokens": 2048,
        }
    }

    # Model fallback list if requested model hits error
    models_to_try = [requested_model]
    if requested_model != "gemini-2.5-flash":
        models_to_try.append("gemini-2.5-flash")
    if "gemini-1.5-flash" not in models_to_try:
        models_to_try.append("gemini-1.5-flash")

    last_error_details = ""
    
    for model_name in models_to_try:
        url = f"{GEMINI_API_BASE_URL}/{model_name}:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json"}

        try:
            logging.info(f"Sending prompt to Gemini API model: {model_name}")
            response = requests.post(url, headers=headers, json=payload, timeout=30)
            
            if response.status_code == 200:
                res_data = response.json()
                
                # Extract text from response candidates
                try:
                    candidates = res_data.get("candidates", [])
                    if candidates and len(candidates) > 0:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        text_response = "".join([part.get("text", "") for part in parts])
                        
                        if text_response:
                            return jsonify({
                                "success": True,
                                "response": text_response,
                                "model": model_name,
                                "timestamp": datetime.now().strftime("%I:%M %p")
                            })
                except Exception as parse_err:
                    logging.error(f"Error parsing Gemini response: {parse_err}")
                    last_error_details = f"Failed to parse model output structure: {str(parse_err)}"

            else:
                err_json = {}
                try:
                    err_json = response.json()
                except Exception:
                    pass
                
                err_msg = err_json.get("error", {}).get("message", response.text)
                logging.warning(f"Gemini API returned status {response.status_code} for {model_name}: {err_msg}")
                
                # Do not leak API key if present in raw error text
                safe_err_msg = str(err_msg).replace(api_key, "[REDACTED_API_KEY]")
                last_error_details = f"API Error ({response.status_code}): {safe_err_msg}"

        except requests.exceptions.Timeout:
            last_error_details = "Request timed out while connecting to Gemini API."
            logging.error(last_error_details)
        except requests.exceptions.RequestException as req_err:
            safe_req_err = str(req_err).replace(api_key, "[REDACTED_API_KEY]")
            last_error_details = f"Network connection error: {safe_req_err}"
            logging.error(last_error_details)

    # Return error response if all attempts failed
    return jsonify({
        "success": False,
        "error": "Gemini API Request Failed",
        "details": last_error_details or "Unable to generate response from Google Gemini API."
    }), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
