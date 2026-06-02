/**
 * ShopifyCRM - Options Page Logic
 * =================================
 */

console.log('[Options] 📋 Options page loaded');

const MSG = {
    VALIDATE_CREDENTIALS: 'VALIDATE_CREDENTIALS',
    SAVE_SETTINGS: 'SAVE_SETTINGS',
    GET_SETTINGS: 'GET_SETTINGS'
};

// Elements
const form = document.getElementById('settings-form');
const storeInput = document.getElementById('store');
const clientIdInput = document.getElementById('client-id');
const clientSecretInput = document.getElementById('client-secret');
const mockupModeCheckbox = document.getElementById('mockup-mode');
const testBtn = document.getElementById('test-btn');
const statusEl = document.getElementById('status');

/**
 * Send message to background
 */
async function sendMessage(type, payload = {}) {
    console.log(`[Options] 📤 Sending message: ${type}`, payload);
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ type, payload, timestamp: Date.now() }, (response) => {
            if (chrome.runtime.lastError) {
                console.error(`[Options] ❌ Message error:`, chrome.runtime.lastError.message);
                reject(new Error(chrome.runtime.lastError.message));
            } else if (response?.error) {
                console.error(`[Options] ❌ Response error:`, response.error);
                reject(new Error(response.error));
            } else {
                console.log(`[Options] ✅ Response received:`, response);
                resolve(response);
            }
        });
    });
}

/**
 * Show status message
 */
function showStatus(message, type = 'info') {
    statusEl.textContent = message;
    statusEl.className = `status status-${type}`;
    statusEl.style.display = 'block';

    if (type === 'success') {
        setTimeout(() => {
            statusEl.style.display = 'none';
        }, 3000);
    }
}

/**
 * Load saved settings
 */
async function loadSettings() {
    console.log('[Options] 🔄 Loading saved settings...');
    try {
        const response = await sendMessage(MSG.GET_SETTINGS);
        const settings = response.data || {};
        console.log('[Options] 📥 Settings loaded:', {
            store: settings.store || '(none)',
            hasCredentials: settings.hasCredentials
        });

        if (settings.store) {
            storeInput.value = settings.store;
            console.log('[Options] ✅ Store field populated:', settings.store);
        }

        if (settings.clientId && settings.hasSecret) {
            clientIdInput.value = settings.clientId || '';
            clientSecretInput.placeholder = '••••••••••••••••• (configurato)';
            console.log('[Options] ✅ Credentials already configured');
        } else {
            console.log('[Options] ⚠️ No credentials configured yet');
        }

        // Load mockup mode setting
        if (settings.mockupMode) {
            mockupModeCheckbox.checked = true;
            console.log('[Options] 🎭 Mockup mode is ENABLED');
        }
    } catch (error) {
        console.error('[Options] ❌ Error loading settings:', error);
    }
}

/**
 * Test connection
 */
async function testConnection() {
    console.log('[Options] 🔗 Test connection clicked');
    const store = storeInput.value.trim();
    const clientId = clientIdInput.value.trim();
    const clientSecret = clientSecretInput.value.trim();

    if (!store || (!clientId || !clientSecret)) {
        showStatus('Inserisci lo store e le credenziali (Client ID + Secret)', 'error');
        return;
    }

    testBtn.disabled = true;
    testBtn.textContent = '⏳ Testing...';
    showStatus('Verifica connessione...', 'info');
    console.log('[Options] 🔄 Sending validation request to service worker...');

    try {
        const response = await sendMessage(MSG.VALIDATE_CREDENTIALS, { store, clientId, clientSecret });
        const isValidResult = response.data || response;

        if (isValidResult) {
            console.log('[Options] ✅ Connection test SUCCESSFUL');

            const savePayload = { store, clientId, clientSecret };

            // If OAuth gave us a new token, use it
            if (isValidResult.token) {
                savePayload.token = isValidResult.token;
            }

            try {
                await sendMessage(MSG.SAVE_SETTINGS, savePayload);
                showStatus('✅ Connessione riuscita e credenziali salvate!', 'success');

                // Update placeholders
                clientSecretInput.value = '';
                clientSecretInput.placeholder = '••••••••••••••••• (configurato)';
            } catch (saveError) {
                showStatus('✅ Connessione OK ma salvataggio fallito', 'error');
            }
        } else {
            console.error('[Options] ❌ Connection test FAILED - invalid credentials');
            showStatus('❌ Credenziali non valide', 'error');
        }
    } catch (error) {
        console.error('[Options] ❌ Connection test ERROR:', error);
        showStatus(`❌ Errore: ${error.message}`, 'error');
    } finally {
        testBtn.disabled = false;
        testBtn.textContent = '🔗 Testa Connessione';
    }
}

/**
 * Save settings
 */
async function saveSettings(e) {
    e.preventDefault();
    console.log('[Options] 💾 Save button clicked');

    const store = storeInput.value.trim();
    const clientId = clientIdInput.value.trim();
    const clientSecret = clientSecretInput.value.trim();

    if (!store) {
        showStatus('Inserisci lo store Shopify', 'error');
        return;
    }

    const payload = { store, clientId, clientSecret, mockupMode: mockupModeCheckbox.checked };

    showStatus('Salvataggio...', 'info');
    console.log('[Options] 🔄 Sending save request to service worker...');

    try {
        const result = await sendMessage(MSG.SAVE_SETTINGS, payload);
        console.log('[Options] ✅ SAVE SUCCESSFUL! Response:', result);
        showStatus('✅ Salvato con successo!', 'success');

        // Update placeholder
        if (clientSecret) {
            clientSecretInput.value = '';
            clientSecretInput.placeholder = '••••••••••••••••• (configurato)';
        }
    } catch (error) {
        console.error('[Options] ❌ SAVE FAILED:', error);
        showStatus(`❌ Errore: ${error.message}`, 'error');
    }
}

// Event listeners
testBtn.addEventListener('click', testConnection);
form.addEventListener('submit', saveSettings);

// Mockup mode toggle - save immediately on change
mockupModeCheckbox.addEventListener('change', async () => {
    const isEnabled = mockupModeCheckbox.checked;
    console.log(`[Options] 🎭 Mockup mode toggled: ${isEnabled ? 'ON' : 'OFF'}`);

    try {
        await sendMessage(MSG.SAVE_SETTINGS, { mockupMode: isEnabled });
        showStatus(isEnabled
            ? '🎭 Modalità Mockup attivata! Ricarica WhatsApp per vedere i dati demo.'
            : '✅ Modalità Mockup disattivata',
            'success'
        );
    } catch (error) {
        console.error('[Options] ❌ Failed to save mockup mode:', error);
        showStatus('❌ Errore nel salvare la modalità mockup', 'error');
        // Revert checkbox
        mockupModeCheckbox.checked = !isEnabled;
    }
});

// Load settings on page load
console.log('[Options] 🚀 Initializing options page...');
loadSettings();
