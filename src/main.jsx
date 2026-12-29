import { useFinder } from './ui'
import { useState as S, useEffect as E, useMemo as M, useRef as R } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Boundary,
  Workspace,
  Dialog,
  Btn,
  Tag,
  Link,
  Heading,
  Field,
  Section,
  Blank,
  Switches,
  SearchBox,
  FileBtn,
  Meter,
  useKeys,
  useApp,
  form,
  required,
} from './ui'
import {
  uid,
  localDay,
  dateText,
  daysLeft,
  countdown,
  clock,
  safeURL,
  download,
  csv,
  textOf,
  replaceBy,
  clamp,
  repoLink,
} from './data'
import './app.css'

import {
  Radar,
  BookMarked,
  NotepadText,
  Network,
  ArrowRight,
  Download,
  Search,
  Bookmark,
  Check,
  Plus,
  Link2,
  Upload,
  FileUp,
  Pencil,
  Trash2,
  X,
  Tags,
  RefreshCw,
  BookOpen,
  FileText,
  Star,
  Copy,
} from 'lucide-react'
import {
  demo,
  empty,
  validate,
  compare,
  citeKey,
  uniqueKey,
  validKey,
  bib,
  parseImport,
  same,
  searchWorks,
  statuses,
  paper,
} from './model'
import { readDocument, docs } from './reader'
const nav = [
  ['find', '文献検索', Radar],
  ['papers', 'ライブラリ', BookMarked],
  ['compare', '原稿と照合', NotepadText],
  ['ideas', 'テーマ探索', Network],
]
const guide = [
  [
    '探す',
    'キーワードやDOIを入力してCrossrefを検索。条件を保存すると、次回は検索語をクリックして再利用できます。',
  ],
  ['残す', '文献を保存して、読む予定や引用候補として整理します。BibTeX・RISにも対応しています。'],
  [
    '比べる',
    '原稿を貼り付けるかファイルを開くと共通語の多い段落と文献が並びます。日英の対応語を使う場合は用語リストを確認してください。',
  ],
  ['検討する', 'タグを手がかりにテーマを掛け合わせて、次の文献検索につなげます。'],
]
const privacy = '検索時のみ入力した検索語・条件をCrossrefへ送ります。保存した原稿は検索に送信しません。'
import { report, glossary } from './model'
function App() {
  const { data: d, page, go, set, notify, fail } = useApp(),
    [q, Q] = S(''),
    [acm, C] = S(false),
    [since, Y] = S(''),
    [recent, N] = S(false),
    [busy, B] = S(false),
    [list, L] = S(null),
    [error, err] = S(''),
    [needle, F] = S(''),
    [state, H] = S(''),
    [edit, A] = S(null),
    [imports, I] = S(null),
    [focus, P] = S(''),
    [tags, G] = S([]),
    [draft, D] = S(d.draft),
    [pending, Z] = S(false),
    [unseen, Only] = S(false),
    [bil, Bil] = S(true),
    [byDraft, rankFirst] = S(false),
    [maxBooks, moreBooks] = S(40),
    [maxHits, moreHits] = S(25)
  const condition = (word) => d.filters?.find((row) => row.word === word)
  const loadQuery = (word) => {
    const f = condition(word)
    Q(word)
    C(!!f?.acm)
    Y(f?.since || '')
    N(!!f?.recent)
  }
  const fresh = list?.items.filter((p) => !d.papers.some((x) => same(x, p))) || []
  E(() => {
    D(d.draft)
  }, [d.draft])
  E(() => moreBooks(40), [state, needle])
  E(() => moreHits(25), [bil, d.draft])
  const library = d.papers,
    tagset = Array.from(new Set(library.flatMap((p) => p.tags)))
  const visible = library.filter(
    (p) =>
      (!state || p.status === state) &&
      [p.title, p.authors, p.year, p.doi, p.note, p.abstract, ...p.tags, p.venue, citeKey(p)]
        .join(' ')
        .toLowerCase()
        .includes(needle.trim().toLowerCase()),
  )
  const ranking = M(
    () => (page === 'compare' ? compare(d.draft, library, bil) : []),
    [page, d.draft, library, bil],
  )
  const remoteMatches = M(
    () => (d.draft && list ? compare(d.draft, list.items, bil) : []),
    [list, d.draft, bil],
  )
  const remoteOrder = byDraft && d.draft ? remoteMatches.map((x) => x.paper) : list?.items || []
  const shownSearch = unseen ? remoteOrder.filter((p) => fresh.includes(p)) : remoteOrder
  const hitCount = ranking.filter((x) => x.match).length
  async function copyCitation(p) {
    const text = '\\cite{' + citeKey(p) + '}'
    try {
      await navigator.clipboard.writeText(text)
      notify('コピーしました　' + text)
    } catch {
      window.prompt('引用コマンドを選択してコピーしてください', text)
    }
  }
  async function search(e) {
    e.preventDefault()
    if (!q.trim() || busy) return
    Only(false)
    B(true)
    err('')
    L(null)
    try {
      const items = await searchWorks(q, { acm, since, newest: recent })
      L({ items, text: q.trim() })
    } catch (e) {
      err(
        e.name === 'TimeoutError'
          ? '時間がかかっています。もう一度お試しください。'
          : e instanceof TypeError
            ? '検索先に接続できません。通信を確認するか、手元の文献を取り込んでください。'
            : e.message,
      )
    } finally {
      B(false)
    }
  }
  function add(rows) {
    const all = [...library],
      news = []
    const keys = new Set(library.map(citeKey))
    let changed = 0
    for (const p of rows) {
      if (!all.some((v) => same(v, p))) {
        const item = uniqueKey(p, keys)
        if (citeKey(p) !== citeKey(item)) changed++
        all.push(item)
        news.push(item)
      }
    }
    if (news.length) set({ ...d, papers: [...news, ...library] })
    notify(
      news.length +
        '件を追加' +
        (changed ? ' ・ 重複キーを変更 ' + changed + '件' : '') +
        (rows.length > news.length ? ' ・ 重複 ' + (rows.length - news.length) + '件を除外' : ''),
    )
    I(null)
  }
  function save(fd) {
    const x = form(fd)
    required(x.title)
    if (x.url && !safeURL(x.url)) throw Error('http または https のURLを入力してください。')
    if (x.citekey && !validKey(x.citekey))
      throw Error(
        '引用キーには文字・数字・ハイフン・アンダースコア・ピリオドなどを指定できます。空白は使えません。',
      )
    const p = paper({ ...edit, ...x })
    if (library.some((r) => r.id !== p.id && citeKey(r) === citeKey(p)))
      throw Error('引用キーが重複しています。別のキーを指定してください。')
    if (library.some((r) => r.id !== p.id && same(r, p)))
      throw Error('同じDOIまたはタイトルの文献が既にあります。')
    set({ ...d, papers: replaceBy(library, p) })
    A(null)
    notify('文献を保存しました')
  }
  const reading = (p) => (p.doi && /^10\.\d+\/.+/.test(p.doi) ? 'https://doi.org/' + p.doi : p.url)
  const selectPaper = (p) => {
    A(p)
  }
  function row(p, remote = false) {
    const saved = remote ? library.find((v) => same(v, p)) : p
    const match = remote && remoteMatches.find((r) => r.paper.id === p.id)?.match
    return (
      <article key={p.id} className="stack compact">
        <div className="between">
          <small>{[p.year, p.venue].filter(Boolean).join(' ・ ') || '掲載情報なし'}</small>
          {saved && <Tag tone={saved.status === '引用候補' ? 'green' : 'gray'}>{saved.status}</Tag>}
        </div>
        <button className="paper-title" onClick={() => selectPaper(saved || p)}>
          {p.title}
        </button>
        <p className="muted bookline">{p.authors || '著者情報なし'}</p>
        {p.abstract && (
          <details>
            <summary>抄録</summary>
            <p>{p.abstract}</p>
          </details>
        )}
        {match && (
          <details className="matched-reading">
            <summary>
              原稿の区間 {match.index + 1} と共通　{match.overlap.slice(0, 3).join('、')}
              {match.score > 3 ? ' ほか' + (match.score - 3) + '語' : ''}
            </summary>
            <p className="pre">{match.text}</p>
            <small>
              {p.abstract ? '題名・抄録' : '題名のみ'}
              を照合しました。対象、方法、評価条件の違いを原文で確認してください。
            </small>
          </details>
        )}
        {p.note && <p className="reading pre">{p.note}</p>}
        <div className="between">
          <div className="row tight">
            {reading(p) && <Link href={reading(p)}>原文へ</Link>}
            {p.tags.map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
          {saved ? (
            <div className="row tight">
              <select
                aria-label={p.title + 'のステータス'}
                value={saved.status}
                onChange={(e) =>
                  set({ ...d, papers: replaceBy(library, { ...saved, status: e.target.value }) })
                }
              >
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <Btn
                icon={Copy}
                variant="ghost small"
                title={citeKey(saved)}
                onClick={() => copyCitation(saved)}
              >
                引用をコピー
              </Btn>
              <Btn variant="ghost icon" aria-label="文献を編集" icon={Pencil} onClick={() => A(saved)} />
            </div>
          ) : (
            <Btn icon={Bookmark} variant="soft" onClick={() => add([p])}>
              保存
            </Btn>
          )}
        </div>
      </article>
    )
  }
  const input = (
    <FileBtn
      accept=".bib,.ris,.txt"
      onFile={async (f) => {
        const papers = parseImport(await textOf(f, 3))
        if (!papers.length) throw Error('タイトルを含むBibTeXまたはRISを指定してください。')
        if (papers.length > 1500) throw Error('1,500件以内に分けて読み込んでください。')
        I(papers)
      }}
    >
      BibTeX / RIS
    </FileBtn>
  )
  const manual = (
    <Btn variant="primary" icon={Plus} onClick={() => A(paper({}))}>
      手動で追加
    </Btn>
  )
  const toLib = () => {
    F('')
    H('')
    go('papers')
  }
  const liveTags = tags.filter((t) => tagset.includes(t))
  useFinder(() => [
    ...library.map((r) => ({
      label: r.title,
      type: '文献',
      text: [r.authors, r.venue, r.doi, ...r.tags, r.note].join(' '),
      action: () => A(r),
    })),
    ...d.queries.map((t) => ({
      label: t,
      type: '検索語',
      action: () => {
        loadQuery(t)
        go('find')
      },
    })),
  ])
  return (
    <>
      {page === 'find' && (
        <>
          <Heading title="文献を探す" note="著者名、タイトル、キーワード、DOIから関連文献を探します。">
            {input}
            {manual}
          </Heading>
          <div className="stack">
            <form onSubmit={search} className="radar-cover stack">
              <label className="search-label" htmlFor="terms">
                <Radar size={19} />
                Crossrefで検索
              </label>
              <div className="row">
                <div className="search">
                  <Search size={19} />
                  <input
                    id="terms"
                    type="search"
                    required
                    placeholder="例　programming feedback"
                    value={q}
                    onChange={(e) => Q(e.target.value)}
                    maxLength={300}
                  />
                </div>
                <Btn type="submit" variant="primary large" disabled={!q.trim() || busy}>
                  {busy ? '検索中…' : '検索する'}
                  <ArrowRight size={17} />
                </Btn>
                <Btn
                  icon={Star}
                  disabled={!q.trim()}
                  onClick={() => {
                    const word = q.trim()
                    set({
                      ...d,
                      queries: [word, ...d.queries.filter((v) => v !== word)],
                      filters: [
                        { word, since, acm, recent },
                        ...(d.filters || []).filter((v) => v.word !== word),
                      ],
                    })
                    notify('検索語・出版年・条件を保存しました')
                  }}
                >
                  {d.queries.includes(q.trim()) ? '条件を更新' : '検索条件を保存'}
                </Btn>
              </div>
              <div className="between">
                <div className="row">
                  <select aria-label="出版年" value={since} onChange={(e) => Y(e.target.value)}>
                    <option value="">すべての年</option>
                    {Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - i).map((y) => (
                      <option value={y} key={y}>
                        {y}年以降
                      </option>
                    ))}
                  </select>
                  <label className="check">
                    <input type="checkbox" checked={acm} onChange={(e) => C(e.target.checked)} />
                    ACM（10.1145）
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={recent} onChange={(e) => N(e.target.checked)} />
                    新しい順
                  </label>
                </div>
                <small>検索語・条件のみ外部送信</small>
              </div>
            </form>
            <div className="cols">
              <Section
                title={busy ? '文献を検索中' : list ? '「' + list.text + '」の結果' : '最近の保存文献'}
                actions={
                  list ? (
                    <Btn variant="small" onClick={() => L(null)}>
                      検索を閉じる
                    </Btn>
                  ) : (
                    <Btn variant="small" onClick={toLib}>
                      すべて表示
                    </Btn>
                  )
                }
              >
                {list?.items.length > 0 && (
                  <div className="between" style={{ marginBottom: 16 }}>
                    <label className="check">
                      <input type="checkbox" checked={unseen} onChange={(e) => Only(e.target.checked)} />
                      未保存のみ（{fresh.length} / {list.items.length}）
                    </label>
                    <Btn variant="small" onClick={() => I(fresh)} disabled={!fresh.length}>
                      未保存分をまとめて確認
                    </Btn>
                  </div>
                )}
                {list?.items.length > 0 && d.draft && (
                  <div className="notice stack compact" style={{ marginBottom: 14 }}>
                    <div className="between">
                      <b>原稿と共通語がある文献　{remoteMatches.filter((r) => r.match).length}件</b>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={byDraft}
                          onChange={(e) => rankFirst(e.target.checked)}
                        />
                        共通語の多い順
                      </label>
                    </div>
                    <small>
                      保存した原稿と端末内で比較。語の重なりだけでは研究の新規性は判断できません。
                    </small>
                  </div>
                )}
                {error && (
                  <p role="alert" className="notice red">
                    {error}
                  </p>
                )}
                {busy ? (
                  <Blank icon={Radar} title="Crossrefに問い合わせています" />
                ) : list?.items.length === 0 ? (
                  <Blank
                    title="文献が見つかりません"
                    note="検索語を短くするか、出版年やACMの条件を外してみてください。"
                  />
                ) : !list && !library.length ? (
                  <Blank
                    icon={BookOpen}
                    title="最初の文献を保存しましょう"
                    note="検索するか、お手元のBibTeX・RISファイルを開いてください。"
                  />
                ) : (
                  <div className="list papers">
                    {(list ? shownSearch : library.slice(0, 3)).map((p) => row(p, !!list))}
                    {list && unseen && !fresh.length && (
                      <p className="muted">検索結果はすべて保存済みです。</p>
                    )}
                  </div>
                )}
              </Section>
              <div className="stack">
                <Section title="保存した検索語">
                  {d.queries.length ? (
                    <div className="list">
                      {d.queries.map((x) => (
                        <div key={x} className="row nowrap">
                          <button
                            className="link grow wrap"
                            onClick={() => {
                              loadQuery(x)
                              document.getElementById('terms').focus()
                            }}
                          >
                            <Search size={14} />
                            <span>
                              {x}
                              {condition(x) && (
                                <small style={{ display: 'block', textAlign: 'left' }}>
                                  {[
                                    condition(x).acm ? 'ACM' : '全出版元',
                                    condition(x).since ? condition(x).since + '年以降' : '全年',
                                    condition(x).recent ? '新しい順' : '関連度順',
                                  ].join(' ・ ')}
                                </small>
                              )}
                            </span>
                          </button>
                          <Btn
                            icon={X}
                            variant="ghost icon"
                            aria-label={x + 'を削除'}
                            onClick={() =>
                              set({
                                ...d,
                                queries: d.queries.filter((y) => y !== x),
                                filters: (d.filters || []).filter((v) => v.word !== x),
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">繰り返し使う検索語を登録できます。</p>
                  )}
                </Section>
                <section className="hero stack">
                  <BookOpen />
                  <h2>原稿と照らし合わせる</h2>
                  <p>保存した{library.length}件と共通語のある段落を確認できます。</p>
                  <Btn onClick={() => go('compare')}>
                    原稿を開く <ArrowRight size={16} />
                  </Btn>
                </section>
                <small>
                  書誌情報の提供元　<Link href="https://www.crossref.org/">Crossref</Link>
                  。検索は最大20件。収録情報には欠落があり、本文や新規性の判定は含みません。
                </small>
              </div>
            </div>
          </div>
        </>
      )}
      {page === 'papers' && (
        <>
          <Heading
            title="ライブラリ"
            note={
              '保存済み ' +
              library.length +
              ' 件 ・ 引用候補 ' +
              library.filter((p) => p.status === '引用候補').length +
              ' 件'
            }
          >
            {input}
            {manual}
          </Heading>
          <Section className="stack">
            <div className="between">
              <SearchBox value={needle} set={F} placeholder="文献・メモ・タグを検索" />
              <select value={state} aria-label="状態で絞り込む" onChange={(e) => H(e.target.value)}>
                <option value="">全ステータス</option>
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <Btn
                disabled={!visible.length}
                icon={Download}
                onClick={() => download('library.bib', bib(visible))}
              >
                対象の{visible.length}件をBibTeX
              </Btn>
            </div>
            {tagset.length > 0 && (
              <div className="paper-cloud">
                {tagset.slice(0, 24).map((t) => (
                  <button key={t} onClick={() => F(needle === t ? '' : t)}>
                    #{t}
                  </button>
                ))}
              </div>
            )}
            {visible.length ? (
              <>
                <div className="list">{visible.slice(0, maxBooks).map((p) => row(p))}</div>
                {visible.length > maxBooks && (
                  <Btn onClick={() => moreBooks(maxBooks + 40)}>
                    さらに表示（残り{visible.length - maxBooks}件）
                  </Btn>
                )}
              </>
            ) : (
              <Blank title="文献がありません">
                <Btn onClick={() => go('find')}>文献検索へ</Btn>
              </Blank>
            )}
          </Section>
        </>
      )}
      {page === 'compare' && (
        <>
          <Heading title="原稿と照合" note="抄録・タイトル・タグと段落で一致した語を表示します。">
            <Btn
              icon={Download}
              disabled={!ranking.some((r) => r.match)}
              onClick={() => download('related-works.md', report(ranking))}
            >
              照合メモを保存
            </Btn>
            {pending ? (
              '読み込んでいます…'
            ) : (
              <FileBtn
                accept={docs}
                onFile={async (f) => {
                  Z(true)
                  try {
                    const s = await readDocument(f)
                    if (s.length > 150000) throw Error('照合する範囲を15万文字以内にしてください。')
                    D(s)
                    P('')
                    notify('読み込みました。「保存して照合」で反映します。')
                  } finally {
                    Z(false)
                  }
                }}
              >
                原稿を開く
              </FileBtn>
            )}
          </Heading>
          <div className="split">
            <Section className="stack sticky" title="原稿のテキスト">
              <label className="check">
                <input type="checkbox" checked={bil} onChange={(e) => Bil(e.target.checked)} />
                日英の研究用語を対応付ける
              </label>
              <details>
                <summary>用語リスト（{glossary.length}組）</summary>
                <p className="muted">{glossary.map((t) => t.join(' / ')).join('、')}</p>
              </details>
              <textarea
                className="draft-editor"
                spellCheck={false}
                aria-label="原稿"
                placeholder="空行で段落を区切って貼り付けてください"
                value={draft}
                maxLength={150000}
                onChange={(e) => D(e.target.value)}
              />
              <small>
                空行ごとに比較。各1,000文字・最大200区間。日本語と英語をまたぐ照合には両方の言語のタグを使います。
              </small>
              <div className="between">
                <Btn variant="ghost" onClick={() => D('')}>
                  入力を消す
                </Btn>
                <Btn
                  variant="primary"
                  disabled={pending}
                  onClick={() => {
                    set({ ...d, draft })
                    P('')
                    notify('照合しました')
                  }}
                >
                  保存して照合
                </Btn>
              </div>
              {draft !== d.draft && <Tag tone="amber">変更は未反映です</Tag>}
            </Section>
            <Section
              title="引用を検討する段落"
              actions={<Tag>{ranking.filter((r) => r.match).length}件が一致</Tag>}
            >
              <div className="stack">
                {!ranking.some((r) => r.match) ? (
                  <Blank
                    title="共通語のある文献がありません"
                    note="原稿や文献のタグを追加してください。"
                  >
                    <Btn onClick={toLib}>ライブラリを開く</Btn>
                  </Blank>
                ) : (
                  ranking
                    .filter((r) => r.match)
                    .slice(0, maxHits)
                    .map(({ paper: p, match, pairs }) => (
                      <article key={p.id} className="hit stack compact">
                        <button className="paper-title" onClick={() => A(p)}>
                          {p.title}
                        </button>
                        {(focus === p.id ? pairs : [match]).map((pair) => (
                          <div key={pair.index} className="reading stack compact">
                            <small>
                              区間 {pair.index + 1} ・ 共通語 {pair.score}件
                            </small>
                            <p className="pre">{pair.text}</p>
                            <div className="row tight">
                              {pair.overlap.slice(0, 15).map((w) => (
                                <Tag key={w}>{w}</Tag>
                              ))}
                            </div>
                          </div>
                        ))}
                        <div className="between">
                          {pairs.length > 1 && (
                            <Btn variant="small" onClick={() => P(focus === p.id ? '' : p.id)}>
                              {focus === p.id ? '折りたたむ' : '他の' + (pairs.length - 1) + '段落'}
                            </Btn>
                          )}
                          <Btn
                            icon={Bookmark}
                            variant="small"
                            disabled={p.status === '引用候補'}
                            onClick={() =>
                              set({ ...d, papers: replaceBy(library, { ...p, status: '引用候補' }) })
                            }
                          >
                            {p.status === '引用候補' ? '引用候補に保存済み' : '引用候補にする'}
                          </Btn>
                        </div>
                      </article>
                    ))
                )}
                {hitCount > maxHits && (
                  <Btn onClick={() => moreHits(maxHits + 25)}>
                    さらに表示（残り{hitCount - maxHits}件）
                  </Btn>
                )}
              </div>
            </Section>
          </div>
        </>
      )}
      {page === 'ideas' && (
        <>
          <Heading title="テーマ探索" note="2つのタグを選び、交点にある文献と次の検索語を探します。" />
          <div className="cols">
            <Section title="組み合わせるタグ" className="stack">
              {tagset.length ? (
                <div className="row">
                  {tagset.map((t) => (
                    <Btn
                      key={t}
                      aria-pressed={liveTags.includes(t)}
                      onClick={() =>
                        G(
                          liveTags.includes(t)
                            ? liveTags.filter((x) => x !== t)
                            : [...liveTags.slice(-1), t],
                        )
                      }
                    >
                      {t} ・ {library.filter((p) => p.tags.includes(t)).length}
                    </Btn>
                  ))}
                </div>
              ) : (
                <Blank title="文献にタグを追加してください">{manual}</Blank>
              )}
              {liveTags.length === 2 ? (
                <>
                  <div className="reading">
                    <small>問いのたたき台</small>
                    <h2>
                      {liveTags[0]}の場面で、{liveTags[1]}を取り入れると何が変わるか？
                    </h2>
                  </div>
                  <Btn
                    variant="primary"
                    onClick={() => {
                      Q(liveTags.join(' '))
                      L(null)
                      go('find')
                    }}
                  >
                    この組み合わせで検索画面へ
                  </Btn>
                  <h3>両方のタグが付いた文献</h3>
                  {library
                    .filter((p) => liveTags.every((t) => p.tags.includes(t)))
                    .map((p) => (
                      <button className="item" key={p.id} onClick={() => A(p)}>
                        {p.title}
                      </button>
                    ))}
                  {!library.some((p) => liveTags.every((t) => p.tags.includes(t))) && (
                    <p className="muted">
                      手元のライブラリにはありません。未研究であることを意味しません。
                    </p>
                  )}
                </>
              ) : (
                <p className="muted">あと{2 - liveTags.length}つ選択してください。</p>
              )}
            </Section>
            <Section title="各テーマの関連文献">
              <div className="list">
                {library
                  .filter((p) => liveTags.some((t) => p.tags.includes(t)))
                  .map((p) => (
                    <div key={p.id}>
                      <button className="paper-title" onClick={() => A(p)}>
                        {p.title}
                      </button>
                      <small>{p.tags.join(' ・ ')}</small>
                    </div>
                  ))}
                {!liveTags.length && <p className="muted">タグを選ぶと表示されます。</p>}
              </div>
            </Section>
          </div>
        </>
      )}
      {imports && (
        <Dialog
          title={imports.length + '件の文献を確認'}
          close={() => I(null)}
          submit={() => add(imports)}
          save="重複を除いて追加"
        >
          <ul>
            {imports.slice(0, 10).map((x) => (
              <li key={x.id}>{x.title}</li>
            ))}
          </ul>
          {imports.length > 10 && <small>ほか{imports.length - 10}件</small>}
        </Dialog>
      )}
      {edit && (
        <Dialog
          title="文献の詳細"
          close={() => A(null)}
          submit={save}
          extra={
            library.some((x) => x.id === edit.id) && (
              <Btn
                icon={Trash2}
                variant="ghost warning"
                onClick={() => {
                  if (confirm('この文献を削除しますか？')) {
                    set({ ...d, papers: library.filter((p) => p.id !== edit.id) })
                    A(null)
                  }
                }}
              >
                削除
              </Btn>
            )
          }
        >
          <Field label="タイトル">
            <input required name="title" defaultValue={edit.title} />
          </Field>
          <Field label="著者">
            <input name="authors" defaultValue={edit.authors} />
          </Field>
          <div className="grid2">
            <Field label="掲載先">
              <input name="venue" defaultValue={edit.venue} />
            </Field>
            <Field label="出版年">
              <input name="year" defaultValue={edit.year} />
            </Field>
          </div>
          <Field label="引用キー" hint="BibTeXとLaTeXの引用コマンドに使います。">
            <input name="citekey" maxLength="160" defaultValue={citeKey(edit)} />
          </Field>
          <Field label="DOI">
            <input name="doi" defaultValue={edit.doi} />
          </Field>
          <Field label="URL">
            <input name="url" type="url" defaultValue={edit.url} />
          </Field>
          <Field label="抄録">
            <textarea name="abstract" rows={5} defaultValue={edit.abstract} />
          </Field>
          <div className="grid2">
            <Field label="タグ（カンマ区切り）">
              <input name="tags" defaultValue={edit.tags.join(', ')} />
            </Field>
            <Field label="状態">
              <select name="status" defaultValue={edit.status}>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            label="自分の研究との違い・引用メモ"
            hint="研究の問い、参加者、手法、評価指標のどこが異なるかを残すと便利です。"
          >
            <textarea defaultValue={edit.note} name="note" />
          </Field>
        </Dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(
  <Boundary>
    <Workspace {...{ App, demo, empty, validate, nav, guide, privacy }} />
  </Boundary>,
)
