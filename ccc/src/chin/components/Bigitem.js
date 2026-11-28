import React, { useState, useEffect, useRef } from 'react'
import Slider from 'react-slick'

// 2026 修正：原本用兩個 react-slick 互相同步（asNavFor），左右鍵與點縮圖時常失效，
// 點縮圖後整排縮圖也會跟著捲走。改成由一個「目前第幾張」狀態控制主圖與縮圖。
const VISIBLE_THUMBS = 4

function Bigitem(props) {
  const images = props.data.multiple || []
  const count = images.length
  const itemId = props.data.data[0] ? props.data.data[0].itemId : null
  const [current, setCurrent] = useState(0)
  const mainSlider = useRef(null)

  // 換商品時回到第一張
  useEffect(() => {
    setCurrent(0)
    if (mainSlider.current) mainSlider.current.slickGoTo(0, true)
  }, [itemId])

  const goTo = index => {
    if (!count) return
    const next = (index + count) % count
    setCurrent(next)
    if (mainSlider.current) mainSlider.current.slickGoTo(next)
  }

  // 縮圖一次顯示 4 張，目前這張保持在可見範圍內
  const start = Math.min(Math.max(current - 1, 0), Math.max(count - VISIBLE_THUMBS, 0))
  const thumbs = images.slice(start, start + VISIBLE_THUMBS)
  const src = val => `/chin-img/images/${val.itemName}/${val.multipleImageImg}`

  const settingsRWD = {
    dots:true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows:false,
  };
  return (
    <>
      <div>
        <div className="chin-sliderRWD">
        <Slider {...settingsRWD}>
          {images.map((val, ind) => {
                return (
                  <div key={ind}>
                    <img
                      src={src(val)}
                      className="chin-sm-RWD"
                      alt=""
                    />
                  </div>
                )
              })}
        </Slider>
        </div>
        <div className='bk-bigitem-wrapper'>
          <div className="chin-bigitem">
            <Slider
              ref={mainSlider}
              arrows={false}
              infinite={count > 1}
              slidesToShow={1}
              beforeChange={(oldIndex, newIndex) => setCurrent(newIndex)}
            >
              {images.map((val, ind) => {
                return (
                  <div key={ind}>
                    <img
                      src={src(val)}
                      className="chin-smallitem-img"
                      alt={`商品圖 ${ind + 1}`}
                    />
                  </div>
                )
              })}
            </Slider>
          </div>
        </div>
        {count > 1 ? (
        <div className="chin-smallitem">
          <button type="button" className="chin-arr" aria-label="上一張" onClick={() => goTo(current - 1)}>
            <img src="/chin-img/chevron-left.svg" alt="" />
          </button>
          <div className="chin-thumb-row">
            {thumbs.map((val, i) => {
              const index = start + i
              return (
                <button
                  type="button"
                  key={index}
                  className={`chin-thumb${index === current ? ' active' : ''}`}
                  aria-label={`第 ${index + 1} 張`}
                  onClick={() => goTo(index)}
                >
                  <img src={src(val)} className="chin-smallitem-img" alt="" />
                </button>
              )
            })}
          </div>
          <button type="button" className="chin-arr2" aria-label="下一張" onClick={() => goTo(current + 1)}>
            <img src="/chin-img/chevron-right.svg" alt="" />
          </button>
          <span className="chin-thumb-count">{current + 1} / {count}</span>
        </div>
        ) : ''}
      </div>
    </>
  )
}

export default Bigitem
