// Адаптивная вёрстка: на телефоне содержимое во всю ширину, на планшете и в горизонтальном
// положении — аккуратная колонка по центру. Учитывает вырезы экрана (insets) слева и справа.
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Максимальная ширина колонки с карточками, dp. */
export const CONTENT_MAX = 640;
/** Максимальная ширина нижних панелей (sheet) и таб-бара. */
export const SHEET_MAX = 600;

export function useLayout(pad = 20) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const avail = width - insets.left - insets.right;
  const extra = Math.max(0, (avail - CONTENT_MAX - pad * 2) / 2);
  return {
    width, height,
    landscape: width > height,
    /** Отступы колонки слева/справа (уже с учётом pad и вырезов). */
    padL: insets.left + extra + pad,
    padR: insets.right + extra + pad,
    /** Дополнительный отступ сбоку для элементов, привязанных к краю колонки. */
    sideL: insets.left + extra,
    sideR: insets.right + extra,
  };
}
