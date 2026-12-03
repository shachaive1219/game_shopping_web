// db.js - Supabase 연결 설정 및 초기 연결 테스트
const SUPABASE_URL = 'https://llfjmclgmqjqmvuvlmhy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_O_ncLPwOYm0lMPKUMCq0VA_PIY2iXxA';

// 연결 변수 이름을 db 로 생성
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// 페이지 로드 시 shop_products 상품 수 조회 및 연결 검증
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const { count, error } = await db
      .from('shop_products')
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error(error.message);
      return;
    }

    console.log(`연결 성공: 상품 ${count}개`);
  } catch (err) {
    console.error(err.message || err);
  }
});
