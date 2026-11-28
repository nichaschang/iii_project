//---------------------------------------------------------------------------chin商品列表 ---------------------------------------
import { parsePrice } from '../utils/chinUtils' // 2026 修正：價格轉數字
//回傳showItems
export const showItems = val => {
  return { type: 'SHOW_ITEMS', value: val }
}
//跟node要資料
export const formServerItemsData = val => {
  return async dispatch => {
    const request = new Request(`http://localhost:5500/items/${val}`, {
      method: 'GET',
      credentials: 'include',
    })
    const res = await fetch(request)
    const data = await res.json()

    dispatch(showItems(data))
  }
}
//  I AM YOUR FATHER
export const showRANDItemId = val => {
  return { type: 'SHOW_RAND_ITEMID', value: val }
}

export const commidtyRANDItemId = val => {
  return async dispatch => {
    const request = new Request(`http://localhost:5500/items/allitems`, {
      method: 'GET',
      credentials: 'include',
    })
    const res = await fetch(request)
    const data = await res.json()
    // await console.log('lllllll', data)
    dispatch(showRANDItemId(data))
  }
}

//回傳showItemId
export const showItemId = val => {
  return { type: 'SHOW_ITEMID', value: val }
}
export const commidtyItemId = val => {
  return async dispatch => {
    const request = new Request(`http://localhost:5500/items/commidty/${val}`, {
      method: 'GET',
      credentials: 'include',
    })
    const res = await fetch(request)
    const data = await res.json()
    dispatch(showItemId(data))
  }
}
//回傳showMultipleItemId
export const showMultipleItemId = val => {
  return { type: 'SHOW_MULTIPLE', value: val }
}
export const multiple_imagesItemId = val => {
  return async dispatch => {
    const request = new Request(
      `http://localhost:5500/items/multiple_images/${val}`,
      {
        method: 'GET',
        credentials: 'include',
      }
    )
    const res = await fetch(request)
    const data = await res.json()
    dispatch(showMultipleItemId(data))
  }
}
//-------------商品排序-------------//
// 2026 修正：itemPrice/itemQty 是字串，改成數字比較；先複製陣列再排序，不直接改 store 裡的陣列
export const PriceHightToLow = val => {
  return dispatch => {
    dispatch(showItems([...val].sort((a, b) => parsePrice(b.itemPrice) - parsePrice(a.itemPrice))))
  }
}

export const PriceLowToHight = val => {
  return dispatch => {
    dispatch(showItems([...val].sort((a, b) => parsePrice(a.itemPrice) - parsePrice(b.itemPrice))))
  }
}

// 2026 修正：items 表沒有 created_at，「最新商品」改用 itemId 由大到小
export const NewTimeSort = val => {
  return dispatch => {
    dispatch(showItems([...val].sort((a, b) => b.itemId - a.itemId)))
  }
}
//itemQty商品數量
export const HotItemsSort = val => {
  return dispatch => {
    // 2026 修正：數字比較（原本字串比較 "965" > "1000"）
    dispatch(showItems([...val].sort((a, b) => Number(a.itemQty) - Number(b.itemQty))))
  }
}
export const AllItemsSort = val => {
  return dispatch => {
    dispatch(showItems([...val].sort((a, b) => a.itemId - b.itemId)))
  }
}

//list品牌

export const ListItemName = (obj, val) => {
  if (obj.isChecked) {
    // 2026 修正：避免重複加入同一品牌
    return { type: 'ITEMNAME_VALUE', value: [obj.name, ...val.filter(v => v !== obj.name)] }
  } else {
    // 2026 修正：不直接 splice store 陣列，也不留下 undefined 項目
    return { type: 'ITEMNAME_VALUE', value: val.filter(v => v !== obj.name) }
  }
}

export const ResetListItemName = (obj, val) => {
  const newList = []
  return { type: 'ITEMNAME_RESET', value: newList }
}
//Price金錢塞選

export const ListItemPrice = (val)=>{
  if(val){
    return { type: 'ITEMPRICE_VALUE', value: val }
  }
}
export const ListItemPrice2 = (val)=>{
  if(val){
    return { type: 'ITEMPRICE_VALUETWO', value: val }
  }
}
export const ResetListItemPrice = (obj, val) => {
  const newprice = []
  return { type: 'ITEMPRICE_RESETCOM', value: newprice }
}
//-----itemscompare------------------------

export const ItemscompareNocompare = value => ({ type: 'NP_COMPARE', value: value })
export const ItemscompareNo = (val, product, data) => {
  // console.log(val, product, data)
  let pIdBox = []
  data.map((v, i) => {
    pIdBox.push(v.itemId)
  })
  let newData = [...data]
  return dispatch => {
    if (val == true) {
      // 2026 修正：比較清單只保留同分類商品；換分類時從這個商品重新開始
      if (newData.length && newData[0].itemCategoryId !== product.itemCategoryId) {
        newData = [product]
      } else if (pIdBox.indexOf(product.itemId) > -1) {
        // 2026 修正：已在清單內就不重複加入
        return false
      } else if(newData.length<4){
        newData.push(product)
      }else{
         return false
      }
    } else if (val == false) {
      let delIndex = pIdBox.findIndex(e => e == product.itemId)
      let delpId = data.filter(e => e !== data[delIndex])
      newData = [...delpId]
    } else {
      return newData
    }
    dispatch(ItemscompareNocompare(newData))
  }
}
  export const ResetListItemNameCom = (obj, val) => {
    const newdata = []
    return { type: 'ITEMNAME_RESETCOM', value: newdata }
  }
//-----------------------------usercomments--------------------------------------------
//回傳usercomments
export const showUsers = val => {
  return { type: 'SHOW_USER', value: val }
}
//跟node要usercomments資料
export const formServerUsersData = val => {
  return async dispatch => {
    const request = new Request(`http://localhost:5500/items/users/${val}`, {
      method: 'GET',
      credentials: 'include',
    })
    const res = await fetch(request)
    const data = await res.json()

    dispatch(showUsers(data))
  }
}


