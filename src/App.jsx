import { useEffect, useState } from 'react'

// 자동 배포 시연: 이 문구를 바꿔 push하면 CI/CD가 새 이미지를 빌드해 배포하고 화면 문구가 바뀐다
const RELEASE_NOTE = '완료율 막대 추가'

// 빌드할 때 vite.config.js의 define이 박아 넣는 값 (이미지마다 다르다)
const APP_VERSION = __APP_VERSION__
const BUILD_TAG = __BUILD_TAG__

const STORAGE_KEY = 'demo-app.todos'
const FILTERS = [
  ['all', '전체'],
  ['active', '할 일'],
  ['done', '완료'],
]

// 할 일은 브라우저(localStorage)에 저장한다. 서버는 정적 파일만 주므로 Pod가 여러 개여도 상태가 없다
function loadTodos() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

// http로 접속하면(보안 컨텍스트가 아니면) crypto.randomUUID를 쓸 수 없어 id를 직접 만든다
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export default function App() {
  const [todos, setTodos] = useState(loadTodos)
  const [text, setText] = useState('')
  const [filter, setFilter] = useState('all')
  const [server, setServer] = useState(null)

  // 목록이 바뀔 때마다 브라우저에 저장한다
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
    } catch {
      // 저장소를 쓸 수 없는 환경이면 저장하지 않는다
    }
  }, [todos])

  // 어느 Pod·노드·트랙이 응답했는지 nginx의 /api/info에서 받아 온다 (컨테이너가 뜰 때 정해지는 값)
  const loadServer = () => {
    fetch('/api/info', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(setServer)
      .catch(() => setServer(null))
  }
  useEffect(() => {
    loadServer()
  }, [])

  const addTodo = (e) => {
    e.preventDefault()
    const title = text.trim()
    if (!title) return
    setTodos((prev) => [...prev, { id: newId(), title, done: false }])
    setText('')
  }
  const toggleTodo = (id) =>
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
  const removeTodo = (id) => setTodos((prev) => prev.filter((t) => t.id !== id))
  const clearDone = () => setTodos((prev) => prev.filter((t) => !t.done))

  const visible = todos.filter((t) => (filter === 'all' ? true : filter === 'done' ? t.done : !t.done))
  const left = todos.filter((t) => !t.done).length
  // 완료 개수와 비율 (완료율 막대에 표시)
  const done = todos.length - left
  const pct = todos.length ? Math.round((done / todos.length) * 100) : 0
  const track = server?.track ?? 'local'

  return (
    <main className={`app track-${track}`}>
      <header>
        <h1>할 일 목록 v3</h1>
        <span className="badge">{track}</span>
      </header>
      <p className="note">배포 메모: {RELEASE_NOTE}</p>

      {/* 완료율 막대: 트랙 색(파랑·주황)과 섞이지 않게 초록으로 */}
      <div className="progress" aria-label={`완료율 ${pct}%`}>
        <div className="fill" style={{ width: `${pct}%` }} />
        <span>
          {done}/{todos.length} 완료 · {pct}%
        </span>
      </div>

      <form className="add" onSubmit={addTodo}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="할 일을 입력하고 Enter"
          aria-label="할 일"
          maxLength={100}
        />
        <button type="submit">추가</button>
      </form>

      <ul className="list">
        {visible.map((t) => (
          <li key={t.id} className={t.done ? 'done' : ''}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => toggleTodo(t.id)} />
              <span>{t.title}</span>
            </label>
            <button className="remove" onClick={() => removeTodo(t.id)} aria-label={`${t.title} 삭제`}>
              삭제
            </button>
          </li>
        ))}
        {visible.length === 0 && <li className="empty">항목이 없어요</li>}
      </ul>

      <div className="bar">
        <span>남은 일 {left}개</span>
        <div className="filters">
          {FILTERS.map(([key, label]) => (
            <button key={key} className={filter === key ? 'on' : ''} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
        <button onClick={clearDone} disabled={!todos.some((t) => t.done)}>
          완료 지우기
        </button>
      </div>

      <footer>
        <div>
          버전 {APP_VERSION} · 빌드 {BUILD_TAG}
        </div>
        <div>
          {server
            ? `응답 Pod ${server.pod} · 노드 ${server.node} · Pod IP ${server.podIP}`
            : '서버 정보 없음 (로컬 개발 서버)'}
          <button className="link" onClick={loadServer}>
            다시 확인
          </button>
        </div>
      </footer>
    </main>
  )
}
