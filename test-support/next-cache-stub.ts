// Stub next/cache: revalidatePath() không làm gì; unstable_cache()
// trả lại đúng hàm (không cache giữa các lần gọi trong test).
export function revalidatePath(): void {}

export function unstable_cache<T extends (...args: never[]) => unknown>(fn: T): T {
  return fn;
}
