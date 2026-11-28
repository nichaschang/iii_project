import React from 'react'
  
const GetDayRange = ()=>{
//月
function getMonth() {
    let MonthBox = []
    for (let i = 1; i <= 12; i++) {
      MonthBox.push(<option value={i}>{i}</option>)
    }
    return MonthBox
  }
  //年
  function getYear() {
    let yearBox = []
    let MinDate = new Date()
    let year = MinDate.getFullYear()
    // 2026 修正：信用卡有效期限從今年開始（原本從三年前開始，預設選到已過期的年份）
    for (let i = year; i <= year + 10; i++) {
      yearBox.push(<option value={i}>{i}</option>)
    }
    return yearBox
  }



  
  return (
      {getMonth,getYear}
  )
}

export default GetDayRange