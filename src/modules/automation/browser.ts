import { chromium, Browser, Page, BrowserContext } from 'playwright';
import { CONFIG } from '../../config';

export async function createBrowser(): Promise<Browser> {
    const isDocker = process.env.DOCKER === 'true';

    return chromium.launch({
        headless: false,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-web-security',
            '--disable-features=IsolateOrigins,site-per-process',
            '--ignore-certificate-errors'
        ]
    });
}

export async function createContext(browser: Browser): Promise<BrowserContext> {
    return browser.newContext({
        viewport: CONFIG.viewport,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
}

export async function createPage(context: BrowserContext): Promise<Page> {
    return context.newPage();
}

export async function navigateToGame(page: Page): Promise<void> {
    await page.goto(CONFIG.gameUrl, { waitUntil: 'load', timeout: 60000 });
    console.log('Page loaded, waiting for resources...');
    await page.waitForTimeout(CONFIG.loadWait);
}
