import { useState, useEffect, useCallback, useRef } from 'react'
import { useApi } from './hooks/useApi.js'
import ContentEditor from './components/ContentEditor.jsx'
import NavEditor from './components/NavEditor.jsx'
import HomeEditor from './components/HomeEditor.jsx'
import StringsEditor from './components/StringsEditor.jsx'
import SettingsEditor from './components/SettingsEditor.jsx'
import LanguageEditor from './components/LanguageEditor.jsx'
import CalendarEditor from './components/CalendarEditor.jsx'
import GA4Editor from './components/GA4Editor.jsx'
import Modal from './components/ui/Modal.jsx'

const TABS = [
  { key: 'pages',    label: '📄 Pages',    desc: 'Edit page content' },
  { key: 'home',     label: '🏠 Home',     desc: 'Home page tiles' },
  { key: 'nav',      label: '🧭 Nav',      desc: 'Bottom nav & drawer' },
  { key: 'strings',  label: '🏷️ Strings',  desc: 'UI labels' },
  { key: 'lang',     label: '🌍 Translate',desc: 'Translation status' },
  { key: 'calendar', label: '📅 Calendar', desc: 'Hijri calendar & events' },
  { key: 'books',    label: '📚 Books',   desc: 'Hajee Mahboob Kassim library' },
  { key: 'ga4',      label: '📈 GA4',     desc: 'Analytics settings & reports' },
  { key: 'settings', label: '⚙️ Settings', desc: 'View config' },
]

