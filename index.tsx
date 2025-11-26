import definePlugin, { OptionType, PluginNative } from '@utils/types';
import { showNotification } from "@api/Notifications";
import { definePluginSettings } from '@api/Settings';

const Native = VencordNative.pluginHelpers.wakatime as PluginNative<typeof import("./native")>;

const PLUGIN_VERSION = '0.0.2';
const HEARTBEAT_INTERVAL = 120000; // 2 minutes
let lastHeartbeatAt = 0;
let clickListener: ((this: Document, ev: Event) => void) | null = null;

const settings = definePluginSettings({
    apiKey: {
        type: OptionType.STRING,
        description: 'Your WakaTime API Key (get it from https://wakatime.com/api-key)',
        default: '',
        isValid: (e: string) => {
            if (e === '') return true; // Allow empty for later setup
            return true;
        },
    },
    apiUrl: {
        type: OptionType.STRING,
        description: 'WakaTime API URL (default: https://api.wakatime.com/api)',
        default: 'https://api.wakatime.com/api',
    },
    debug: {
        type: OptionType.BOOLEAN,
        description: 'Enable debug mode',
        default: false,
    },
    machineName: {
        type: OptionType.STRING,
        description: 'Machine name for identification',
        default: 'Vencord User',
    },
});

function enoughTimePassed(): boolean {
    return lastHeartbeatAt + HEARTBEAT_INTERVAL < Date.now();
}

function debugLog(message: string): void {
    if (settings.store.debug) {
        console.log(`[WakaTime] ${message}`);
    }
}

async function sendHeartbeat(time: number): Promise<void> {
    const apiKey = settings.store.apiKey?.trim();
    
    if (!apiKey) {
        debugLog('No API key configured');
        showNotification({
            title: "WakaTime",
            body: "WakaTime API key is not configured. Please set it in the plugin settings.",
            color: "var(--red-360)",
        });
        return;
    }

    if (!enoughTimePassed()) {
        return;
    }

    lastHeartbeatAt = time;
    debugLog('Sending heartbeat to WakaTime API...');

    try {
        const apiUrl = settings.store.apiUrl?.trim() || 'https://api.wakatime.com/api';
        const fullUrl = `${apiUrl}/v1/users/current/heartbeats?api_key=${encodeURIComponent(apiKey)}`;
        
        const body = JSON.stringify({
            time: time / 1000,
            entity: 'Discord',
            type: 'app',
            project: 'Discord',
            plugin: `vencord/${PLUGIN_VERSION} discord-wakatime/${PLUGIN_VERSION}`,
            language: 'Discord',
            category: 'chat',
        });

        const machineName = settings.store.machineName?.trim();
        
        debugLog(`Sending to ${fullUrl}`);

        const response = await Native.sendHeartbeat(
            fullUrl,
            apiKey,
            machineName || null,
            settings.store.debug,
            body
        );

        if (response.status >= 200 && response.status < 300) {
            debugLog(`Heartbeat sent successfully (${response.status})`);
        } else {
            console.warn(`WakaTime API Error ${response.status}: ${response.data}`);
        }
    } catch (error) {
        debugLog(`Error sending heartbeat: ${error instanceof Error ? error.message : String(error)}`);
        console.error(`[WakaTime] Error sending heartbeat:`, error);
    }
}

async function handleAction(): Promise<void> {
    const time = Date.now();
    if (!enoughTimePassed()) return;
    await sendHeartbeat(time);
}

export default definePlugin({
    name: 'wakatime',
    description: 'WakaTime plugin for productivity tracking in Discord',
    authors: [
        {
            id: 66666666666666666666n,
            name: 'LoneDev',
        },
    ],
    settings,
    
    start() {
        debugLog(`WakaTime plugin v${PLUGIN_VERSION} initialized`);
        
        clickListener = () => {
            handleAction();
        };
        if (clickListener) {
            document.addEventListener('click', clickListener);
        }
        
        debugLog('Click listener attached');
    },

    stop() {
        debugLog('WakaTime plugin unloading');
        
        if (clickListener !== null) {
            document.removeEventListener('click', clickListener);
            clickListener = null;
        }
        
        debugLog('Click listener detached');
    },
});