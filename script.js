// ============================================================
// 1. КОНФИГУРАЦИЯ
// ============================================================
const CONFIG = {
    EMAILJS: {
        SERVICE_ID: 'service_kddan5s',
        TEMPLATE_ID: 'template_5i3puar',
        PUBLIC_KEY: 'b4v8hYpuBQmFqsCo1'
    }
};

// ============================================================
// 2. КЛАСС БАЗЫ ДАННЫХ
// ============================================================
class Database {
    constructor() {
        this._data = null;
        this.currentUser = null;
        this.activeChat = null;
        this._load();
    }

    _load() {
        try {
            const saved = localStorage.getItem('ember_db');
            if (saved) {
                this._data = JSON.parse(saved);
                if (!this._data.users?.length) this._initTestData();
                return;
            }
        } catch (e) {
            console.warn('Database load error');
        }
        this._initTestData();
    }

    save() {
        try {
            localStorage.setItem('ember_db', JSON.stringify(this._data));
        } catch (e) {
            console.error('Save error:', e);
        }
    }

    _initTestData() {
        const now = new Date().toISOString();
        this._data = {
            users: [
                { id: 1, email: 'zaas2724@gmail.com', username: 'zaas', name: 'Zaas',
                  avatar: null, status: 'Online', is_star: true, online: true,
                  last_seen: now, created_at: now },
                { id: 2, email: 'dev@example.com', username: 'dev', name: 'Dev',
                  avatar: null, status: 'Working', is_star: false, online: true,
                  last_seen: now, created_at: now }
            ],
            chats: [{ id: 1, name: null, type: 'private', created_at: now }],
            members: [
                { chat_id: 1, user_id: 1, joined_at: now },
                { chat_id: 1, user_id: 2, joined_at: now }
            ],
            messages: [
                { id: 1, chat_id: 1, user_id: 1, text: 'Hello! This is a test message',
                  created_at: new Date(Date.now() - 3600000).toISOString() },
                { id: 2, chat_id: 1, user_id: 2, text: 'Hi! Nice to meet you!',
                  created_at: new Date(Date.now() - 1800000).toISOString() }
            ],
            verificationCodes: {}
        };
        this.save();
    }

    generateId() {
        const all = [
            ...this._data.users.map(u => u.id),
            ...this._data.chats.map(c => c.id),
            ...this._data.messages.map(m => m.id)
        ];
        return all.length ? Math.max(...all) + 1 : 1;
    }

    findUser(email) {
        return this._data.users.find(u => u.email === email);
    }

    findUserById(id) {
        return this._data.users.find(u => u.id === id);
    }

    findUserByUsername(username) {
        return this._data.users.find(u => u.username === username);
    }

    findUsers(query) {
        const q = query.toLowerCase();
        return this._data.users.filter(u =>
            u.id !== this.currentUser?.id &&
            (u.name.toLowerCase().includes(q) ||
             (u.username && u.username.toLowerCase().includes(q)))
        );
    }

    findChat(id) {
        return this._data.chats.find(c => c.id === id);
    }

    getChatMembers(chatId) {
        return this._data.members
            .filter(m => m.chat_id === chatId)
            .map(m => m.user_id);
    }

    getChatMessages(chatId) {
        return this._data.messages
            .filter(m => m.chat_id === chatId)
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    }

    getChatName(chat) {
        if (chat.type === 'private') {
            const members = this.getChatMembers(chat.id);
            const otherId = members.find(id => id !== this.currentUser?.id);
            if (otherId) {
                const user = this.findUserById(otherId);
                return user ? user.name : 'Unknown';
            }
            return 'Chat';
        }
        return chat.name || 'Group Chat';
    }

    getChatAvatar(chat) {
        if (chat.type === 'private') {
            const members = this.getChatMembers(chat.id);
            const otherId = members.find(id => id !== this.currentUser?.id);
            if (otherId) {
                const user = this.findUserById(otherId);
                return user ? user.name[0].toUpperCase() : '?';
            }
            return '?';
        }
        return 'G';
    }

    getChatColor(chat) {
        const colors = ['orange', 'green', 'purple', 'red', 'pink', 'teal', 'gold'];
        if (chat.type === 'private') {
            const members = this.getChatMembers(chat.id);
            const otherId = members.find(id => id !== this.currentUser?.id);
            if (otherId) {
                const user = this.findUserById(otherId);
                if (user) {
                    return colors[(user.name?.length || 0) % colors.length];
                }
            }
            return 'orange';
        }
        return 'green';
    }

