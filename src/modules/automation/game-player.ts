import { Page } from 'playwright';
import { CONFIG } from '../../config';

async function clickCanvas(page: Page, x: number, y: number): Promise<void> {
    const canvas = await page.$('canvas');
    if (!canvas) return;

    const box = await canvas.boundingBox();
    if (!box) return;

    await page.mouse.click(box.x + x, box.y + y);
}

export async function dismissIntro(page: Page): Promise<void> {
    console.log('Waiting for intro screen...');
    await page.waitForTimeout(4000);

    console.log('Clicking CONTINUE button (590, 722)...');
    await clickCanvas(page, 590, 722);
    await page.waitForTimeout(2000);

    await clickCanvas(page, 590, 722);
    await page.waitForTimeout(1500);
}

export async function clickSpin(page: Page): Promise<void> {
    await clickCanvas(page, 1072, 831);
}

export async function autoPlay(
    page: Page,
    spins: number,
    onSpin?: () => void
): Promise<void> {
    await dismissIntro(page);

    for (let i = 0; i < spins; i++) {
        console.log(`Spin ${i + 1}/${spins}`);
        await clickSpin(page);
        onSpin?.();
        await page.waitForTimeout(CONFIG.spinDelay);
    }
}
