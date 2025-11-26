import { IpcMainInvokeEvent } from "electron";
import { request } from "https";
import { request as httpRequest } from "http";
import { URL } from "url";

export async function sendHeartbeat(
    _: IpcMainInvokeEvent,
    apiUrl: string,
    apiKey: string,
    machineName: string | null,
    debug: boolean,
    body: string
): Promise<{ status: number; data: string }> {
    try {
        const parsedUrl = new URL(apiUrl);
        const isHttps = parsedUrl.protocol === 'https:';
        const client = isHttps ? request : httpRequest;

        return new Promise((resolve, reject) => {
            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port || (isHttps ? 443 : 80),
                path: parsedUrl.pathname + parsedUrl.search,
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(body),
                    'User-Agent': 'discord-wakatime/0.0.2',
                },
            };

            if (machineName) {
                options.headers['X-Machine-Name'] = machineName;
            }

            if (debug) {
                console.log(`[WakaTime Native] Sending request to ${apiUrl}`);
                console.log(`[WakaTime Native] Headers:`, options.headers);
            }

            const req = client(options, (res: any) => {
                let data = '';

                res.on('data', (chunk: Buffer) => {
                    data += chunk;
                });

                res.on('end', () => {
                    if (debug) {
                        console.log(`[WakaTime Native] Response status: ${res.statusCode}`);
                    }
                    resolve({ status: res.statusCode, data });
                });
            });

            req.on('error', (error: Error) => {
                if (debug) {
                    console.error(`[WakaTime Native] Request error:`, error);
                }
                reject(error);
            });

            req.write(body);
            req.end();
        });
    } catch (error) {
        if (debug) {
            console.error(`[WakaTime Native] Error:`, error);
        }
        throw error;
    }
}