    isUserStar(chat) {
        if (chat.type === 'private') {
            const members = this.getChatMembers(chat.id);
            const otherId = members.find(id => id !== this.currentUser?.id);
            if (otherId) {
                const user = this.findUserById(otherId);
                return user ? user.is_star : false;
            }
            return false;
        }
        return false;
    }

    getLastMessage(chatId) {
        const msgs = this.getChatMessages(chatId);
        return msgs.length ? msgs[msgs.length - 1] : null;
    }

    createPrivateChat(userId) {
        const userChats = this._data.members
            .filter(m => m.user_id === this.currentUser.id || m.user_id === userId)
            .map(m => m.chat_id);

        for (const chatId of userChats) {
            const members = this.getChatMembers(chatId);
            if (members.includes(this.currentUser.id) && members.includes(userId)) {
                const chat = this.findChat(chatId);
                if (chat && chat.type === 'private') {
                    return chatId;
                }
            }
        }

        const chatId = this.generateId();
        this._data.chats.push({
            id: chatId,
            name: null,
            type: 'private',
            created_at: new Date().toISOString()
        });

        this._data.members.push(
            { chat_id: chatId, user_id: this.currentUser.id, joined_at: new Date().toISOString() },
            { chat_id: chatId, user_id: userId, joined_at: new Date().toISOString() }
        );

        this.save();
        return chatId;
    }

    addMessage(chatId, text) {
        const msg = {
            id: this.generateId(),
            chat_id: chatId,
            user_id: this.currentUser.id,
            text: text.trim(),
            created_at: new Date().toISOString()
        };
        this._data.messages.push(msg);
        this.save();
        return msg;
    }

    clearChat(chatId) {
        this._data.messages = this._data.messages.filter(m => m.chat_id !== chatId);
        this.save();
    }

    setVerificationCode(email, code) {
        this._data.verificationCodes[email] = {
            code: code,
            expires: Date.now() + 5 * 60 * 1000,
            attempts: 0
        };
        this.save();
    }

    getVerificationCode(email) {
        return this._data.verificationCodes[email];
    }

    removeVerificationCode(email) {
        delete this._data.verificationCodes[email];
        this.save();
    }

    login(user) {
        this.currentUser = user;
        user.online = true;
        user.last_seen = new Date().toISOString();
        this.save();
        localStorage.setItem('ember_session', JSON.stringify({ id: user.id }));
    }

    logout() {
        if (this.currentUser) {
            const user = this.findUserById(this.currentUser.id);
            if (user) {
                user.online = false;
                user.last_seen = new Date().toISOString();
                this.save();
            }
        }
        this.currentUser = null;
        localStorage.removeItem('ember_session');
    }

    checkSession() {
        const session = localStorage.getItem('ember_session');
        if (session) {
            try {
                const { id } = JSON.parse(session);
                const user = this.findUserById(id);
                if (user) {
                    this.currentUser = user;
                    user.online = true;
                    user.last_seen = new Date().toISOString();
                    this.save();
                    return true;
                }
            } catch (e) {}
        }
        return false;
    }
}

// ============================================================
// 3. КЛАСС UI
// ============================================================
class UI {
    constructor(db) {
        this.db = db;
        this.toastContainer = null;
        this._initToastContainer();
    }

