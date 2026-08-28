/**
 * Gemini AI Chatbot - Interactive Client Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Element References
    const elements = {
        appLayout: document.querySelector('.app-layout'),
        sidebar: document.getElementById('sidebar'),
        mobileMenuBtn: document.getElementById('mobile-menu-btn'),
        closeSidebarBtn: document.getElementById('close-sidebar-btn'),
        newChatBtn: document.getElementById('new-chat-btn'),
        themeToggleBtn: document.getElementById('theme-toggle-btn'),
        themeLabel: document.getElementById('theme-label'),
        modelSelect: document.getElementById('model-select'),
        clearChatBtn: document.getElementById('clear-chat-btn'),
        apiNotice: document.getElementById('api-notice'),
        statusCard: document.getElementById('api-status-card'),
        statusTitle: document.getElementById('status-title'),
        statusSub: document.getElementById('status-sub'),
        statusDot: document.querySelector('.status-dot'),
        welcomeScreen: document.getElementById('welcome-screen'),
        chatViewport: document.getElementById('chat-viewport'),
        messagesList: document.getElementById('messages-list'),
        typingIndicator: document.getElementById('typing-indicator'),
        userInput: document.getElementById('user-input'),
        sendBtn: document.getElementById('send-btn'),
        clearModal: document.getElementById('clear-modal'),
        closeModalBtn: document.getElementById('close-modal-btn'),
        cancelClearBtn: document.getElementById('cancel-clear-btn'),
        confirmClearBtn: document.getElementById('confirm-clear-btn'),
        toastContainer: document.getElementById('toast-container'),
        promptChips: document.querySelectorAll('.prompt-chip, .starter-card')
    };

    // State Variables
    let state = {
        messages: [],
        isLoading: false,
        theme: localStorage.getItem('gemini_theme') || 'dark',
        hasApiKey: true
    };

    // Configure Marked.js
    if (typeof marked !== 'undefined') {
        marked.setOptions({
            gfm: true,
            breaks: true,
            headerIds: false,
            mangle: false
        });
    }

    /* --------------------------------------------------------------------------
       1. Initialization
       -------------------------------------------------------------------------- */
    function init() {
        // Apply saved theme
        applyTheme(state.theme);

        // Load saved chat history
        loadSavedHistory();

        // Check Backend Health & API Key Status
        checkHealth();

        // Event Listeners
        bindEvents();
    }

    /* --------------------------------------------------------------------------
       2. Event Binding
       -------------------------------------------------------------------------- */
    function bindEvents() {
        // Textarea auto-resize & input handler
        elements.userInput.addEventListener('input', handleInputResize);
        elements.userInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!state.isLoading && elements.userInput.value.trim().length > 0) {
                    handleSendMessage();
                }
            }
        });

        // Send button
        elements.sendBtn.addEventListener('click', handleSendMessage);

        // New chat button
        elements.newChatBtn.addEventListener('click', () => {
            if (state.messages.length > 0) {
                openClearModal();
            }
        });

        // Clear chat top nav button & modal
        elements.clearChatBtn.addEventListener('click', openClearModal);
        elements.closeModalBtn.addEventListener('click', closeClearModal);
        elements.cancelClearBtn.addEventListener('click', closeClearModal);
        elements.confirmClearBtn.addEventListener('click', executeClearChat);

        // Quick prompt chips
        elements.promptChips.forEach(chip => {
            chip.addEventListener('click', () => {
                const prompt = chip.getAttribute('data-prompt');
                if (prompt) {
                    elements.userInput.value = prompt;
                    handleInputResize();
                    elements.userInput.focus();
                    if (window.innerWidth <= 768) {
                        elements.sidebar.classList.remove('open');
                    }
                }
            });
        });

        // Theme toggle
        elements.themeToggleBtn.addEventListener('click', toggleTheme);

        // Mobile sidebar toggle
        elements.mobileMenuBtn.addEventListener('click', () => {
            elements.sidebar.classList.add('open');
        });
        elements.closeSidebarBtn.addEventListener('click', () => {
            elements.sidebar.classList.remove('open');
        });
    }

    /* --------------------------------------------------------------------------
       3. Backend Health Check
       -------------------------------------------------------------------------- */
    async function checkHealth() {
        try {
            const res = await fetch('/api/health');
            if (res.ok) {
                const data = await res.json();
                state.hasApiKey = data.has_api_key;
                
                if (state.hasApiKey) {
                    elements.statusTitle.textContent = "Backend Ready";
                    elements.statusSub.textContent = `Model: ${data.active_model}`;
                    elements.statusDot.className = "status-dot pulsing";
                    elements.apiNotice.classList.add('hidden');
                } else {
                    elements.statusTitle.textContent = "API Key Missing";
                    elements.statusSub.textContent = "Action Required in .env";
                    elements.statusDot.className = "status-dot warning";
                    elements.apiNotice.classList.remove('hidden');
                }
            }
        } catch (err) {
            console.error("Health check error:", err);
            elements.statusTitle.textContent = "Offline Mode";
            elements.statusSub.textContent = "Server disconnected";
            elements.statusDot.className = "status-dot warning";
        }
    }

    /* --------------------------------------------------------------------------
       4. Message Handling & API Communication
       -------------------------------------------------------------------------- */
    async function handleSendMessage() {
        const text = elements.userInput.value.trim();
        if (!text || state.isLoading) return;

        // Reset input box
        elements.userInput.value = '';
        handleInputResize();

        // Get selected model
        const selectedModel = elements.modelSelect.value;
        const timestamp = formatTime(new Date());

        // Create User Message Object
        const userMsg = { role: 'user', text: text, timestamp: timestamp };
        state.messages.push(userMsg);
        renderSingleMessage(userMsg, state.messages.length - 1);
        updateViewport();

        // Set Loading State
        state.isLoading = true;
        showTypingIndicator();

        // Prepare conversation history payload for multi-turn context
        const historyPayload = state.messages.slice(0, -1).map(m => ({
            role: m.role,
            text: m.text
        }));

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: text,
                    history: historyPayload,
                    model: selectedModel
                })
            });

            const data = await response.json();
            hideTypingIndicator();

            if (data.success) {
                const aiMsg = {
                    role: 'model',
                    text: data.response,
                    timestamp: data.timestamp || formatTime(new Date()),
                    model: data.model
                };
                state.messages.push(aiMsg);
                renderSingleMessage(aiMsg, state.messages.length - 1);
                saveHistory();
            } else {
                showToast(data.error || "Failed to get AI response", "error");
                const errorMsg = {
                    role: 'model',
                    text: `⚠️ **Error:** ${data.details || 'An error occurred while connecting to Gemini API.'}`,
                    timestamp: formatTime(new Date()),
                    isError: true
                };
                state.messages.push(errorMsg);
                renderSingleMessage(errorMsg, state.messages.length - 1);
            }
        } catch (err) {
            console.error("Chat error:", err);
            hideTypingIndicator();
            showToast("Network error connecting to Flask backend.", "error");
        } finally {
            state.isLoading = false;
            updateViewport();
        }
    }

    /* --------------------------------------------------------------------------
       5. Message Rendering & Markdown Code Highlighting
       -------------------------------------------------------------------------- */
    function renderSingleMessage(msg, index) {
        // Hide welcome screen if active
        if (!elements.welcomeScreen.classList.contains('hidden')) {
            elements.welcomeScreen.classList.add('hidden');
        }

        const isUser = msg.role === 'user';
        const rowEl = document.createElement('div');
        rowEl.className = `message-row ${isUser ? 'user-row' : 'ai-row'}`;

        // Avatar SVG/HTML
        const avatarEl = document.createElement('div');
        avatarEl.className = `avatar ${isUser ? 'user-avatar' : 'ai-avatar'}`;
        avatarEl.innerHTML = isUser ? '<span>You</span>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill="#A855F7"/></svg>';

        // Message Content Wrapper
        const wrapperEl = document.createElement('div');
        wrapperEl.className = 'message-content-wrapper';

        // Bubble Text Content
        const bubbleEl = document.createElement('div');
        bubbleEl.className = 'message-bubble';

        if (isUser) {
            bubbleEl.textContent = msg.text;
        } else {
            // Render markdown content
            if (typeof marked !== 'undefined') {
                bubbleEl.innerHTML = marked.parse(msg.text);
            } else {
                bubbleEl.textContent = msg.text;
            }
            // Enhance code blocks with copy-code header
            enhanceCodeBlocks(bubbleEl);
        }

        // Message Meta Details (Timestamp & Action Buttons)
        const metaEl = document.createElement('div');
        metaEl.className = 'message-meta';
        metaEl.innerHTML = `<span>${msg.timestamp}</span>`;

        if (!isUser) {
            const toolsEl = document.createElement('div');
            toolsEl.className = 'message-tools';

            const copyBtn = document.createElement('button');
            copyBtn.className = 'tool-btn';
            copyBtn.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                Copy
            `;
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(msg.text);
                showToast("Message copied to clipboard!");
            });

            toolsEl.appendChild(copyBtn);
            metaEl.appendChild(toolsEl);
        }

        wrapperEl.appendChild(bubbleEl);
        wrapperEl.appendChild(metaEl);

        rowEl.appendChild(avatarEl);
        rowEl.appendChild(wrapperEl);

        elements.messagesList.appendChild(rowEl);
        
        // Highlight syntax if code blocks exist
        if (typeof hljs !== 'undefined') {
            bubbleEl.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);
            });
        }
    }

    function enhanceCodeBlocks(container) {
        const pres = container.querySelectorAll('pre');
        pres.forEach((pre) => {
            const codeEl = pre.querySelector('code');
            if (!codeEl) return;

            // Extract language class if present
            let lang = 'code';
            codeEl.classList.forEach(cls => {
                if (cls.startsWith('language-')) {
                    lang = cls.replace('language-', '');
                }
            });

            const codeContainer = document.createElement('div');
            codeContainer.className = 'code-block-container';

            const header = document.createElement('div');
            header.className = 'code-header';
            header.innerHTML = `
                <span>${lang}</span>
                <button class="copy-code-btn">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    <span>Copy Code</span>
                </button>
            `;

            const copyBtn = header.querySelector('.copy-code-btn');
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(codeEl.textContent);
                copyBtn.querySelector('span').textContent = 'Copied!';
                setTimeout(() => {
                    copyBtn.querySelector('span').textContent = 'Copy Code';
                }, 2000);
            });

            pre.parentNode.insertBefore(codeContainer, pre);
            codeContainer.appendChild(header);
            codeContainer.appendChild(pre);
        });
    }

    /* --------------------------------------------------------------------------
       6. UI Helper Functions
       -------------------------------------------------------------------------- */
    function handleInputResize() {
        const textarea = elements.userInput;
        textarea.style.height = 'auto';
        textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
        elements.sendBtn.disabled = textarea.value.trim().length === 0;
    }

    function showTypingIndicator() {
        elements.typingIndicator.classList.remove('hidden');
        updateViewport();
    }

    function hideTypingIndicator() {
        elements.typingIndicator.classList.add('hidden');
    }

    function updateViewport() {
        setTimeout(() => {
            elements.chatViewport.scrollTop = elements.chatViewport.scrollHeight;
        }, 50);
    }

    function formatTime(date) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    /* --------------------------------------------------------------------------
       7. Clear Chat Confirmation Modal
       -------------------------------------------------------------------------- */
    function openClearModal() {
        elements.clearModal.classList.remove('hidden');
    }

    function closeClearModal() {
        elements.clearModal.classList.add('hidden');
    }

    function executeClearChat() {
        state.messages = [];
        localStorage.removeItem('gemini_chat_history');
        elements.messagesList.innerHTML = '';
        elements.welcomeScreen.classList.remove('hidden');
        closeClearModal();
        showToast("Conversation cleared");
    }

    /* --------------------------------------------------------------------------
       8. Theme Switcher & LocalStorage Persistence
       -------------------------------------------------------------------------- */
    function toggleTheme() {
        const newTheme = state.theme === 'dark' ? 'light' : 'dark';
        applyTheme(newTheme);
    }

    function applyTheme(theme) {
        state.theme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('gemini_theme', theme);
        elements.themeLabel.textContent = theme === 'dark' ? 'Dark Mode' : 'Light Mode';
    }

    function saveHistory() {
        localStorage.setItem('gemini_chat_history', JSON.stringify(state.messages));
    }

    function loadSavedHistory() {
        try {
            const saved = localStorage.getItem('gemini_chat_history');
            if (saved) {
                state.messages = JSON.parse(saved);
                if (state.messages.length > 0) {
                    elements.welcomeScreen.classList.add('hidden');
                    state.messages.forEach((msg, idx) => renderSingleMessage(msg, idx));
                    updateViewport();
                }
            }
        } catch (e) {
            console.error("Failed loading chat history:", e);
        }
    }

    /* --------------------------------------------------------------------------
       9. Toast Notifications
       -------------------------------------------------------------------------- */
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        elements.toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    // Run Initializer
    init();
});
