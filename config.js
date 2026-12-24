/* 설정값 한 곳. 웹 설정값은 공개용이며 보안은 Firestore/Storage 규칙이 담당. */
window.APP_CONFIG = {
  appName: '블로그 사진',
  firebase: {
    apiKey: 'AIzaSyA0SBhPmEha0SV5RqR-73HoGLXJgkt-QN4', authDomain: 'my-planner-tongshin2.firebaseapp.com',
    projectId: 'my-planner-tongshin2', storageBucket: 'my-planner-tongshin2.firebasestorage.app',
    messagingSenderId: '1094106178290', appId: '1:1094106178290:web:368afab633e695dc86a66b'
  },
  sdkBase: 'https://www.gstatic.com/firebasejs/10.12.2/',
  collection: 'blog_posts',
  inbox: 'blog_inbox',          // Storage: blog_inbox/{uid}/{postId}/NN.jpg
  maxSide: 2048, jpegQuality: 0.86, maxBytes: 9.5 * 1024 * 1024, maxPhotos: 40,
  clientVer: 'blog-app-3',
  /* 글 종류별 세부 항목. 모든 칸은 선택 입력(비우면 글에서 빠짐). kind: text|area|date|choice|menu */
  types: [
    { id: 'food', name: '맛집', nearby: '정확한 주소·전화·영업시간·주변 가볼 곳을 검색해 덧붙여요', fields: [
      { k: 'name', l: '가게 이름' }, { k: 'area', l: '동네', ph: '예: 성수동' }, { k: 'visit_date', l: '방문일', kind: 'date' },
      { k: 'with', l: '누구와', kind: 'choice', opts: ['혼자', '가족', '친구', '회식'] },
      { k: 'menu', l: '먹은 메뉴와 가격', kind: 'menu' },
      { k: 'wait', l: '대기 시간', ph: '예: 20분' }, { k: 'parking', l: '주차', ph: '예: 건물 주차 2시간 무료' },
      { k: 'taste', l: '맛 한 줄' }, { k: 'good', l: '좋았던 점', kind: 'area' }, { k: 'bad', l: '아쉬운 점', kind: 'area' },
      { k: 'revisit', l: '재방문', kind: 'choice', opts: ['예', '글쎄', '아니오'] }, { k: 'recommend', l: '추천 대상' }],
      ratings: [['overall', '종합'], ['taste', '맛'], ['price', '가격'], ['amount', '양'], ['service', '서비스'], ['mood', '분위기'], ['clean', '청결']] },
    { id: 'product', name: '제품 후기', nearby: '제품 공식 정보(제조사·정식 명칭)만 확인해요', fields: [
      { k: 'name', l: '제품명' }, { k: 'brand', l: '브랜드' }, { k: 'shop', l: '산 곳' }, { k: 'price', l: '가격', ph: '예: 39,000원' },
      { k: 'period', l: '쓴 기간', ph: '예: 3주' }, { k: 'good', l: '좋은 점', kind: 'area' }, { k: 'bad', l: '아쉬운 점', kind: 'area' },
      { k: 'recommend', l: '추천 대상' }, { k: 'not_recommend', l: '비추천 대상' },
      { k: 'rebuy', l: '재구매', kind: 'choice', opts: ['예', '글쎄', '아니오'] }],
      ratings: [['overall', '종합'], ['quality', '품질'], ['value', '가성비'], ['design', '디자인'], ['ease', '사용 편의'], ['delivery', '배송']] },
    { id: 'workout', name: '운동', fields: [
      { k: 'sport', l: '종목' }, { k: 'place', l: '장소' }, { k: 'volume', l: '시간·거리·세트', ph: '예: 5km 32분' },
      { k: 'intensity', l: '강도', kind: 'choice', opts: ['가볍게', '보통', '힘들게'] }, { k: 'condition', l: '컨디션' },
      { k: 'feeling', l: '느낀 점', kind: 'area' }, { k: 'next', l: '다음 목표' }],
      ratings: [['satisfaction', '오늘 만족도']] },
    { id: 'trip', name: '여행·나들이', nearby: '정확한 주소·영업시간·주차·대중교통·주변 가볼 곳을 검색해 덧붙여요', fields: [
      { k: 'place', l: '장소' }, { k: 'date', l: '날짜', kind: 'date' },
      { k: 'with', l: '누구와', kind: 'choice', opts: ['혼자', '가족', '친구', '연인'] }, { k: 'transport', l: '이동 방법' },
      { k: 'cost', l: '입장료·비용' }, { k: 'good', l: '좋았던 것', kind: 'area' }, { k: 'bad', l: '아쉬운 것', kind: 'area' },
      { k: 'tip', l: '팁', kind: 'area' }, { k: 'kids', l: '아이와 가기', kind: 'choice', opts: ['좋음', '보통', '비추'] }],
      ratings: [['overall', '종합'], ['sights', '볼거리'], ['access', '접근성'], ['facility', '편의시설'], ['value', '가성비']] },
    { id: 'daily', name: '일상', fields: [{ k: 'title', l: '제목 한 줄' }, { k: 'memo', l: '자유 메모', kind: 'area', rows: 7 }], ratings: [] }
  ],
  status: { submitted: '처리 대기', processing: '처리 중', pick_place: '장소 고르기', drafted: '초안 도착', revise_requested: '고치는 중', approved: '올리는 중', queued: '발행 대기열', error: '오류', published: '발행됨', discarded: '버림', draft: '초안', revise: '고치는 중' }
};