export default function App() {
  const api = useApi()
  // After the GA4 OAuth redirect (/admin/?ga4=connected) land on the GA4 tab.
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).has('ga4') ? 'ga4' : 'pages')
  const [pages, setPages] = useState([])
  const [activePage, setActivePage] = useState(null)
  const [pageData, setPageData] = useState(null)
  const [books, setBooks] = useState([])
  const [activeBook, setActiveBook] = useState(null)
  const [bookData, setBookData] = useState(null)
  const [bookSearchQ, setBookSearchQ] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [toast, setToast] = useState('')
  const [toastType, setToastType] = useState('success')
  const [dirty, setDirty] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [dialogValue, setDialogValue] = useState('')
  const [dialogTemplate, setDialogTemplate] = useState('')
  const [dialogError, setDialogError] = useState('')
  const [dialogBusy, setDialogBusy] = useState(false)
  const [pendingLang, setPendingLang] = useState(null)
  const dialogTrigger = useRef(null)
  const searchTimer = useRef(null)
  const pageRequest = useRef(0)
  const bookRequest = useRef(0)
  const toastTimer = useRef(null)
  const homeRef = useRef(null)
  const navRef = useRef(null)
  const stringsRef = useRef(null)
  const calendarRef = useRef(null)
  const settingsRef = useRef(null)
  // Header status for non-pages tabs — kept in React state so the toolbar
  // re-renders when an editor's dirty/saving changes (refs alone wouldn't).
  const [editorStatus, setEditorStatus] = useState({ dirty: false, saving: false })

  const editorRefFor = (tab) => {
    if (tab === 'home') return homeRef
    if (tab === 'nav') return navRef
    if (tab === 'strings') return stringsRef
    if (tab === 'calendar') return calendarRef
    if (tab === 'settings') return settingsRef
    return null
  }
  const editorState = editorStatus
  // Stable identity so editor useEffects that depend on onStatusChange don't
  // re-fire on every App render (which would cause a re-render loop).
  const handleEditorStatusChange = useCallback((status) => setEditorStatus(status), [])
  const handleHeaderSave = async () => {
    const ed = editorRefFor(tab)?.current
    if (ed && typeof ed.save === 'function') await ed.save()
  }

  const show = useCallback((m, type = 'success') => {
    setToast(m)
    setToastType(type)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2500)
  }, [])

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  useEffect(() => {
    const closeMobile = event => { if (event.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', closeMobile)
    return () => document.removeEventListener('keydown', closeMobile)
  }, [])

  const confirmNavigation = (action) => {
    if (!dirty) { action(); return true }
    if (window.confirm('You have unsaved changes. Leave without saving?')) {
      setDirty(false); action(); return true
    }
    return false
  }

  const openDialog = (type, trigger) => {
    dialogTrigger.current = trigger || document.activeElement
    setDialog(type)
    setDialogValue(type === 'duplicate' ? `${activePage}-copy` : '')
    setDialogTemplate('')
    setDialogError('')
  }

  // Memoized so the Modal's focus effect (which depends on onClose) does not
  // re-run on every keystroke and steal focus back to the trigger.
  const closeDialog = useCallback(() => {
    setDialog(null)
    setDialogError('')
    setTimeout(() => dialogTrigger.current?.focus?.(), 0)
  }, [])

  const submitDialog = async () => {
    const value = dialogValue.trim().toLowerCase()
    if (dialog === 'delete') return executeDelete()
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
      setDialogError('Use lowercase letters, numbers, and hyphens only.')
      return
    }
    setDialogBusy(true)
    try {
      if (dialog === 'create') await api.createPage(value, dialogTemplate)
      if (dialog === 'duplicate') await api.duplicatePage(activePage, value)
      if (dialog === 'rename') {
        const page = pages.find(p => p.name === activePage)
        if (!page?.pageId) { setDialogError('This page cannot be renamed.'); setDialogBusy(false); return }
        const res = await api.renamePage(page.pageId, value)
        setPages(await api.listPages())
        closeDialog()
        await openPage(res.newFile)
        show(`Renamed to "/${res.newFile}" — old route /${res.oldFile} still works`)
        setDialogBusy(false)
        return
      }
      setPages(await api.listPages())
      closeDialog()
      if (dialog === 'create' || dialog === 'duplicate') await openPage(value)
      show(dialog === 'create' ? 'Page created!' : 'Page duplicated!')
    } catch (e) { setDialogError(e.message) }
    finally { setDialogBusy(false) }
  }

  const executeDelete = async () => {
    setDialogBusy(true)
    try {
      await api.deletePage(activePage)
      setPages(await api.listPages())
      setActivePage(null); setPageData(null); setDirty(false)
      closeDialog(); show('Page deleted!')
    } catch (e) { setDialogError(e.message) }
    finally { setDialogBusy(false) }
  }

  useEffect(() => {
    api.listPages().then(p => setPages(p)).catch(e => show('Error loading pages: ' + e.message, 'error'))
    api.listBooks().then(res => setBooks(res.books || [])).catch(e => show('Error loading books: ' + e.message, 'error'))
  }, [])

  const openPage = async (name) => {
    if (!confirmNavigation(() => {})) return
    const requestId = ++pageRequest.current
    setActivePage(name)
    setPageData(null)
    setSearchResults(null)
    setMobileOpen(false)
    try {
      const d = await api.getPage(name)
      if (requestId !== pageRequest.current) return
      setPageData(d)
      setDirty(false)
    } catch (e) { if (requestId === pageRequest.current) show('Error: ' + e.message, 'error') }
  }

  const savePage = async () => {
    if (!activePage || !pageData) return
    try {
      await api.savePage(activePage, pageData)
      setDirty(false)
      show('Saved!')
    } catch (e) { show('Error: ' + e.message, 'error') }
  }

  const openBook = async (slug) => {
    if (!confirmNavigation(() => {})) return
    const requestId = ++bookRequest.current
    setActiveBook(slug)
    setBookData(null)
    setMobileOpen(false)
    try {
      const d = await api.getBook(slug)
      if (requestId !== bookRequest.current) return
      setBookData(d)
      setDirty(false)
    } catch (e) { if (requestId === bookRequest.current) show('Error: ' + e.message, 'error') }
  }

  const saveBook = async () => {
    if (!activeBook || !bookData) return
    try {
      const res = await api.saveBook(activeBook, bookData)
      setDirty(false)
      if (res && res.chapterCount !== undefined) {
        setBooks(prev => prev.map(b => b.slug === activeBook ? { ...b, chapterCount: res.chapterCount } : b))
      }
      show('Book saved!')
    } catch (e) { show('Error: ' + e.message, 'error') }
  }

  const handleSearch = (q) => {
    setSearchQ(q)
    if (searchTimer.current) clearTimeout(searchTimer.current)
    if (!q.trim()) { setSearchResults(null); return }
    searchTimer.current = setTimeout(async () => {
      try { setSearchResults(await api.search(q)) }
      catch { setSearchResults([]) }
    }, 250)
  }

  const handleCreatePage = (event) => {
    confirmNavigation(() => openDialog('create', event.currentTarget))
  }

  const handleDeletePage = (name, event) => {
    confirmNavigation(() => openDialog('delete', event.currentTarget))
  }

  const handleDuplicatePage = (event) => {
    if (!activePage) return
    confirmNavigation(() => openDialog('duplicate', event.currentTarget))
  }

  const handleRenamePage = (event) => {
    if (!activePage) return
    confirmNavigation(() => openDialog('rename', event.currentTarget))
  }

  const jumpToPage = useCallback((name, lang) => {
    confirmNavigation(() => {
      setPendingLang(lang || null)
      setTab('pages')
      openPage(name)
    })
  }, [])

  const filteredPages = searchResults
    ? pages.filter(p => searchResults.some(r => r.name === p.name))
    : pages.filter(p => p.name.toLowerCase().includes(searchQ.toLowerCase()))

  const filteredBooks = books.filter(b =>
    (b.title || b.slug).toLowerCase().includes(bookSearchQ.toLowerCase()) ||
    (b.description || '').toLowerCase().includes(bookSearchQ.toLowerCase())
  )

  const activePageMeta = activePage ? pages.find(p => p.name === activePage) : null
  const canRenameActive = !!activePageMeta?.canRename

  const activeBookMeta = activeBook ? books.find(b => b.slug === activeBook) : null

  return (
    <div className="app-layout">
      {mobileOpen && <div className="sidebar-scrim" onClick={() => setMobileOpen(false)} />}
      {/* Sidebar */}
      <aside className={'sidebar' + (mobileOpen ? ' open' : '')}>
        <div className="sidebar-brand">
          <div className="sidebar-logo">K</div>
          <div>
            <div className="sidebar-title">KQCMM</div>
            <div className="sidebar-subtitle">Admin Panel</div>
          </div>
        </div>

        <nav className="sidebar-tabs">
          {TABS.map(t => (
            <button key={t.key}
              className={'sidebar-tab' + (tab === t.key ? ' active' : '')}
              onClick={() => confirmNavigation(() => { setEditorStatus({ dirty: false, saving: false }); setTab(t.key) })}
              title={t.desc}>
              {t.label}
            </button>
          ))}
        </nav>

        {tab === 'pages' && (
          <div className="sidebar-pages">
            <div className="sidebar-search">
              <span className="search-icon">🔍</span>
              <input
                placeholder="Search pages..."
                value={searchQ}
                onChange={e => handleSearch(e.target.value)}
                className="search-input"
              />
            </div>
            <div className="page-list">
              {filteredPages.map(p => (
                <button key={p.name}
                  className={'page-item' + (activePage === p.name ? ' active' : '')}
                  onClick={() => openPage(p.name)}>
                  <span className="page-icon">{p.custom ? '🆕' : '📄'}</span>
                  <span className="page-item-name">{p.name}</span>
                  {p.custom && <span className="page-item-tag" title="Custom page (public via generic renderer)">custom</span>}
                </button>
              ))}
              {filteredPages.length === 0 && (
                <div className="page-empty">No pages found</div>
              )}
            </div>
            <button className="btn-create" onClick={handleCreatePage}>
              + New Page
            </button>
          </div>
        )}

        {tab === 'books' && (
          <div className="sidebar-pages">
            <div className="sidebar-search">
              <span className="search-icon">🔍</span>
              <input
                placeholder="Search books..."
                value={bookSearchQ}
                onChange={e => setBookSearchQ(e.target.value)}
                className="search-input"
              />
            </div>
            <div className="page-list">
              {filteredBooks.map(b => (
                <button key={b.slug}
                  className={'page-item' + (activeBook === b.slug ? ' active' : '')}
                  onClick={() => openBook(b.slug)}>
                  <span className="page-icon">📚</span>
                  <span className="page-item-name">{b.title || b.slug}</span>
                  {b.chapterCount !== undefined && <span className="page-item-tag">{b.chapterCount} ch</span>}
                  {b.status === 'coming-soon' && <span className="page-item-tag" title="Coming soon">soon</span>}
                </button>
              ))}
              {filteredBooks.length === 0 && (
                <div className="page-empty">No books found</div>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Main */}
      <main className="main-area">
        <header className="toolbar">
          <button className="btn btn-ghost menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu">☰</button>
          <h1 className="toolbar-title">
            {tab === 'pages' && (activePage || 'Select a page')}
            {tab === 'pages' && activePageMeta?.route && (
              <span className="toolbar-subtitle">/{activePageMeta.route.replace(/^\//, '')}</span>
            )}
            {tab === 'books' && (activeBookMeta?.title || activeBook || 'Select a book')}
            {tab === 'books' && activeBook && (
              <span className="toolbar-subtitle">/books/{activeBook}</span>
            )}
            {tab === 'home' && 'Home Tiles Editor'}
            {tab === 'nav' && 'Navigation Editor'}
            {tab === 'strings' && 'Strings Editor'}
            {tab === 'lang' && 'Translation Manager'}
            {tab === 'calendar' && 'Hijri Calendar Editor'}
            {tab === 'ga4' && 'GA4 Analytics'}
            {tab === 'settings' && 'Settings'}
          </h1>
          {tab === 'pages' && activePage && (
            <div className="toolbar-actions">
              <span className={'status-badge ' + (dirty ? 'unsaved' : 'saved')}>
                {dirty ? '● Unsaved' : 'Saved'}
              </span>
              <button className="btn btn-ghost" onClick={handleDuplicatePage} title="Duplicate this page">
                📋 Duplicate
              </button>
              {canRenameActive && (
                <button className="btn btn-ghost" onClick={handleRenamePage} title="Rename this page (slug + route)">
                  ✏️ Rename
                </button>
              )}
              <button className="btn btn-danger" onClick={event => handleDeletePage(activePage, event)}>
                🗑 Delete
              </button>
              <button className="btn btn-primary" onClick={savePage} disabled={!dirty}>
                💾 Save
              </button>
            </div>
          )}
          {tab === 'books' && activeBook && (
            <div className="toolbar-actions">
              <span className={'status-badge ' + (dirty ? 'unsaved' : 'saved')}>
                {dirty ? '● Unsaved' : 'Saved'}
              </span>
              <button className="btn btn-primary" onClick={saveBook} disabled={!dirty}>
                💾 Save
              </button>
            </div>
          )}
          {tab !== 'pages' && tab !== 'books' && editorState && editorRefFor(tab) && (
            <div className="toolbar-actions">
              <span className={'status-badge ' + (editorState.dirty ? 'unsaved' : 'saved')}>
                {editorState.dirty ? '● Unsaved' : 'Saved'}
              </span>
              <button className="btn btn-primary" onClick={handleHeaderSave} disabled={!editorState.dirty || editorState.saving}>
                {editorState.saving ? 'Saving…' : '💾 Save'}
              </button>
            </div>
          )}
        </header>

        <div className="content-area">
          {tab === 'pages' && activePage && pageData && (
            <ContentEditor data={pageData} onChange={d => { setPageData(d); setDirty(true) }} pageName={activePage} initialLang={pendingLang} />
          )}
          {tab === 'pages' && !activePage && (
            <div className="empty-state">
              <div className="empty-icon">📄</div>
              <div className="empty-text">Select a page from the sidebar to start editing</div>
              <div className="empty-hint">Choose from the list on the left, or create a new page</div>
            </div>
          )}
          {tab === 'books' && activeBook && bookData && (
            <ContentEditor data={bookData} onChange={d => { setBookData(d); setDirty(true) }} pageName={activeBook} />
          )}
          {tab === 'books' && !activeBook && (
            <div className="empty-state">
              <div className="empty-icon">📚</div>
              <div className="empty-text">Select a book from the sidebar to start editing</div>
              <div className="empty-hint">Choose a book from the Hajee Mahboob Kassim library</div>
            </div>
          )}
          {tab === 'home' && <HomeEditor ref={homeRef} api={api} show={show} onStatusChange={handleEditorStatusChange} />}
          {tab === 'nav' && <NavEditor ref={navRef} api={api} show={show} onStatusChange={handleEditorStatusChange} />}
          {tab === 'strings' && <StringsEditor ref={stringsRef} api={api} show={show} onStatusChange={handleEditorStatusChange} />}
          {tab === 'lang' && <LanguageEditor api={api} pages={pages} show={show} onJumpToPage={jumpToPage} />}
          {tab === 'calendar' && <CalendarEditor ref={calendarRef} api={api} show={show} onStatusChange={handleEditorStatusChange} />}
          {tab === 'ga4' && <GA4Editor api={api} show={show} />}
          {tab === 'settings' && <SettingsEditor ref={settingsRef} api={api} show={show} onStatusChange={handleEditorStatusChange} />}
        </div>
      </main>

      <div className={'toast ' + (toast ? 'show ' + toastType : '')} role={toastType === 'error' ? 'alert' : 'status'} aria-live="polite">{toast}</div>
      {dialog === 'create' && (
        <Modal title="Create new page" onClose={closeDialog}
          actions={<><button className="btn btn-ghost" onClick={closeDialog}>Cancel</button><button className="btn btn-primary" onClick={submitDialog} disabled={dialogBusy}>Create</button></>}>
          <div className="field-group"><label className="field-label" htmlFor="page-name">Page name</label><input id="page-name" className="field-input" value={dialogValue} onChange={e => setDialogValue(e.target.value)} placeholder="my-new-page" autoComplete="off" /><small className="field-help">Lowercase letters, numbers, and hyphens.</small></div>
          <div className="field-group"><label className="field-label" htmlFor="page-template">Template</label><select id="page-template" className="field-select" value={dialogTemplate} onChange={e => setDialogTemplate(e.target.value)}><option value="">Plain sections</option><option value="dua">Duas layout</option><option value="fateha">Fateha master-child layout</option></select></div>
          {dialogError && <p className="form-error" role="alert">{dialogError}</p>}
        </Modal>
      )}
      {dialog === 'duplicate' && (
        <Modal title="Duplicate page" onClose={closeDialog}
          actions={<><button className="btn btn-ghost" onClick={closeDialog}>Cancel</button><button className="btn btn-primary" onClick={submitDialog} disabled={dialogBusy}>Duplicate</button></>}>
          <p className="modal-context">Copying <strong>{activePage}</strong></p><div className="field-group"><label className="field-label" htmlFor="duplicate-name">New page name</label><input id="duplicate-name" className="field-input" value={dialogValue} onChange={e => setDialogValue(e.target.value)} /></div>{dialogError && <p className="form-error" role="alert">{dialogError}</p>}
        </Modal>
      )}
      {dialog === 'delete' && (
        <Modal title="Delete page?" danger onClose={closeDialog}
          actions={<><button className="btn btn-ghost" onClick={closeDialog}>Cancel</button><button className="btn btn-danger" onClick={submitDialog} disabled={dialogBusy}>Delete permanently</button></>}>
          <p className="modal-context">This will permanently delete <strong>{activePage}</strong>. This action cannot be undone.</p>{dialogError && <p className="form-error" role="alert">{dialogError}</p>}
        </Modal>
      )}
      {dialog === 'rename' && (
        <Modal title="Rename page" onClose={closeDialog}
          actions={<><button className="btn btn-ghost" onClick={closeDialog}>Cancel</button><button className="btn btn-primary" onClick={submitDialog} disabled={dialogBusy}>Rename</button></>}>
          <p className="modal-context">Rename <strong>{activePage}</strong> to a new slug.</p>
          <div className="field-group">
            <label className="field-label" htmlFor="rename-name">New slug</label>
            <input id="rename-name" className="field-input" value={dialogValue} onChange={e => setDialogValue(e.target.value)} placeholder="my-new-page" autoComplete="off" />
            <small className="field-help">Lowercase letters, numbers, and hyphens only. This renames the file <code>{activePage}.json</code> and the public route to <code>/{dialogValue || '…'}</code>.</small>
          </div>
          <div className="field-group">
            <small className="field-help">⚠️ The old URL <code>/{activePage}</code> will keep working as a redirect. You must rebuild and redeploy the app for the new route to go live.</small>
          </div>
          {dialogError && <p className="form-error" role="alert">{dialogError}</p>}
        </Modal>
      )}
    </div>
  )
}
