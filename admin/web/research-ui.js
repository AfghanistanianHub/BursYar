import { createResearchPresentation } from './research-presentation.js'
import { createDraftViews } from './research-views-drafts.js'
import { createQueueViews } from './research-views-queue.js'
import { createMoreViews } from './research-views-more.js'
import { createMainViews } from './research-views-main.js'

const VIEWS = [
  'dashboard',
  'tasks',
  'discover',
  'database',
  'queue',
  'sources',
  'assistant',
  'messages',
  'reports',
  'guidelines',
]

export function createResearch({ api, session, main, nav, language, alert, logout }) {
  // Capability flags come only from the server-issued capability list. They
  // decide which controls to render only; the server re-checks every request.
  // If the server omits the list, no research controls are granted (fail closed).
  const granted = new Set(
    Array.isArray(session.researchCapabilities) ? session.researchCapabilities : [],
  )
  const can = (capability) => granted.has(capability)
  const isOwner = can('draft.approve')
  const isSupervisor = can('research.supervise')
  const isResearcher = can('research.own')
  const {
    copy,
    t,
    localized,
    dirFor,
    el,
    button,
    select,
    field,
    badge,
    link,
    ltr,
    statusLabel,
    messageText,
    roleLabel,
    today,
    freshLabel,
    freshKind,
  } = createResearchPresentation({ language, alert })

  // View modules share one state object so navigation, filters and the active
  // draft/queue/thread selection stay consistent across splits.
  const state = {
    view: 'dashboard',
    generation: 0,
    editorId: null,
    queueId: null,
    messageThread: null,
    filters: { q: '', country: 'all', level: 'all', funding: 'all', deadline: 'all' },
    reportFilters: { from: '', to: '', researcher: '' },
  }
  const ctx = {
    api,
    session,
    main,
    nav,
    language,
    alert,
    logout,
    state,
    can,
    isOwner,
    isSupervisor,
    isResearcher,
    copy,
    t,
    localized,
    dirFor,
    el,
    button,
    select,
    field,
    badge,
    link,
    ltr,
    statusLabel,
    messageText,
    roleLabel,
    today,
    freshLabel,
    freshKind,
  }

  function renderNav() {
    nav.replaceChildren()
    for (const view of VIEWS) {
      const node = el('button', t('nav_' + view), { type: 'button' })
      node.dataset.research = view
      if (view === state.view) node.setAttribute('aria-current', 'page')
      node.addEventListener('click', () => {
        if (view === 'database') state.editorId = null
        if (view === 'queue') state.queueId = null
        if (view === 'messages') state.messageThread = null
        show(view)
      })
      nav.append(node)
    }
    const out = el('button', t('logout'), { type: 'button' })
    out.dataset.research = 'logout'
    out.addEventListener('click', async () => {
      alert.textContent = ''
      await logout()
    })
    nav.append(out)
  }

  async function show(view = 'dashboard') {
    const token = ++state.generation
    state.view = VIEWS.includes(view) ? view : 'dashboard'
    alert.textContent = ''
    renderNav()
    main.dataset.loaded = ''
    main.tabIndex = -1
    main.replaceChildren(el('h1', t('nav_' + state.view)))
    main.focus()
    try {
      if (state.view === 'dashboard') await ctx.dashboardView(token)
      else if (state.view === 'tasks') await ctx.tasksView(token)
      else if (state.view === 'discover') await ctx.discoverView(token)
      else if (state.view === 'database') await ctx.databaseView(token)
      else if (state.view === 'queue') await ctx.queueView(token)
      else if (state.view === 'sources') await ctx.sourcesView(token)
      else if (state.view === 'assistant') await ctx.assistantView(token)
      else if (state.view === 'messages') await ctx.messagesView(token)
      else if (state.view === 'reports') await ctx.reportsView(token)
      else if (state.view === 'guidelines') await ctx.guidelinesView(token)
    } catch (error) {
      if (token === state.generation) alert.textContent = t('status_request_failed')
    } finally {
      if (token === state.generation) main.dataset.loaded = 'research-' + state.view
    }
  }

  ctx.show = show

  function addList(parent, items, renderItem, emptyKey) {
    if (!items.length) {
      parent.append(el('p', t(emptyKey), { className: 'empty' }))
      return
    }
    const list = el('div', '', { className: 'research-list' })
    for (const item of items) list.append(renderItem(item))
    parent.append(list)
  }

  ctx.addList = addList

  // Build views in dependency order: draft/editor views provide shared field
  // presenters; the queue/workbench uses them; discovery and dashboards use the
  // shared forms; the remaining views are independent.
  Object.assign(ctx, createDraftViews(ctx))
  Object.assign(ctx, createQueueViews(ctx))
  Object.assign(ctx, createMoreViews(ctx))
  Object.assign(ctx, createMainViews(ctx))

  return {
    show,
    current: () => state.view,
    cancel: () => {
      state.generation++
    },
  }
}
