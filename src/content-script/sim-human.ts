/** 人类行为模拟：随机延迟、分段滚动 */

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 生成 [min, max] 之间的随机毫秒数
 */
export function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 模拟人类逐段滚动（分 10 微步，每步间歇 50-120ms）
 */
export async function humanLikeScroll(stepPx: number): Promise<void> {
  const currentY = window.scrollY;
  const targetY = currentY + stepPx + randomBetween(-100, 100);
  const steps = 10;
  const delta = (targetY - currentY) / steps;

  for (let i = 0; i < steps; i++) {
    window.scrollBy(0, delta);
    await sleep(randomBetween(50, 120));
  }
}

/**
 * 重试回滚：向上滚一段，模拟人往回翻再往下看
 */
export async function retryScroll(): Promise<void> {
  window.scrollBy(0, -300);
  await sleep(randomBetween(1500, 3000));
  window.scrollBy(0, 500 + randomBetween(0, 300));
}
