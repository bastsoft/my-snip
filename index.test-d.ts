// Тип-тест для index.d.ts: проверяется компилятором (`npm run test:types`), не запускается.
//
// `assert` — присваивание, которое проходит только при равенстве типов.
// `@ts-expect-error` — строка, на которой типы ДОЛЖНЫ отвергнуть вызов: такого метода в API нет.
// Если убрать аннотацию и ошибка исчезнет — тест устарел вместе с API.
import mySnip, {
  type SnipChain,
  type SnipContext,
  type SnipCy,
  type SnipPage,
  type SnipTextLocator,
  type Snippets,
} from './index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assert = <A, B>(_value: Equal<A, B> extends true ? true : false): void => {}

// --- await цепочки: Element[] ---
async function awaitChain(page: SnipPage, cy: SnipCy) {
  const one = await page.locator('input')
  const many = await page.locator('li').first()
  const byCy = await cy.get('li')
  assert<Element[], typeof one>(true)
  assert<Element[], typeof many>(true)
  assert<Element[], typeof byCy>(true)
  assert<Promise<string>, ReturnType<SnipChain['innerText']>>(true)
  assert<string, Awaited<ReturnType<SnipChain['innerText']>>>(true)
  assert<number, Awaited<ReturnType<SnipChain['waitFor']>>>(false) // waitFor → Element[], не число
  assert<Element[], Awaited<ReturnType<SnipChain['waitFor']>>>(true)
}

// --- формы вызовов из сниппетов ---
function usage(page: SnipPage, cy: SnipCy, expect: SnipContext['expect']) {
  const chain: SnipChain = page.locator('input[name="phone"]').first()
  chain.click()
  chain.fill('')
  chain.type('+79991234567')
  page.fill('#phone', 'текст')
  page.click('#phone')
  page.click({ button: 'right' })
  page.locator('p', { hasText: 'текст', timeout: 100 }).click()
  page.getByTestId('phone').type('1')
  page.getByLabel('Телефон').click()
  page.getByRole('button', { name: 'Оформить' }).click()
  page.locator('#cb').first().check()
  page.locator('#cb').first().hover()
  page.locator('#cb').first().focus()
  page.locator('#sel').first().selectOption('b')
  page.locator('#sel').first().selectOption(0)
  page.waitFor('#phone', { timeout: 100 })
  page.locator('#hint').first().waitFor({ state: 'visible', timeout: 100 })
  page.waitForTimeout(100)
  page.waitForResponse()
  page.evaluate(() => document.title)
  page.evaluate((a) => a + 1, 41)
  const text: SnipTextLocator = page.getByText('Hello')
  expect(text).toBeVisible({ timeout: 100 })

  page.pressSequentially('Москва Тверская 6', { delay: 15 })
  page.locator('#phone').first().pressSequentially('12')
  const typed: SnipChain = page.locator('#address').pressSequentially('12', { delay: 0 })

  cy.get('#phone').type('555')
  cy.get('#phone').wait(100)
  cy.contains('#list li', 'два').click()
  cy.get('li').eq(1).rightclick()
  cy.get('#list').find('li').last().parent().siblings('li')
  cy.focused().trigger('keydown')
  cy.get('#sel').select('b')
  cy.get('#sel').select(0)
  cy.log('сообщение')
  cy.get('#hint').first().log('сначала')
}

// --- того, чего в API нет ---
function missing(page: SnipPage, cy: SnipCy, expect: SnipContext['expect']) {
  // @ts-expect-error pressSequentially требует текст
  page.pressSequentially()
  // @ts-expect-error pressSequentially понимает только delay — timeout/noWaitAfter из Playwright не поддерживаются
  page.locator('#phone').pressSequentially('12', { timeout: 100 })
  // @ts-expect-error getByText есть только у page, у цепочки его нет
  page.locator('form').getByText('Привет')
  // @ts-expect-error last() есть только у cy
  page.locator('li').last()
  // @ts-expect-error у page нет get()/wait()/eq() — это команды cy
  page.get('#phone')
  // @ts-expect-error у page нет get()/wait()/eq() — это команды cy
  page.wait(100)
  // @ts-expect-error у page нет get()/wait()/eq() — это команды cy
  page.locator('li').eq(0)
  // @ts-expect-error у цепочки нет catch — промис возвращает только waitFor/innerText/evaluate
  page.locator('#phone').catch(() => {})
  // @ts-expect-error cy работает через get(), не locator()
  cy.locator('#phone')
  // @ts-expect-error fill/check/selectOption — команды page
  cy.fill('#phone', '12')
  // @ts-expect-error click у cy без аргументов: правая кнопка — rightclick()
  cy.click({ button: 'right' })
  // @ts-expect-error getByRole требует name: без него метод ничего не делает
  page.getByRole('button')
  // @ts-expect-error expect понимает только page.getByText()
  expect('текст')
  // @ts-expect-error expect понимает только page.getByText()
  expect(page.locator('#phone'))
}

// --- файл сниппетов ---
const snippets: Snippets = {
  'заполнить': async function ({ page, cy, env, Cypress, expect }) {
    const p: SnipPage = page
    const c: SnipCy = cy
    p.locator('input').first().type(String(env('TOKEN')))
    c.log('готово')
    Cypress.env('TOKEN', 'x')
    expect(p.getByText('Готово')).toBeVisible()
    // this — объект, в котором объявлен сниппет
    const root: Snippets = this
    root['заполнить']
  },
  'стрелка': ({ page }) => {
    page.locator('input').first().click()
  },
  '_скрытый пункт'() {
    this['стрелка']
  },
  подменю: {
    'вложенный'({ cy }) {
      cy.get('input').type('1')
      const menu: Snippets = this
      menu['вложенный']
    },
  },
}
// @ts-expect-error сниппет получает контекст, а не элементы страницы
const wrong: Snippets = { 'плохой': (elements: Element[]) => elements.length }

// --- loadByLongPress ---
mySnip.loadByLongPress({
  file: Promise.resolve({ default: snippets }),
  env: { TOKEN: '' },
  onlyFromTags: ['BODY', 'DIV'],
  timeout: 4000,
})
// @ts-expect-error без файла сниппетов меню не из чего собрать
mySnip.loadByLongPress({})
// @ts-expect-error file — промис модуля с default-экспортом
mySnip.loadByLongPress({ file: snippets })

export {}
