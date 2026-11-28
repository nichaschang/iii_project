import React from 'react'
import { SPEC_FIELDS } from '../utils/chinUtils' // 2026 修正：各分類規格欄位


function DescriptionTechnique(props){
    // 2026 修正：只列出有值的規格（空字串與 "-" 不顯示）
    const item = props.data[0] || {}
    const specs = (SPEC_FIELDS[item.itemCategoryId] || [])
      .map(([label, field]) => [label, String(item[field] === undefined || item[field] === null ? '' : item[field]).trim()])
      .filter(([, value]) => value && value !== '-')
    return(<>
    <div className="chin-productdescription-technicalspecifications">
        <div className="chin-productdescription">
          <h3>商品敘述</h3>
            <p> {props.data[0] ? props.data[0].itemDescription2 : ''}</p>
              <h3>技術規格</h3>
        </div>
        {/* 2026 修正：規格改依商品分類讀取資料庫欄位（原本寫死一組手錶規格，所有商品都一樣） */}
        {specs.length ? (
        <div className="chin-technicalspecifications">
          <div className="chin-size-digital">
            <div className="chin-size">
              <ul>
                {specs.map(([label]) => <li key={label}>{label}</li>)}
              </ul>
            </div>
            <div className="chin-digital">
              <ul>
                {specs.map(([label, value]) => <li key={label}>{value}</li>)}
              </ul>
            </div>
          </div>
        </div>
        ) : <p>此商品暫無技術規格資料</p>}
      </div>
    </>)
}

export default DescriptionTechnique