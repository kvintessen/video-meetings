import type { ReactNode } from 'react';
import { ThemeSwitch } from './theme-switch';
import { CheckIcon, VideoIcon } from './icons';

const HIGHLIGHTS = [
  'HD-видео и звук прямо в браузере',
  'Комната по ссылке — без установки приложений',
  'Один аккаунт для всех устройств',
];

/**
 * Общая обвязка страниц входа и регистрации: декоративная левая колонка с
 * подсветкой фона и карточка с формой справа. Вынесена сюда, чтобы обе
 * страницы не дублировали одну и ту же разметку.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden p-4 sm:p-8">
      <BackgroundGlow />

      {/* Переключатель темы в потоке, а не absolute: на узких и низких экранах
          карточка накрывала его собой и он переставал нажиматься. */}
      <div className="relative flex justify-end">
        <ThemeSwitch />
      </div>

      {/* flex, а не grid: у grid с одним неявным auto-треком и
          place-content-center трек подгоняется под max-content содержимого
          карточки, а не растягивается на всю ширину контейнера — у формы
          регистрации контент чуть шире (лишнее поле, абзац об условиях), и
          карточка на /auth/register оказывалась на 5–10px шире, чем на
          /auth/login («гармошка» при переключении страниц). У flex-контейнера
          ширина 100% на дочернем элементе резолвится от его собственной
          (уже точно заданной через max-w-5xl) ширины, а не от содержимого. */}
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 items-center justify-center py-6">
        <div className="grid w-full overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl lg:grid-cols-2">
          <aside className="hidden flex-col justify-between gap-12 bg-linear-to-br from-accent to-accent-hover p-10 text-accent-foreground lg:flex">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/20">
                <VideoIcon className="size-5" />
              </span>
              <span className="text-lg font-semibold tracking-tight">
                Video Meetings
              </span>
            </div>

            <div className="flex flex-col gap-6">
              <p className="text-3xl leading-tight font-semibold tracking-tight">
                Встречи, которые
                <br />
                начинаются с одного клика
              </p>
              <ul className="flex flex-col gap-3">
                {HIGHLIGHTS.map((highlight) => (
                  <li
                    key={highlight}
                    className="flex items-start gap-3 text-sm"
                  >
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/20">
                      <CheckIcon className="size-3" />
                    </span>
                    {highlight}
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-sm opacity-80">
              Бесплатно, пока сервис в разработке.
            </p>
          </aside>

          {/* Заголовок живёт внутри формы: у регистрации после успеха форма
              сменяется экраном успеха со своим собственным заголовком.
              min-height подобран по самой высокой из auth-форм (регистрация
              с подтверждением пароля) — без него карточка входа была ниже и
              заметно «прыгала» при переходе между /auth/login и
              /auth/register. Только на lg: на мобильном обе страницы и так
              занимают ширину экрана целиком, а искусственный min-height там
              добавил бы пустое место и, на невысоких экранах, лишний скролл.
              justify-start, а не center: формы разной высоты (у регистрации
              на одно поле и один абзац больше), и центрирование внутри общей
              min-height раздвигало бы им заголовок и поля на разную высоту —
              сама карточка переставала «прыгать», но прыгали поля внутри неё.
              При выравнивании по верху все общие поля стоят на одной высоте
              на обеих страницах, а лишнее место у более короткой формы уходит
              вниз, под кнопку. */}
          <div className="flex flex-col justify-start gap-8 p-6 sm:p-10 lg:min-h-[38rem]">
            {/* Ниже lg левая колонка скрыта, и без этого блока на странице не
                осталось бы ни логотипа, ни названия продукта. */}
            <div className="flex items-center gap-2.5 lg:hidden">
              <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <VideoIcon className="size-5" />
              </span>
              <span className="text-lg font-semibold tracking-tight">
                Video Meetings
              </span>
            </div>

            {children}
          </div>
        </div>
      </div>
    </main>
  );
}

/** Декоративная подсветка фона: на содержимое страницы не влияет. */
function BackgroundGlow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -top-24 -left-24 size-96 rounded-full bg-accent/20 blur-3xl" />
      <div className="absolute -right-24 -bottom-24 size-96 rounded-full bg-accent-soft/40 blur-3xl" />
    </div>
  );
}
