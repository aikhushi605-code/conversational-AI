# Modern Gemini AI Chatbot

A visually stunning, responsive, full-stack AI Chatbot application built with **Python Flask** on the backend and **HTML5, Vanilla CSS, and JavaScript** on the frontend, powered by the **Google Gemini API** (`gemini-2.5-flash`, `gemini-1.5-flash`, `gemini-1.5-pro`).

![Gemini AI Chatbot Screenshot Placeholder](static/css/style.css)

## Key Features

- 🔒 **Secure Backend API Key Handling**: Your Google Gemini API key is stored safely in `.env` on the Flask server and is never exposed to client browsers or network payloads.
- 🎨 **Modern Glassmorphic UI**: High-contrast, glowing glass effects with dark/light mode themes and smooth micro-animations.
- ⚡ **Multi-Turn Context & Chat History**: Retains conversation history for continuous, context-aware dialogues.
- 📝 **Markdown & Code Highlighting**: Automatic rendering of markdown elements (lists, blockquotes, bolding) with `Marked.js` and code block syntax highlighting with `Highlight.js` plus 1-click **Copy Code** headers.
- ⏳ **Real-time Bouncing Typing Indicator**: Smooth loading feedback dots when Gemini is generating responses.
- 🕒 **Timestamps & Copy Actions**: Displays clean time badges (`hh:mm AM/PM`) and quick action buttons for copying answers.
- 🧹 **Clear Chat Modal**: Safe confirmation dialog to clear session history with LocalStorage sync.
- 📱 **Fully Mobile-Responsive**: Sliding drawer sidebar navigation and adaptive input layouts for mobile, tablet, and desktop views.

---

## Folder Structure

```
d:/AI chatbot/
├── app.py                  # Flask backend server & Gemini API communication
├── requirements.txt        # Python package dependencies
├── .env                    # Local environment variables (GEMINI_API_KEY)
├── .env.example            # Environment configuration template
├── .gitignore              # Git ignore rules
├── README.md               # Quickstart documentation
├── static/
│   ├── css/
│   │   └── style.css       # Glassmorphism design tokens & responsive CSS
│   └── js/
│       └── app.js          # Interactive chat logic, API requests, theme state
└── templates/
    └── index.html          # Semantic HTML5 layout
```

---

## Quickstart Guide

### 1. Prerequisites
- Python 3.8 or higher installed on your system.
- A free **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/app/apikey).

### 2. Installation
Open a terminal in the project directory (`d:\AI chatbot`) and install the required dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure API Key
Open the `.env` file in the root directory (or copy `.env.example` to `.env`) and paste your Gemini API key:

```env
GEMINI_API_KEY=AIzaSy...Your_Actual_Gemini_API_Key_Here
PORT=5000
GEMINI_MODEL=gemini-2.5-flash
```

### 4. Run the Application
Start the Flask development server:

```bash
python app.py
```

### 5. Open in Browser
Visit `http://localhost:5000` or `http://127.0.0.1:5000` in your web browser!

---

## API Endpoints

- `GET /`: Serves the Chatbot HTML user interface.
- `GET /api/health`: Health check endpoint verifying backend server status and checking whether `GEMINI_API_KEY` is present.
- `POST /api/chat`: Accepts `{ "message": str, "history": array, "model": str }` and returns `{ "success": true, "response": str, "timestamp": str }`.

---

## License
MIT License. Free for personal and commercial projects!
