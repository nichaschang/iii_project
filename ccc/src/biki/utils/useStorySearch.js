import { useEffect, useState } from 'react'
import axios from 'axios'


export default function useStorySearch(pageNumber, sortName, tag, search){

    const [loading, setLoading] = useState(true)
    const [hasMore, setHasMore] = useState(false)
    const [stories, setStories] = useState([])
    const [error, setError] = useState(false)
    const [stryTotal, setStryTotal] = useState(0)
    const [showBtn, setShowBtn] = useState(false)

    useEffect(()=>{
        // console.log('tag', tag)
        setLoading(true)
        setError(false)
        // console.log('page or sortname has been changed')

        // let cancel;

        // 2026 修正：改用 URLSearchParams 組查詢字串並編碼，標籤（分類）與關鍵字可同時套用；
        // 原本直接把 location.search 接在網址後面，關鍵字沒有編碼，組合條件時容易出錯
        const params = new URLSearchParams()
        const tagValue = tag ? new URLSearchParams(tag).get('tag') : null
        if(tagValue) params.set('tag', tagValue)
        if(sortName) params.set('orderby', sortName)
        if(search && search.trim()) params.set('key', search.trim())
        const qs = params.toString()
        let url = `http://localhost:5500/stories/${pageNumber}` + (qs ? `?${qs}` : '')
        // 2026 修正：條件改變後，舊條件的回應晚到時丟棄，避免不同搜尋條件的結果混在一起
        let ignore = false


        axios({
            method: 'GET',
            url: url,
            headers: {
                'content-type': 'application/json'
            }
        }).then(response=>{
            if(ignore) return
            // console.log(response)
            setStories(prevStories=>{
                return [...prevStories, ...response.data.data]
            })
            setStryTotal(response.data.stryTotal)
            // 2026 修正：用這次回傳的總數判斷是否還有下一頁（原本用上一次的 stryTotal，搜尋後按鈕顯示錯誤）
            const more = pageNumber * 15 < response.data.stryTotal
            setHasMore(more)
            setShowBtn(more)
            setLoading(false)
        }).catch(err=>{
            // if(axios.isCancel(err)) return
            console.log('error:', err)
            setError(true)
            // return;
        })
        // return ()=> cancel()
        return ()=>{ ignore = true }

    }, [pageNumber, sortName, tag, search])

    useEffect(()=>{
        // if(sortName){
            // console.log('resetting stories..')
            setStories([])
        // }
    }, [sortName, tag, search])

    return {loading, hasMore, stories, stryTotal, showBtn, error}
}