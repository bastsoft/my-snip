// Типы my-snip — dev-инструмент: меню сниппетов по долгому нажатию (https://bastsoft.github.io/my-snip).
//
// Описан режим локального файла сниппетов (`file`) и всё, что библиотека передаёт сниппету:
// `{ env, cy, Cypress, page, expect }`. Загрузка по `url` и из gist (`id`) не описана.
//
// `page` и `cy` похожи на Playwright и Cypress только названиями: внутри — очередь команд над
// `document.querySelector`. Типы описывают реальное поведение, а не эти библиотеки.
// Сверено с исходниками (index.js, src/snip.js, src/lib/**) и пробами в jsdom.
// Проверка самих типов: `npm run test:types` (index.test-d.ts).

/** Сколько миллисекунд ждать элемент. По умолчанию 4000. */
export interface SnipOptions {
  timeout?: number
}

/** Опции `locator` и `getByRole`: `name`/`hasText` — подстрока текста элемента (без учёта регистра). */
export interface SnipTextOptions extends SnipOptions {
  /** `locator(селектор, { hasText })` — оставить элементы, содержащие текст. */
  hasText?: string
  /** `getByRole(селектор, { name })` — оставить элементы, содержащие текст. Без `name` метод ничего не делает. */
  name?: string
}

/** Опции `waitFor({ state })`: какого состояния ждать текущий элемент цепочки. */
export interface SnipWaitOptions extends SnipOptions {
  /**
   * По умолчанию `'visible'`. `'hidden'` и `'detached'` — ждать, пока элемент исчезнет.
   * Не дождались — промис отклоняется (и показывается `alert`).
   */
  state?: 'visible' | 'hidden' | 'attached' | 'detached'
}

/** Локатор `page.getByText(text)`: сам ничего не ждёт, элементы даёт `find()`. */
export interface SnipTextLocator {
  text: string
  /** Все элементы, чей текст содержит `text`, вместе с предками (`body`, контейнеры). */
  find(): Element[]
}

/** Общие команды `page` и `cy`. Каждая команда ставится в очередь и возвращает цепочку (`Self`). */
export interface SnipCommands<Self> {
  /**
   * Конец цепочки: `await page.locator('input')` разрешается найденными элементами.
   * Элемент не найден — разрешается пустым массивом (не отклоняется).
   */
  then(onfulfilled: (elements: Element[]) => void): Self
  /** Оставить первый элемент выборки. */
  first(): Self
  /** Записать текст в текущий элемент и отправить событие `input` (одно, не посимвольно). `{enter}` и прочие ключи вырезаются. */
  type(text: string): Self
  /** Отправить событие `focus`. Реальный фокус элемент не получает. */
  focus(): Self
  /** Текст текущего элемента. */
  innerText(): Promise<string>
  /** Вызвать `fn(arg)`. Результат ждётся, промис разрешается полученным значением. */
  evaluate<R>(fn: () => R): Promise<Awaited<R>>
  evaluate<A, R>(fn: (arg: A) => R, arg: A): Promise<Awaited<R>>
}

/** `click({ button: 'right' })` — правая кнопка, иначе — левая. */
export interface SnipClickOptions {
  button?: 'right'
}

/** Опции `pressSequentially`. */
export interface SnipPressSequentiallyOptions {
  /** Пауза после каждого символа в миллисекундах. По умолчанию 0. */
  delay?: number
}

/**
 * Цепочка команд: то, что возвращают `page.locator()`, `cy.get()` и любая команда.
 * `getByText` у цепочки нет — только у `page`.
 */
export interface SnipChain extends SnipCommands<SnipChain> {
  /**
   * `click()` — клик по текущему элементу цепочки: события `mousedown` → `mouseup` → `click`.
   * `click(селектор)` — сначала найти, затем клик (как `page.locator(селектор).click()`).
   * `click({ button: 'right' })` — правая кнопка (событие `contextmenu`).
   */
  click(selectorOrOptions?: string | SnipClickOptions): SnipChain
  /**
   * Найти элементы (селектор CSS или XPath, с `//`). Не найдено — через `timeout` разрешается `[]`.
   * С `hasText` — оставить элементы, содержащие текст.
   */
  locator(selector: string, options?: SnipTextOptions): SnipChain
  /**
   * `waitFor(селектор)` — как `locator`.
   * `waitFor({ state })` — ждать состояния текущего элемента цепочки, вызывать на цепочке:
   * `page.locator(sel).first().waitFor({ state: 'visible' })`. На самом `page` обещание отклоняется.
   */
  waitFor(selector: string, options?: SnipOptions): Promise<Element[]>
  waitFor(options: SnipWaitOptions): Promise<Element[]>
  /** Поставить галочку: тот же `click()`. */
  check(): SnipChain
  /**
   * `fill(селектор, текст)` — найти элемент и записать текст.
   * `fill(текст)` — записать текст в текущий элемент цепочки (как `type`).
   * Внимание: `fill(селектор, '')` относится ко второй форме — пустая строка записывается в текущий
   * элемент, а селектор становится записываемым текстом.
   */
  fill(selectorOrText: string, text?: string): SnipChain
  /**
   * Печатать текст по одному символу (как Playwright `pressSequentially`) — для полей с маской или
   * подсказками, которым важен ввод как у человека, а не запись значения целиком (`type`).
   * Ставит элементу настоящий фокус (`focus()`), затем на каждый символ дописывает его в конец `value`
   * и отправляет событие `input` (класс `InputEvent`, `data` — символ). После каждого символа ждёт
   * `delay` мс и уступает управлению событиям страницы.
   * Поле не очищается — текст дописывается к текущему значению (очистить: `fill('')`).
   * `{enter}` и прочие ключи вырезаются, как в `type`; `keydown`/`keyup` не отправляются.
   * Элемент не найден или это не поле ввода — ошибка (`alert`).
   */
  pressSequentially(text: string, options?: SnipPressSequentiallyOptions): SnipChain
  /** Отправить `mouseover`. */
  hover(): SnipChain
  /** Подождать `ms` миллисекунд. */
  waitForTimeout(ms: number): SnipChain
  /** Заглушка: ничего не ждёт, разрешается сразу. */
  waitForResponse(): SnipChain
  /** Выбрать пункт `<select>` по значению, тексту или индексу и отправить `change`. */
  selectOption(valueOrTextOrIndex: string | number): SnipChain
  /** `locator('[data-testid="id"]')`. */
  getByTestId(id: string): SnipChain
  /** Элемент по тексту `<label for>` или `aria-label`. */
  getByLabel(label: string): SnipChain
  /**
   * НЕ роль, а CSS-селектор: первый аргумент подставляется в `querySelectorAll`,
   * `name` оставляет элементы, чей текст содержит его. Например, `getByRole('checkbox', { name })`
   * ничего не найдёт (у `checkbox` нет текста) и через 4 секунды разрешится `[]`.
   */
  getByRole(selector: string, options: SnipTextOptions): SnipChain
}

