import React, { useState, useEffect } from 'react'

// 2026 修正：分類頁商品一次全部列出（最多 70 多件）太長，改成分頁
export function usePagination(list, perPage, resetDeps) {
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(list.length / perPage))
  // 篩選、排序或換分類時回到第一頁
  useEffect(() => {
    setPage(1)
  }, resetDeps) // eslint-disable-line react-hooks/exhaustive-deps
  const current = Math.min(page, totalPages)
  const pageItems = list.slice((current - 1) * perPage, current * perPage)
  return { page: current, setPage, totalPages, pageItems, total: list.length, perPage }
}

// 頁碼太多時中間用 … 省略
function pageNumbers(current, total) {
  const pages = []
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - current) <= 1) {
      pages.push(p)
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…')
    }
  }
  return pages
}

function Pagination({ pager, scrollTargetSelector }) {
  if (pager.totalPages <= 1) return null
  const go = p => {
    if (p < 1 || p > pager.totalPages || p === pager.page) return
    pager.setPage(p)
    const el = scrollTargetSelector && document.querySelector(scrollTargetSelector)
    if (el) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 140, behavior: 'smooth' })
    }
  }
  const from = (pager.page - 1) * pager.perPage + 1
  const to = Math.min(pager.page * pager.perPage, pager.total)
  return (
    <nav className="chin-pagination" aria-label="商品分頁">
      <span className="chin-pagination-info">第 {from}–{to} 件，共 {pager.total} 件</span>
      <div className="chin-pagination-pages">
        <button type="button" onClick={() => go(pager.page - 1)} disabled={pager.page === 1} aria-label="上一頁">‹</button>
        {pageNumbers(pager.page, pager.totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap${i}`} className="chin-pagination-gap">…</span>
          ) : (
            <button
              type="button"
              key={p}
              className={p === pager.page ? 'active' : ''}
              aria-current={p === pager.page ? 'page' : undefined}
              onClick={() => go(p)}
            >
              {p}
            </button>
          )
        )}
        <button type="button" onClick={() => go(pager.page + 1)} disabled={pager.page === pager.totalPages} aria-label="下一頁">›</button>
      </div>
    </nav>
  )
}

export default Pagination
