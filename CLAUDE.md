# Проект: Трекер веса от Anatasia

Стек: React Native / Expo SDK 58, TypeScript. Перед правкой Expo-API сверяйтесь с версионной документацией (см. AGENTS.md).

При любой работе над дизайном экранов следовать правилам из `design_handoff/skills/mobile-design-rules.md` (навыки ceorkm/mobile-app-ui-design и wshobson/agents mobile-ios-design).

Визуальный стиль: premium iOS health 2026, насыщенный зелёный, glassmorphism (стеклянные карточки rgba(255,255,255,0.10), blur 22px, радиус 24px), белый текст с уровнями прозрачности 100/72/50%.

Дизайн-референс и спецификация: `design_handoff/README.md` и `design_handoff/design/Плавно.dc.html`.

Правила кода:
- Токены — только из `src/theme.ts`; терракотовые цвета Organic не использовать.
- Формулы — в `src/logic.ts` (перенесены из класса `Component` прототипа), UI их не дублирует.
- Стекло — компоненты `Glass` / `GlassFill` из `src/ui.tsx` (на Android blur идёт через `BlurTargetCtx`).
- Основной текст — системный шрифт (в Figtree нет кириллицы); заголовки и цифры — Unbounded, цифры всегда `tabular-nums`.
- Цели нажатия не меньше 44×44.
- Проверка перед сдачей: `npx tsc --noEmit`.
