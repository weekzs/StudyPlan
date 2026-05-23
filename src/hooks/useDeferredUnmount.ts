import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 给浮层（抽屉、弹窗）做"退场动画后再卸载"的小钩子。
 *
 * 用法：
 *   const overlay = useDeferredUnmount(rawSelected, 220);
 *   {overlay.shouldRender ? <Drawer isClosing={overlay.isClosing} onClose={overlay.startClosing} ... /> : null}
 *
 * `value` 是外部受控的"目标值"。当外部置 null/undefined 时，
 * 不会立即卸载内容，而是先标记 `isClosing = true`，等过了 `delayMs` 再隐藏。
 */
export function useDeferredUnmount<T>(value: T | null, delayMs = 220) {
  const [shouldRender, setShouldRender] = useState<T | null>(value);
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (value !== null && value !== undefined) {
      // 打开
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsClosing(false);
      setShouldRender(value);
    } else if (shouldRender !== null) {
      // 关闭：先动画
      setIsClosing(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setShouldRender(null);
        setIsClosing(false);
        timerRef.current = null;
      }, delayMs);
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delayMs]);

  // 主动触发关闭（也走动画）
  const startClosing = useCallback(() => {
    if (shouldRender === null) return;
    setIsClosing(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setShouldRender(null);
      setIsClosing(false);
      timerRef.current = null;
    }, delayMs);
  }, [shouldRender, delayMs]);

  return { shouldRender, isClosing, startClosing };
}
