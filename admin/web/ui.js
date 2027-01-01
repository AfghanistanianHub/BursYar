import { terms } from './terms.js'
import { fields, languages } from '../schema.js'
import { edition } from './edition.js'
import { createResearch } from './research-ui.js'
function download(data) {
  const link = el('a', '', {
    download: 'studio.json',
    href: URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    ),
  })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
const copy = {
  ...terms,
  edition: ['Local edition', 'نسخه محلی', 'ځایي نسخه'],
  export: ['Export', 'صادر کردن', 'صادرول'],
  import: ['Import drafts', 'ورود پیش‌نویس‌ها', 'مسودې واردول'],
  database: ['Database', 'پایگاه داده', 'ډیټابیس'],
  from: ['From', 'از', 'له'],
  to: ['Until', 'تا', 'تر'],
  alerts: ['Denied requests', 'درخواست‌های ردشده', 'رد شوې غوښتنې'],

  report: ['Overview', 'نمای کلی', 'لنډیز'],
  page: ['Pages', 'صفحه‌ها', 'پاڼې'],
  notice: ['Announcements', 'اطلاعیه‌ها', 'خبرتیاوې'],
  theme: ['Design', 'طراحی', 'ډیزاین'],
  translation: ['Languages', 'زبان‌ها', 'ژبې'],
  image: ['Media', 'رسانه', 'رسنۍ'],
  scholarship: ['Scholarships', 'بورسیه‌ها', 'بورسونه'],
  audit: ['Activity', 'فعالیت‌ها', 'فعالیتونه'],
  account: ['Accounts', 'حساب‌ها', 'حسابونه'],
  lead: ['Research Lead', 'سرپرست تحقیق', 'څېړنیز مشر'],
  save: ['Save draft', 'ذخیره پیش‌نویس', 'مسوده خوندي کړئ'],
  submit: ['Request review', 'درخواست بررسی', 'د بیاکتنې غوښتنه'],
  approve: ['Approve', 'تأیید', 'تایید'],
  publish: ['Publish locally', 'نشر محلی', 'ځایي خپرول'],
  archive: ['Archive', 'بایگانی', 'آرشیف'],
  rollback: ['Restore draft', 'بازیابی پیش‌نویس', 'مسوده بېرته راوړئ'],
  history: ['History', 'تاریخچه', 'تاریخچه'],
  search: ['Search', 'جستجو', 'لټون'],
  create: ['New entry', 'مورد جدید', 'نوې لیکنه'],
  preview: ['Preview', 'پیش‌نمایش', 'مخکتنه'],
  login: ['Sign in', 'ورود', 'ننوتل'],
  logout: ['Sign out', 'خروج', 'وتل'],
  password: ['Password', 'رمز عبور', 'پټنوم'],
  email: ['Email', 'ایمیل', 'برېښنالیک'],
  unavailable: ['Unavailable', 'در دسترس نیست', 'شتون نه لري'],
  failed: [
    'Request failed. Check access, recent sign-in and field values.',
    'درخواست ناکام شد. دسترسی و معلومات را بررسی کنید.',
    'غوښتنه ناکامه شوه. لاسرسی او معلومات وګورئ.',
  ],
  active: ['Active listings', 'بورسیه‌های فعال', 'فعال بورسونه'],
  archived: [
    'Archived listings',
    'بورسیه‌های بایگانی‌شده',
    'آرشیف شوي بورسونه',
  ],
  sources: ['Research sources', 'منابع تحقیق', 'څېړنیزې سرچینې'],
  pending: ['Pending', 'در انتظار', 'په تمه'],
  duplicate: ['Duplicate', 'نسخه جدید', 'کاپي'],
  reset: ['Defaults', 'پیش‌فرض', 'اصلي ارزښتونه'],
  en: ['English', 'انگلیسی', 'انګلیسي'],
  fa: ['Dari', 'دری', 'دري'],
  ps: ['Pashto', 'پشتو', 'پښتو'],
  researchStudio: ['Research Studio', 'استودیوی تحقیق', 'څېړنیز سټوډیو'],
  adminStudio: ['Admin Studio', 'استودیوی مدیریت', 'اداري سټوډیو'],
  switchToResearch: [
    'Open Research Studio',
    'باز کردن استودیوی تحقیق',
    'څېړنیز سټوډیو خلاصول',
  ],
  switchToStudio: [
    'Back to Admin Studio',
    'بازگشت به استودیوی مدیریت',
    'اداري سټوډیو ته بېرته تګ',
  ],
}
const $ = (s) => document.querySelector(s)
const main = $('main'),
  nav = $('nav'),
  language = $('#language'),
  alert = $('[role=alert]'),
  workspaceName = $('#workspace-name'),
  workspaceSwitch = $('#workspace-switch')
