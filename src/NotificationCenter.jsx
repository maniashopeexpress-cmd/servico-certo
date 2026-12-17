import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function formatDate(value) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  }).format(new Date(value))
}

export default function NotificationCenter() {
  const [user, setUser] = useState(null)
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [loadingRequest, setLoadingRequest] = useState(false)
  const [requestError, setRequestError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setUser(data.session?.user ?? null)
    })
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => setUser(session?.user ?? null)
    )
    return () => {
      mounted = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setItems([])
      setOpen(false)
      return undefined
    }

    let active = true
    async function loadNotifications() {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, body, request_id, created_at, read_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30)
      if (!error && active) setItems(data ?? [])
    }
    loadNotifications()

    const channel = supabase
      .channel('notifications-' + user.id)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: 'user_id=eq.' + user.id
      }, payload => {
        if (!active) return
        setItems(current => [
          payload.new,
          ...current.filter(item => item.id !== payload.new.id)
        ].slice(0, 30))
      })
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [user])

  const unreadCount = items.filter(item => !item.read_at).length

  async function openRequest(notification) {
    setRequestError('')
    setSelectedRequest(null)
    setLoadingRequest(true)
    setOpen(false)

    if (!notification.read_at) {
      const readAt = new Date().toISOString()
      await supabase.from('notifications')
        .update({ read_at: readAt })
        .eq('id', notification.id)
        .eq('user_id', user.id)
      setItems(current => current.map(item =>
        item.id === notification.id ? { ...item, read_at: readAt } : item
      ))
    }

    if (!notification.request_id) {
      setRequestError('Esta notificação não está vinculada a um pedido.')
      setLoadingRequest(false)
      return
    }

    const { data, error } = await supabase
      .from('service_requests')
      .select('id, title, description, created_at, category:service_categories(name), neighborhood:neighborhoods(name)')
      .eq('id', notification.request_id)
      .maybeSingle()

    if (error || !data) {
      setRequestError('Não foi possível abrir este pedido. Ele pode não estar mais disponível.')
    } else {
      setSelectedRequest(data)
    }
    setLoadingRequest(false)
  }

  if (!user) return null

  return (
    <>
      <div className="notification-area">
        <button className="notification-bell" type="button"
          aria-label={'Notificações: ' + unreadCount + ' não lidas'}
          aria-expanded={open} onClick={() => setOpen(value => !value)}>
          <span aria-hidden="true">🔔</span>
          {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>

        {open && (
          <section className="notification-panel" aria-label="Suas notificações">
            <div className="notification-heading">
              <strong>Notificações</strong>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar notificações">×</button>
            </div>
            {items.length === 0 ? (
              <p className="notification-empty">Você ainda não tem notificações.</p>
            ) : (
              <div className="notification-list">
                {items.map(item => (
                  <button type="button" key={item.id}
                    className={'notification-item ' + (item.read_at ? '' : 'unread')}
                    onClick={() => openRequest(item)}>
                    <span className="notification-item-title">{item.title}</span>
                    <span className="notification-item-body">{item.body}</span>
                    <time dateTime={item.created_at}>{formatDate(item.created_at)}</time>
                  </button>
                ))}
              </div>
            )}
            <p className="notification-footnote">Os avisos aparecem aqui enquanto você estiver conectado ao Serviço Certo.</p>
          </section>
        )}
      </div>

      {(selectedRequest || loadingRequest || requestError) && (
        <div className="request-modal-backdrop" onClick={() => {
          setSelectedRequest(null)
          setRequestError('')
        }}>
          <section className="request-modal" role="dialog" aria-modal="true"
            aria-label="Detalhes do pedido" onClick={event => event.stopPropagation()}>
            <button className="request-modal-close" type="button"
              onClick={() => {
                setSelectedRequest(null)
                setRequestError('')
              }} aria-label="Fechar">×</button>
            {loadingRequest ? (
              <p>Carregando pedido...</p>
            ) : requestError ? (
              <p className="notification-error">{requestError}</p>
            ) : selectedRequest && (
              <>
                <span className="tag">NOVO PEDIDO</span>
                <h2>{selectedRequest.title}</h2>
                <p className="request-modal-meta">
                  {selectedRequest.category?.name ?? 'Serviço'} · {selectedRequest.neighborhood?.name ?? 'São Paulo'}
                </p>
                <p className="request-modal-description">{selectedRequest.description}</p>
                <small>Pedido #{selectedRequest.id} · {formatDate(selectedRequest.created_at)}</small>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
