// Настройки обратной связи.

/** Почта разработчика — контакты в «О приложении». */
export const FEEDBACK_EMAIL = 'varcabafrancisek@gmail.com';

/**
 * Анонимный счётчик «Хочу ИИ-рекомендации» (Abacus, бесплатный сервис счётчиков без регистрации).
 * Нажатие = +1 к счётчику своего языка: want-ai-ru / want-ai-en / want-ai-zh. Никаких данных, кроме самого +1.
 * Посмотреть: https://abacus.jasoncameron.dev/get/anatasia-weight/want-ai-ru (или tools/ai-interest.html).
 * Счётчик живёт 6 месяцев с последнего обращения (просмотр через /get тоже продлевает).
 */
export const ABACUS_URL = 'https://abacus.jasoncameron.dev';
export const ABACUS_NAMESPACE = 'anatasia-weight';
export const wantAiKey = (lang: string) => `want-ai-${lang}`;