/** `page` — команды в стиле Playwright. Все, кроме `getByText`, возвращают цепочку. */
export interface SnipPage extends SnipChain {
  /** Элементы по тексту. Единственный локатор, который понимает `expect(…).toBeVisible()`. */
  getByText(text: string): SnipTextLocator
}

/** `cy` — команды в стиле Cypress. */
export interface SnipCy extends SnipCommands<SnipCy> {
  /** Клик по текущему элементу левой кнопкой. */
  click(): SnipCy
  /** Элементы `селектора`, содержащие `content` (без учёта регистра). */
  contains(selector: string, content: string, options?: SnipOptions): SnipCy
  /** Оставить элемент с индексом `index`. */
  eq(index: number): SnipCy
  /** Поиск внутри текущего элемента. */
  find(selector: string): SnipCy
  /** Активный элемент (`document.activeElement`). */
  focused(): SnipCy
  /** Найти элементы (селектор CSS или XPath, с `//`). */
  get(selector: string, options?: SnipOptions): SnipCy
  /** Оставить последний элемент выборки. */
  last(): SnipCy
  /** Родитель текущего элемента. */
  parent(): SnipCy
  /** Все элементы `селектора` внутри родителя (включая сам текущий элемент). */
  siblings(selector: string): SnipCy
  /** Правая кнопка: событие `contextmenu`. */
  rightclick(): SnipCy
  /** Выбрать пункт `<select>` по значению, тексту или индексу и отправить `change`. */
  select(valueOrTextOrIndex: string | number): SnipCy
  /** Отправить событие с именем `eventName` (класс события — по префиксу: `key` → `KeyboardEvent`, `mouse` → `MouseEvent`). */
  trigger(eventName: string): SnipCy
  /** Подождать `ms` миллисекунд. */
  wait(ms: number): SnipCy
  /** Записать сообщение в лог (`console.log`). */
  log(message: unknown): SnipCy
}

/**
 * Переменные окружения сниппетов (то, что передано в `env` метода `loadByLongPress`).
 * `env()` — снимок всех переменных; `env('TOKEN')` — чтение; `env('TOKEN', 'x')` и `env({ A: 1 })` — запись.
 */
export interface SnipEnv {
  (): Record<string, unknown>
  (name: string): unknown
  (name: string, value: unknown): void
  (values: Record<string, unknown>): void
}

/** `expect(локатор).toBeVisible({ timeout })`: локатор — только `page.getByText()`. */
export type SnipExpect = (locator: SnipTextLocator) => {
  toBeVisible(options?: SnipOptions): Promise<void>
}

/**
 * Контекст — единственный аргумент сниппета: `createMenu` вызывает метод как `callback.call(this, context)`.
 */
export interface SnipContext {
  env: SnipEnv
  cy: SnipCy
  /** Та же функция, что `env`. */
  Cypress: { env: SnipEnv }
  page: SnipPage
  expect: SnipExpect
}

/** Сниппет: получает контекст, `this` — объект, в котором он объявлен (корень или подменю). */
export type SnipSnippet = (this: Snippets, context: SnipContext) => void

/**
 * Файл сниппетов (`default`-экспорт): ключ — название пункта меню, функция — пункт, объект — подменю.
 * Пункт, в пути которого есть `_`, в меню не попадает.
 */
export type Snippets = {
  [name: string]: SnipSnippet | Snippets
}

export interface LoadByLongPressOptions {
  /** Динамический импорт файла сниппетов: `import('./snippets')`. */
  file: Promise<{ default: Snippets }>
  /** Переменные окружения: попадут в `env(…)` сниппетов. */
  env?: Record<string, unknown>
  /** Нажатие засчитывается только на этих тегах — `event.target.nodeName`, заглавными (`'BODY'`). */
  onlyFromTags?: string[]
  /** Сколько миллисекунд держать нажатие. По умолчанию 5000, после первого срабатывания — 500. */
  timeout?: number
}

declare const mySnip: {
  /** Меню сниппетов по долгому нажатию на `document.body` (touchstart/mousedown). */
  loadByLongPress(options: LoadByLongPressOptions): void
}

export default mySnip
