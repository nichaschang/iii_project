// 2026 商品 API 重構：商品與分類
import { apiGet } from './client'

export const fetchCategories = () => apiGet('/categories')

// params：{ category, brand: [], minPrice, maxPrice, sort, page, pageSize, exclude }
export const fetchProducts = (params, options) => apiGet('/products', params, options)