const t = (k) => copy[k]?.[languages.indexOf(language.value)] ?? k
function el(tag, text = '', props = {}) {
  const node = document.createElement(tag)
  return Object.assign(node, { textContent: text }, props)
}
function run(fn) {
  return async () => {
    alert.textContent = ''
    try {
      await fn()
    } catch {
      alert.textContent = t('failed')
    }
  }
}
const btn = (name, fn) =>
  el('button', t(name), { type: 'button', onclick: run(fn) })
function label(parent, key, input) {
  const l = el('label', t(key))
  l.append(input)
  parent.append(l)
  return input
}
export function mount(login, token, logout) {
  let expiry,
    session,
    kind,
    research = null,
    workspace = 'studio',
    epoch = 0
  function applyWorkspace() {
    if (!session) {
      workspaceName.textContent = 'Admin Studio'
      workspaceSwitch.hidden = true
      document.title = 'BursYar · Admin Studio'
      return
    }
    const isResearch = workspace === 'research' && !!research
    workspaceName.textContent = t(isResearch ? 'researchStudio' : 'adminStudio')
    document.title = 'BursYar · ' + workspaceName.textContent
    if (session.research === 'owner' && research) {
      workspaceSwitch.hidden = false
      workspaceSwitch.textContent = t(
        isResearch ? 'switchToStudio' : 'switchToResearch',
      )
    } else {
      workspaceSwitch.hidden = true
      workspaceSwitch.textContent = ''
    }
  }
  async function api(body) {
    const r = await fetch('/api/studio', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + (await token()),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    if (r.status === 401 && session) await expire()
    if (!r.ok) {
      const error = Error()
      error.status = r.status
      throw error
    }
    return r.json()
  }
  async function expire() {
    clearTimeout(expiry)
    ++epoch
    if (research) research.cancel()
    session = null
    research = null
    workspace = 'studio'
    nav.replaceChildren()
    applyWorkspace()
    start()
    await logout()
  }
  function start() {
    document.documentElement.lang = language.value
    document.documentElement.dir = language.value === 'en' ? 'ltr' : 'rtl'
    applyWorkspace()
    if (session)
      return workspace === 'research' && research
        ? research.show(research.current())
        : show(kind === undefined ? session.kinds[0] : kind)
    main.replaceChildren(el('h1', t('login')))
    const email = label(
      main,
      'email',
      el('input', '', { type: 'email', autocomplete: 'username' }),
    )
    const password = label(
      main,
      'password',
      el('input', '', { type: 'password', autocomplete: 'current-password' }),
    )
    main.append(
      btn('login', async () => {
        const secret = password.value
        password.value = ''
        await login(email.value, secret)
        session = await api({ action: 'session' })
        clearTimeout(expiry)
        expiry = setTimeout(
          run(expire),
          Math.max(0, session.expires - Date.now()),
        )
        research = session.research
          ? createResearch({ api, session, main, nav, language, alert, logout: expire })
          : null
        workspace =
          session.research && session.research !== 'owner'
            ? 'research'
            : 'studio'
        applyWorkspace()
        await show(
          workspace === 'research'
            ? 'dashboard'
            : session.kinds.includes('report')
              ? 'report'
              : session.kinds[0],
        )
      }),
    )
  }
  async function switchWorkspace() {
    if (!research || session.research !== 'owner') return
    workspace = workspace === 'research' ? 'studio' : 'research'
    ++epoch
    if (workspace === 'studio' && research) research.cancel()
    applyWorkspace()
    if (workspace === 'research') await research.show(research.current())
    else
      await show(
        session.kinds.includes('report') ? 'report' : session.kinds[0],
      )
  }
  workspaceSwitch.onclick = run(switchWorkspace)
  language.onchange = run(start)
  start()
  async function show(next) {
    if (workspace === 'research' && research) {
      ++epoch
      return research.show(next)
    }
    const generation = ++epoch
    delete main.dataset.loaded
    kind = next
    nav.replaceChildren()
    for (const name of session.kinds) {
      const b = btn(name, () => show(name))
      if (name === kind) b.setAttribute('aria-current', 'page')
      b.dataset.kind = name
      nav.append(b)
    }
    nav.append(btn('reauth', expire), btn('logout', expire))
    main.tabIndex = -1
    main.focus()
    main.replaceChildren(el('h1', t(kind)))
    if (kind === 'account') main.dataset.loaded = kind
    if (kind === 'account' && session.directory) {
      const query = label(main, 'UID', el('input')),
        list = el('div')
      async function users(cursor = '') {
        const page = await api({
          kind,
          action: 'directory',
          query: query.value,
          cursor,
        })
        if (epoch !== generation) return
        list.replaceChildren()
        for (const u of page.users) {
          const row = el(
            'article',
            [
              u.uid,
              u.created,
              u.role,
              u.disabled ? t('disabled') : '',
              u.verified ? t('approved') : '',
              u.consent ?? t('unavailable'),
            ].join(' · '),
          )
          const request = async (operation, assignment = '') => {
            if (confirm(t(operation) + ' ' + u.uid + ' ' + assignment + '?')) {
              await api({
                kind,
                action: 'request',
                id: u.uid,
                operation,
                assignment,
              })
              await users()
            }
          }
          if (u.uid !== session.uid && u.role !== 'super') {
            for (const op of [u.disabled ? 'restore' : 'suspend', 'delete'])
              row.append(btn(op, () => request(op)))
            if (session.role === 'super') {
              const select = el('select')
              for (const role of [
                'student',
                'translator',
                'researcher',
                'lead',
                'support',
                'analyst',
                'content',
                'auditor',
              ])
                select.add(new Option(t(role), role))
              label(row, 'role', select)
              row.append(btn('role', () => request('role', select.value)))
            }
          }
          list.append(row)
        }
        if (page.cursor) list.append(btn('→', () => users(page.cursor)))
        for (const pending of page.pending) {
          const row = el(
            'article',
            [pending.target, t(pending.operation), pending.assignment].join(
              ' · ',
            ),
          )
          if (session.role === 'super')
            row.append(
              btn('execute', async () => {
                await api({ kind, action: 'execute', id: pending.id })
                await users()
              }),
            )
          list.append(row)
        }
      }
      main.append(
        btn('directory', () => users()),
        list,
      )
      return
    }
    if (kind === 'account') {
      const id = label(main, 'UID', el('input')),
        out = el('article')
      main.append(
        btn('search', async () => {
          out.textContent = ''
          out.textContent = JSON.stringify(
            await api({ kind, action: 'lookup', id: id.value }),
          )
        }),
        out,
      )
      return
    }
    const result = await api({ kind, action: 'read' })
    if (generation !== epoch) return
    main.dataset.loaded = kind
    if (kind === 'services') main.append(el('p', t('policyNote')))
    for (const [key, value] of Object.entries(result.health || {}))
      main.append(el('article', t(key) + ' · ' + t(value)))
    for (const asset of result.usage || [])
      main.append(el('article', asset.id + ' · ' + t(asset.slot)))
    if (kind === 'edition') {
      const viewport = el('section'),
        site = el('iframe', '', {
          title: t('test'),
          height: '680',
          src: 'http://127.0.0.1:4191/?lang=' + language.value,
        })
      viewport.style.overflow = 'auto'
      viewport.tabIndex = 0
      viewport.setAttribute('aria-label', t('test'))
      viewport.append(site)
      site.width = '375'
      for (const width of [320, 375, 390, 768, 1024, 1440])
        main.append(btn(String(width), () => (site.width = String(width))))
      main.append(viewport)
      const audience = el('select'),
        frame = el('section')
      for (const k of fields.notice.audience) audience.add(new Option(t(k), k))
      label(main, 'Audience', audience)
      main.append(frame)
      audience.onchange = () =>
        edition(frame, result, language.value, audience.value)
      audience.onchange()
      return
    }
    if (kind === 'audit') {
      // The activity log has no other controls. A named focusable region keeps
      // Tab navigation inside main and lets keyboard users scroll long logs.
      const log = el('section', '', { tabIndex: 0, className: 'audit-log' })
      log.setAttribute('role', 'region')
      log.setAttribute('aria-label', t('audit'))
      for (const e of result)
        log.append(
          el('article', [e.time, e.actor, e.action, e.resource].join(' · ')),
        )
      main.append(log)
      return
    }
    if (kind === 'report') {
      const stats = el('div', '', { className: 'grid' })
      for (const k of ['active', 'archived', 'database']) {
        const item = el('section', t(k))
        item.append(el('h2', result[k]))
        stats.append(item)
      }
      if (result.identities) {
        for (const key of ['registered', 'verified', 'recent']) {
          const item = el('section', t(key))
          item.append(el('h2', result.identities[key]))
          stats.append(item)
        }
      }
      main.append(stats)
      if (result.deadlines.length)
        main.append(el('article', result.deadlines.join(' · ')))
      main.append(el('h2', t('audit') + ' · ' + t('test')))
      const dates = el('div', '', { className: 'grid' }),
        totals = el('article')
      const from = label(dates, 'from', el('input', '', { type: 'date' })),
        until = label(dates, 'to', el('input', '', { type: 'date' }))
      const filtered = () =>
        [
          ...result.activity,
          ...result.testActivity,
          ...(result.identities?.days ?? []),
        ].filter(
          (r) =>
            (!from.value || r.day >= from.value) &&
            (!until.value || r.day <= until.value),
        )
      dates.oninput = () => {
        const counts = {}
        for (const r of filtered())
          counts[r.action] = (counts[r.action] || 0) + r.n
        totals.textContent =
          t('alerts') +
          ' · ' +
          (counts.denied || 0) +
          ' — ' +
          Object.entries(counts)
            .filter(([k]) => k !== 'denied')
            .map(([k, n]) => t(k) + ' ' + n)
            .join(' / ')
      }
      dates.oninput()
      main.append(
        dates,
        totals,
        btn('export', () => download(filtered())),
        el('h2', t('pending')),
      )
      for (const { kind: k, n } of result.pending)
        main.append(el('article', t(k) + ' · ' + n))
      main.append(
        el(
          'p',
          (result.identities ? 'AI / OCR — ' : 'Firebase / AI / OCR — ') +
            t('unavailable'),
        ),
        el('h2', t('sources')),
      )
      for (const r of result.sources)
        main.append(
          el(
            'article',
            [r.id, t(r.freshness), t(r.status), r.deadline]
              .filter(Boolean)
              .join(' · '),
          ),
        )
      return
    }
    const { records, originals } = result
    if (originals)
      for (const [id, value] of Object.entries(originals.en)) {
        if (typeof value === 'string' && !records.some((r) => r.id === id))
          records.push({
            id,
            state: 'source',
            data: Object.fromEntries(
              languages.map((k) => [k, originals[k][id] || '']),
            ),
          })
      }
    const status = el('select'),
      sort = el('select')
    for (const v of [
      '',
      'draft',
      'review',
      'approved',
      'published',
      'archived',
      'source',
    ])
      status.add(new Option(t(v || 'All'), v))
    for (const v of ['id', 'deadline', 'state']) sort.add(new Option(t(v), v))
    label(main, 'Status', status)
    label(main, 'Sort', sort)
    const search = label(main, 'search', el('input', '', { type: 'search' })),
      list = el('div')
    if (originals) {
      const progress = el('article')
      for (const l of languages)
        progress.append(
          t(l) +
            ' ' +
            records.filter((r) => r.data[l]?.trim()).length +
            '/' +
            records.length +
            ' · ',
        )
      main.append(progress)
    }
    if (!originals)
      main.append(
        btn('create', () =>
          edit(
            kind === 'services'
              ? { id: 'policy' }
              : kind === 'theme'
                ? { id: 'brand' }
                : {},
          ),
        ),
      )
    if (originals || kind === 'scholarship') {
      const importer = el('input', '', {
        type: 'file',
        accept: 'application/json',
      })
      main.append(
        btn('export', () =>
          download(records.map(({ id, data }) => ({ id, data }))),
        ),
      )
      label(main, 'import', importer)
      importer.onchange = run(async () => {
        const file = importer.files[0]
        if (!file || file.size > 250000) throw Error()
        const batch = JSON.parse(await file.text())
        if (!Array.isArray(batch) || batch.length > 25 || !batch.length)
          throw Error()
        if (!confirm(t('batch') + ' ' + batch.length)) return
        for (const { id, data } of batch) {
          if (epoch !== generation) return
          await api({ action: 'save', kind, id, data, version: 0 })
        }
        if (epoch === generation) await show(kind)
      })
    }
    main.append(list)
    let request = 0
    async function draw(page = 0) {
      const seq = ++request
      let remote
      if (kind === 'scholarship') {
        remote = await api({
          action: 'search',
          kind,
          query: search.value,
          state: status.value,
          sort: sort.value,
          page,
        })
        if (seq !== request || epoch !== generation) return
      }
      list.replaceChildren()
      const filtered = records
        .filter(
          (r) =>
            (!status.value || status.value === r.state) &&
            [r.id, r.state, r.data.en, r.data.provider]
              .join(' ')
              .toLowerCase()
              .includes(search.value.toLowerCase()),
        )
        .sort((a, b) =>
          String(a[sort.value] ?? a.data[sort.value]).localeCompare(
            String(b[sort.value] ?? b.data[sort.value]),
          ),
        )
      for (const r of remote?.records ??
        filtered.slice(page * 12, page * 12 + 12)) {
        const row = el('article')
        row.append(
          el('button', r.id, { onclick: () => edit(r) }),
          ' · ' +
            t(r.state) +
            ' · ' +
            languages.filter((l) => r.data[l] === '').join(', '),
        )
        list.append(row)
      }
      if (page) list.append(btn('←', () => draw(page - 1)))
      if (remote ? remote.more : filtered.length > (page + 1) * 12)
        list.append(btn('→', () => draw(page + 1)))
    }
    status.onchange = sort.onchange = search.oninput = run(() => draw())
    await draw()
    function edit(record) {
      const { id = '', version = 0, data = {}, state } = record
      main.replaceChildren(el('h1', t(kind)))
      main.focus()
      const key = label(
        main,
        'ID',
        el('input', '', { value: id, readOnly: !!id }),
      )
      const grid = el('div', '', { className: 'grid' }),
        controls = {},
        preview = el('section')
      main.append(grid)
      let png = data.png
      for (const [name, type] of Object.entries(fields[kind])) {
        let input
        if (Array.isArray(type)) {
          input = el('select')
          for (const option of type) input.add(new Option(t(option), option))
        } else if (type === 'textarea')
          input = el('textarea', '', {
            lang: name,
            dir: name === 'en' ? 'ltr' : 'rtl',
          })
        else
          input = el('input', '', {
            type: type.startsWith('#') ? 'color' : type,
          })
        if (type === 'file') {
          input.accept = 'image/png'
          input.onchange = run(async () => {
            png = null
            const file = input.files[0]
            if (file.size > 500000) throw Error()
            const image = await createImageBitmap(file)
            const canvas = el('canvas'),
              side = Math.min(image.width, image.height)
            const square = confirm(t('crop'))
            canvas.width = square ? side : image.width
            canvas.height = square ? side : image.height
            if (Math.max(canvas.width, canvas.height) > 2048) throw Error()
            canvas
              .getContext('2d')
              .drawImage(
                image,
                (canvas.width - image.width) / 2,
                (canvas.height - image.height) / 2,
              )
            png = canvas.toDataURL()
            paint()
          })
        } else
          input.value =
            data[name] ??
            (Array.isArray(type) ? type[0] : type.startsWith('#') ? type : '')
        controls[name] = label(grid, name, input)
      }
      const values = () =>
        Object.fromEntries(
          Object.entries(controls).map(([k, v]) => [
            k,
            k === 'png' ? png : v.value,
          ]),
        )
      function paint() {
        const d = values()
        preview.replaceChildren()
        if (kind === 'services') {
          preview.textContent = Object.values(d).map(t).join(' · ')
        } else if (kind === 'theme') {
          const lang = language.value
          Object.assign(preview.style, {
            color: d.text,
            background: d.background,
            borderColor: d.border,
            padding: d.spacing + 'px',
            borderRadius: d.radius + 'px',
            fontSize: d.body + 'px',
            lineHeight: d.leading,
            fontFamily: d[{ en: 'english', fa: 'dari', ps: 'pashto' }[lang]],
          })
          const heading = el('h2', 'BursYar'),
            button = el('button', t('preview'), { disabled: true })
          Object.assign(heading.style, {
            color: d.primary,
            fontSize: d.heading + 'px',
            fontWeight: d.weight,
          })
          button.style.background = d.button
          preview.append(heading, t('scholarship'), ' ', button)
        } else {
          if (png)
            preview.append(el('img', '', { src: png, alt: d[language.value] }))
          for (const l of languages)
            preview.append(
              el('p', d[l] || '—', {
                lang: l,
                dir: l === 'en' ? 'ltr' : 'rtl',
              }),
            )
        }
      }
      grid.oninput = paint
      const change = async (action, extra = {}) => {
        await api({ kind, id: key.value, version, action, ...extra })
        if (epoch === generation) await show(kind)
      }
      main.append(btn('save', () => change('save', { data: values() })))
      if (kind === 'theme')
        main.append(btn('reset', () => edit({ ...record, data: {} })))
      if (version) {
        if (kind === 'scholarship')
          main.append(btn('duplicate', () => edit({ data: values() })))
        grid.addEventListener('input', () => {
          for (const b of main.querySelectorAll('[data-transition]'))
            b.disabled = true
        })
        if (state === 'draft' && record.author === session.uid)
          main.append(btn('submit', () => change('submit')))
        if (session.role === 'super') {
          if (state === 'review' && record.author !== session.uid)
            main.append(
              btn('approve', () => {
                if (kind === 'scholarship') {
                  if (confirm(t('checkSource')))
                    return change('approve', { confirmSource: true })
                } else if (kind === 'translation') {
                  if (confirm(t('checkLanguages')))
                    return change('approve', { confirmLanguages: true })
                } else return change('approve')
              }),
            )
          if (state === 'approved')
            main.append(btn('publish', () => change('publish')))
          if (state !== 'archived')
            main.append(btn('archive', () => change('archive')))
        }
        main.append(
          btn('history', async () => {
            const history = await api({ kind, id, action: 'history' })
            if (epoch !== generation) return
            for (const r of history) {
              const line = el(
                'article',
                r.version + ' · ' + r.state + ' · ' + r.time,
              )
              line.append(
                btn('preview', () => {
                  if (kind === 'theme')
                    edition(preview, [r], language.value, 'everyone')
                  else preview.textContent = r.data[language.value]
                }),
              )
              if (r.state === 'published')
                line.append(
                  btn('rollback', () =>
                    change('rollback', { from: r.version }),
                  ),
                )
              main.append(line)
            }
          }),
        )
      }
      for (const b of main.querySelectorAll('button'))
        if (
          ['submit', 'publish', 'approve', 'archive']
            .map(t)
            .includes(b.textContent)
        )
          b.dataset.transition = 'true'
      main.append(el('h2', t('preview')))
      for (const width of [375, 768, 1280])
        main.append(
          btn(String(width), () => (preview.style.width = width + 'px')),
        )
      main.append(preview)
      paint()
    }
  }
}