    _initToastContainer() {
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        this.toastContainer = container;
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        this.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    showVerificationForm(email) {
        const old = document.getElementById('verificationModal');
        if (old) old.remove();

        const overlay = document.createElement('div');
        overlay.id = 'verificationModal';
        overlay.className = 'modal-overlay';
        overlay.style.display = 'flex';
        overlay.style.zIndex = '999999';

        overlay.innerHTML = `
            <div class="modal" style="max-width: 400px;">
                <div class="modal-header">
                    <div class="modal-title">
                        <span class="modal-icon">🔑</span>
                        Verification Code
                    </div>
                    <button class="modal-close" id="verifyClose">✕</button>
                </div>

                <div class="modal-body">
                    <p class="modal-text">
                        Enter the 6-digit code sent to<br>
                        <strong id="verifyEmailDisplay">${email}</strong>
                    </p>

                    <div class="code-inputs">
                        <input type="text" inputmode="numeric" pattern="[0-9]*" 
                               class="code-input" id="v1" maxlength="1" autocomplete="one-time-code" autofocus>
                        <input type="text" inputmode="numeric" pattern="[0-9]*" 
                               class="code-input" id="v2" maxlength="1" autocomplete="one-time-code">
                        <input type="text" inputmode="numeric" pattern="[0-9]*" 
                               class="code-input" id="v3" maxlength="1" autocomplete="one-time-code">
                        <input type="text" inputmode="numeric" pattern="[0-9]*" 
                               class="code-input" id="v4" maxlength="1" autocomplete="one-time-code">
                        <input type="text" inputmode="numeric" pattern="[0-9]*" 
                               class="code-input" id="v5" maxlength="1" autocomplete="one-time-code">
                        <input type="text" inputmode="numeric" pattern="[0-9]*" 
                               class="code-input" id="v6" maxlength="1" autocomplete="one-time-code">
                    </div>

                    <div id="verifyError" style="
                        color: var(--danger);
                        font-size: 13px;
                        text-align: center;
                        min-height: 24px;
                        margin-bottom: 16px;
                        font-weight: 500;
                    "></div>

                    <button id="verifyBtn" class="primary-button" style="width: 100%;">
                        <span>Verify</span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                    </button>

                    <div style="text-align: center; margin-top: 14px;">
                        <button id="resendBtn" style="
                            color: var(--accent);
                            font-size: 14px;
                            background: none;
                            border: none;
                            cursor: pointer;
                            transition: var(--transition);
                            padding: 6px 16px;
                            border-radius: 8px;
                            font-weight: 500;
                        ">Resend Code</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const inputs = ['v1','v2','v3','v4','v5','v6'].map(id => document.getElementById(id));
        
        inputs.forEach((input, index) => {
            input.addEventListener('input', (e) => {
                const error = document.getElementById('verifyError');
                if (error) error.textContent = '';
                
                e.target.value = e.target.value.replace(/\D/g, '');
                
                if (e.target.value.length === 1 && index < 5) {
                    inputs[index + 1].focus();
                }
            });

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Backspace' && !e.target.value && index > 0) {
                    inputs[index - 1].focus();
                }
                if (e.key === 'Enter') {
                    document.getElementById('verifyBtn').click();
                }
            });

            input.addEventListener('focus', (e) => {
                e.target.select();
            });

            input.addEventListener('paste', (e) => {
                e.preventDefault();
                const paste = (e.clipboardData || window.clipboardData).getData('text');
                const digits = paste.replace(/\D/g, '').slice(0, 6);
                digits.split('').forEach((d, i) => {
                    if (inputs[i]) inputs[i].value = d;
                });
                const nextIdx = Math.min(digits.length, 5);
                if (inputs[nextIdx]) inputs[nextIdx].focus();
            });
        });

        document.getElementById('verifyClose').addEventListener('click', () => {
            overlay.remove();
        });

        document.getElementById('verifyBtn').addEventListener('click', () => {
            const code = inputs.map(inp => inp.value).join('');
            const error = document.getElementById('verifyError');
            
            if (code.length < 6) {
                error.textContent = 'Please enter all 6 digits';
                return;
            }
            this._verifyCode(email, code, overlay);
        });

        document.getElementById('resendBtn').addEventListener('click', async () => {
            const newCode = this._generateCode();
            const sent = await this._sendVerificationEmail(email, newCode);
            if (sent) {
                this.db.setVerificationCode(email, newCode);
                const error = document.getElementById('verifyError');
                error.style.color = 'var(--success)';
                error.textContent = 'New code sent!';
                setTimeout(() => {
                    error.textContent = '';
                    error.style.color = 'var(--danger)';
                }, 3000);
                this.showToast('New code sent!', 'success');
            }
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });

        setTimeout(() => inputs[0].focus(), 200);
    }

    _verifyCode(email, code, overlay) {
        const stored = this.db.getVerificationCode(email);
        const error = document.getElementById('verifyError');
        
        if (!stored) {
            error.textContent = 'Code not found';
            return;
        }

        if (Date.now() > stored.expires) {
            error.textContent = 'Code expired';
            this.db.removeVerificationCode(email);
            return;
        }

        if (stored.attempts >= 3) {
            error.textContent = 'Too many attempts';
            return;
        }

        if (stored.code !== code) {
            stored.attempts++;
            this.db.save();
            error.textContent = `Invalid code. Attempts left: ${3 - stored.attempts}`;
            return;
        }

        this.db.removeVerificationCode(email);
        const user = this.db.findUser(email);
        if (user) {
            this.db.login(user);
            overlay.remove();
            this.showToast(`Welcome, ${user.name}!`, 'success');
            setTimeout(() => window.location.href = 'index.html', 500);
        }
    }

    _generateCode() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }

    async _sendVerificationEmail(email, code) {
        try {
            if (typeof emailjs === 'undefined') {
                await new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
                    script.onload = resolve;
                    script.onerror = reject;
                    document.head.appendChild(script);
                });
            }

            emailjs.init(CONFIG.EMAILJS.PUBLIC_KEY);

            await emailjs.send(
                CONFIG.EMAILJS.SERVICE_ID,
                CONFIG.EMAILJS.TEMPLATE_ID,
                { to_email: email, code: code }
            );

            return true;
        } catch (error) {
            console.error('Email send error:', error);
            return false;
        }
    }

    updateProfile() {
        if (!this.db.currentUser) return;
        const user = this.db.findUserById(this.db.currentUser.id);
        if (!user) return;

        const nameEl = document.getElementById('profileName');
        const usernameEl = document.getElementById('profileUsername');
        const statusEl = document.getElementById('profileStatus');
        const avatar = document.getElementById('profileAvatar');

        if (nameEl) nameEl.textContent = user.name || 'No name';
        if (usernameEl) usernameEl.textContent = user.username ? `@${user.username}` : 'No username';
        if (statusEl) statusEl.textContent = `● ${user.status || 'Online'}`;

        if (avatar) {
            if (user.avatar) {
                avatar.innerHTML = `<img src="${user.avatar}" alt="avatar"><div class="overlay">Change</div>`;
            } else {
                const letter = user.name ? user.name[0].toUpperCase() : '?';
                avatar.innerHTML = `<span id="profileAvatarText">${letter}</span><div class="overlay">Change</div>`;
            }
        }
    }

    loadChats() {
        const container = document.getElementById('chatItems');
        if (!container || !this.db.currentUser) return;

        container.innerHTML = '';

        const userChats = this.db._data.members
            .filter(m => m.user_id === this.db.currentUser.id)
            .map(m => this.db.findChat(m.chat_id))
            .filter(c => c);

        if (userChats.length === 0) {
            container.innerHTML = '<div class="empty-chat">No chats</div>';
            return;
        }

        userChats.forEach(chat => {
            const lastMsg = this.db.getLastMessage(chat.id);
            const name = this.db.getChatName(chat);
            const avatar = this.db.getChatAvatar(chat);
            const color = this.db.getChatColor(chat);
            const isStar = this.db.isUserStar(chat);
            const time = lastMsg ? new Date(lastMsg.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
            const preview = lastMsg ? (lastMsg.user_id === this.db.currentUser.id ? 'You: ' : '') + lastMsg.text : 'New chat';

            const item = document.createElement('button');
            item.className = 'chat-item';
            item.dataset.chat = chat.id;
            item.dataset.name = name;
            item.dataset.avatar = avatar;
            item.dataset.color = color;
            item.dataset.star = isStar ? 'true' : 'false';

            let avatarHtml = `<div class="avatar ${color}">${avatar}`;
            if (isStar) avatarHtml += '<span class="star">⭐</span>';
            avatarHtml += '</div>';

            item.innerHTML = `
                ${avatarHtml}
                <div class="chat-info">
                    <div class="chat-name-line">
                        <span class="chat-name">${name}${isStar ? ' ⭐' : ''}</span>
                        <span class="chat-time">${time}</span>
                    </div>
                    <div class="chat-preview">${preview}</div>
                </div>
            `;

            item.addEventListener('click', () => this.openChat(item));
            container.appendChild(item);
        });
    }

    openChat(button) {
        const chatId = parseInt(button.dataset.chat);
        const chat = this.db.findChat(chatId);
        if (!chat) return;

        this.db.activeChat = chatId;

        const name = button.dataset.name;
        const avatar = button.dataset.avatar;
        const color = button.dataset.color;
        const isStar = button.dataset.star === 'true';

        const headerName = document.getElementById('headerName');
        const headerStatus = document.getElementById('headerStatus');
        const headerAvatar = document.getElementById('headerAvatar');

        if (headerName) headerName.innerHTML = name + (isStar ? ' ⭐' : '');
        if (headerStatus) headerStatus.textContent = '● Online';
        if (headerAvatar) {
            headerAvatar.className = `avatar ${color}`;
            headerAvatar.textContent = avatar;
            if (isStar) {
                const star = document.createElement('span');
                star.className = 'star';
                star.textContent = '⭐';
                headerAvatar.appendChild(star);
            }
        }

        document.querySelectorAll('.chat-item').forEach(b => b.classList.remove('active'));
        button.classList.add('active');

        document.getElementById('app').classList.add('chat-open');
        document.getElementById('messageInput').disabled = false;
        document.getElementById('sendBtn').disabled = false;

        this.renderMessages(chatId);
        document.getElementById('messageInput').focus();
    }

    renderMessages(chatId) {
        const container = document.getElementById('messages');
        const msgs = this.db.getChatMessages(chatId);

        if (msgs.length === 0) {
            container.innerHTML = '<div class="empty-chat">No messages</div>';
            return;
        }

        container.innerHTML = '';

        msgs.forEach(msg => {
            const user = this.db.findUserById(msg.user_id);
            const isOwn = msg.user_id === this.db.currentUser.id;

            const row = document.createElement('div');
            row.className = `message-row${isOwn ? ' own' : ''}`;

            const avatar = document.createElement('div');
            avatar.className = 'avatar';
            if (user) {
                avatar.textContent = user.name ? user.name[0].toUpperCase() : '?';
                if (!isOwn) {
                    const colors = ['orange', 'green', 'purple', 'red', 'pink', 'teal', 'gold'];
                    avatar.className = `avatar ${colors[(user.name?.length || 0) % colors.length]}`;
                    if (user.is_star) {
                        const star = document.createElement('span');
                        star.className = 'star';
                        star.textContent = '⭐';
                        avatar.appendChild(star);
                    }
                } else {
                    avatar.style.background = 'var(--accent)';
                }
            }

            const wrapper = document.createElement('div');
            wrapper.className = 'message-wrapper';

            if (!isOwn && user) {
                const sender = document.createElement('div');
                sender.className = 'message-sender';
                sender.innerHTML = user.name + (user.is_star ? ' ⭐' : '');
                wrapper.appendChild(sender);
            }

            const messageDiv = document.createElement('div');
            messageDiv.className = 'message';
            messageDiv.textContent = msg.text;

            const meta = document.createElement('span');
            meta.className = 'message-meta';
            const time = new Date(msg.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
            meta.textContent = `${time}`;
            messageDiv.appendChild(meta);

            wrapper.appendChild(messageDiv);

            if (isOwn) {
                row.appendChild(wrapper);
                row.appendChild(avatar);
            } else {
                row.appendChild(avatar);
                row.appendChild(wrapper);
            }

            container.appendChild(row);
        });

        container.scrollTop = container.scrollHeight;
    }

    updateNetworkStatus() {
        const statusBar = document.getElementById('statusBar');
        if (!statusBar) return;

        if (navigator.onLine) {
            statusBar.textContent = '● Online';
            statusBar.className = 'status-bar online';
        } else {
            statusBar.textContent = '● Offline';
            statusBar.className = 'status-bar offline';
        }
    }
}

// ============================================================
// 4. ИНИЦИАЛИЗАЦИЯ
// ============================================================

const db = new Database();
const ui = new UI(db);

// --- Глобальные функции ---
function searchUsers(query) {
    if (!db.currentUser) return;

    const results = db.findUsers(query);
    const container = document.getElementById('findResults');

    if (results.length === 0) {
        container.innerHTML = '<div style="color:var(--muted);font-size:13px;padding:8px;">Users not found</div>';
        return;
    }

    let html = '';
    results.forEach(user => {
        html += `
            <div class="find-result-item" data-user="${user.id}">
                <div>
                    <div class="name">${user.name}${user.is_star ? ' ⭐' : ''}</div>
                    <div class="username">${user.username ? '@' + user.username : 'No username'}</div>
                </div>
                <button class="action" data-user="${user.id}">Message</button>
            </div>
        `;
    });

    container.innerHTML = html;

    container.querySelectorAll('.find-result-item').forEach(item => {
        item.addEventListener('click', () => {
            const userId = parseInt(item.dataset.user);
            const chatId = db.createPrivateChat(userId);
            ui.loadChats();
            ui.showToast('Chat created!', 'success');

            const btn = document.querySelector(`.chat-item[data-chat="${chatId}"]`);
            if (btn) ui.openChat(btn);
            document.getElementById('findResults').innerHTML = '';
            document.getElementById('searchInput').value = '';
        });
    });
}

function sendMessage(text) {
    if (!text.trim() || !db.activeChat) return false;

    db.addMessage(db.activeChat, text);
    ui.renderMessages(db.activeChat);
    ui.loadChats();
    return true;
}

function logout() {
    db.logout();
    window.location.href = 'login.html';
}

function clearChat() {
    if (!db.activeChat) {
        ui.showToast('Select a chat first', 'error');
        return;
    }

    if (confirm('Clear all messages in this chat?')) {
        db.clearChat(db.activeChat);
        ui.renderMessages(db.activeChat);
        ui.loadChats();
        ui.showToast('Chat cleared', 'success');
    }
}

async function requestLoginCode(email) {
    const user = db.findUser(email);
    if (!user) {
        ui.showToast('User not found', 'error');
        return false;
    }

    const code = ui._generateCode();
    const sent = await ui._sendVerificationEmail(email, code);

    if (!sent) {
        ui.showToast('Failed to send code', 'error');
        return false;
    }

    db.setVerificationCode(email, code);
    ui.showVerificationForm(email);
    return true;
}

function registerUser(name, email, username) {
    if (db.findUser(email)) {
        ui.showToast('Email already registered', 'error');
        return false;
    }

    if (username && db.findUserByUsername(username)) {
        ui.showToast('Username already taken', 'error');
        return false;
    }

    const user = {
        id: db.generateId(),
        email: email,
        username: username || null,
        name: name,
        avatar: null,
        status: 'Online',
        is_star: false,
        online: true,
        last_seen: new Date().toISOString(),
        created_at: new Date().toISOString()
    };

    db._data.users.push(user);
    db.save();
    ui.showToast('Account created! Please login.', 'success');
    return true;
}

// ============================================================
// 5. ОБРАБОТЧИКИ СОБЫТИЙ
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;

    if (path.includes('login.html')) {
        const form = document.getElementById('loginForm');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const email = document.getElementById('loginEmail').value.trim();
                const error = document.getElementById('loginError');

                if (!email || !email.includes('@')) {
                    error.textContent = 'Please enter a valid email';
                    return;
                }

                error.textContent = '';
                await requestLoginCode(email);
            });
        }

        if (db.checkSession()) {
            window.location.href = 'index.html';
        }
        ui.updateNetworkStatus();
        return;
    }

    if (path.includes('register.html')) {
        const form = document.getElementById('registerForm');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const name = document.getElementById('regName').value.trim();
                const email = document.getElementById('regEmail').value.trim();
                const username = document.getElementById('regUsername').value.trim() || null;
                const error = document.getElementById('registerError');

                if (!name || !email) {
                    error.textContent = 'Please fill in all fields';
                    return;
                }

                if (!email.includes('@')) {
                    error.textContent = 'Please enter a valid email';
                    return;
                }

                error.textContent = '';

                if (registerUser(name, email, username)) {
                    setTimeout(() => window.location.href = 'login.html', 1500);
                }
            });
        }

        if (db.checkSession()) {
            window.location.href = 'index.html';
        }
        ui.updateNetworkStatus();
        return;
    }

    if (document.getElementById('app')) {
        if (!db.checkSession()) {
            window.location.href = 'login.html';
            return;
        }

        ui.loadChats();
        ui.updateProfile();
        ui.updateNetworkStatus();

        document.getElementById('logoutBtn').addEventListener('click', logout);

        document.getElementById('settingsBtn').addEventListener('click', () => {
            ui.updateProfile();
            document.getElementById('settingsModal').classList.add('active');
        });

        document.getElementById('settingsClose').addEventListener('click', () => {
            document.getElementById('settingsModal').classList.remove('active');
        });

        document.getElementById('settingsModal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) {
                document.getElementById('settingsModal').classList.remove('active');
            }
        });

        document.getElementById('backBtn').addEventListener('click', () => {
            document.getElementById('app').classList.remove('chat-open');
            db.activeChat = null;
        });

        document.getElementById('searchBtn').addEventListener('click', () => {
            const query = document.getElementById('searchInput').value.trim();
            if (query) searchUsers(query);
        });

        document.getElementById('searchInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                document.getElementById('searchBtn').click();
            }
        });

        document.getElementById('searchInput').addEventListener('input', () => {
            if (!document.getElementById('searchInput').value.trim()) {
                document.getElementById('findResults').innerHTML = '';
            }
        });

        document.getElementById('composer').addEventListener('submit', (e) => {
            e.preventDefault();
            const input = document.getElementById('messageInput');
            if (sendMessage(input.value)) {
                input.value = '';
                input.style.height = '40px';
            }
        });

        document.getElementById('messageInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                document.getElementById('composer').requestSubmit();
            }
        });

        document.getElementById('messageInput').addEventListener('input', () => {
            const el = document.getElementById('messageInput');
            el.style.height = '40px';
            el.style.height = Math.min(el.scrollHeight, 120) + 'px';
        });

        document.getElementById('profileAvatar').addEventListener('click', () => {
            document.getElementById('avatarInput').click();
        });

        document.getElementById('avatarInput').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const user = db.findUserById(db.currentUser.id);
                if (user) {
                    user.avatar = event.target.result;
                    db.save();
                    ui.updateProfile();
                    ui.showToast('Avatar updated!', 'success');
                }
            };
            reader.readAsDataURL(file);
        });

        document.getElementById('saveName').addEventListener('click', () => {
            const newName = document.getElementById('editName').value.trim();
            if (!newName) {
                ui.showToast('Enter a name', 'error');
                return;
            }
            const user = db.findUserById(db.currentUser.id);
            if (user) {
                user.name = newName;
                db.save();
                ui.updateProfile();
                ui.loadChats();
                ui.showToast('Name updated!', 'success');
                document.getElementById('editName').value = '';
            }
        });

        document.getElementById('saveUsername').addEventListener('click', () => {
            const newUsername = document.getElementById('editUsername').value.trim() || null;
            const user = db.findUserById(db.currentUser.id);
            if (!user) return;

            if (newUsername && db.findUserByUsername(newUsername) && db.findUserByUsername(newUsername).id !== user.id) {
                ui.showToast('Username already taken', 'error');
                return;
            }

            user.username = newUsername;
            db.save();
            ui.updateProfile();
            ui.showToast('Username updated!', 'success');
            document.getElementById('editUsername').value = '';
        });

        document.getElementById('saveStatus').addEventListener('click', () => {
            const newStatus = document.getElementById('editStatus').value.trim();
            if (!newStatus) {
                ui.showToast('Enter a status', 'error');
                return;
            }
            const user = db.findUserById(db.currentUser.id);
            if (user) {
                user.status = newStatus;
                db.save();
                ui.updateProfile();
                ui.showToast('Status updated!', 'success');
                document.getElementById('editStatus').value = '';
            }
        });

        document.getElementById('notifToggle').addEventListener('click', function() {
            this.classList.toggle('active');
            ui.showToast(this.classList.contains('active') ? 'Notifications on' : 'Notifications off', 'info');
        });

        document.getElementById('clearDataBtn').addEventListener('click', () => {
            if (confirm('Delete all data? This cannot be undone!')) {
                localStorage.clear();
                ui.showToast('All data cleared', 'success');
                setTimeout(() => location.reload(), 1000);
            }
        });

        document.getElementById('clearBtn').addEventListener('click', clearChat);

        window.addEventListener('online', () => {
            ui.updateNetworkStatus();
            ui.showToast('Connection restored', 'success');
        });

        window.addEventListener('offline', () => {
            ui.updateNetworkStatus();
            ui.showToast('Connection lost', 'error');
        });
    }
});

console.log('Ember Messenger v3.0 loaded');
