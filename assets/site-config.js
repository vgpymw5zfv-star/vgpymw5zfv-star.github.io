/* ==========================================================================
   도토리랩 — 중앙 설정 파일
   --------------------------------------------------------------------------
   이 파일 하나만 고치면 사이트 전체에 반영됩니다. (각 페이지 수정 불필요)
   1) ADSENSE_CLIENT_ID 에 "ca-pub-..." 를 넣으면 모든 페이지 <head>에
      애드센스 스크립트가 자동 삽입되고, 광고 슬롯이 자동 생성됩니다.
   2) BLOG_BANNER 로 블로그·제휴 배너를 켜고 끌 수 있습니다.
   ========================================================================== */

window.DOTORI_CONFIG = {
  siteName: "도토리랩",
  siteTagline: "직장인 · 자취생 생활비와 세금을 30초에 계산",
  baseUrl: "https://vgpymw5zfv-star.github.io",
  author: "도토리사원",
  /* 문의는 /contact/ 무료 문의 폼으로 받습니다 (개인 이메일 노출 없음) */

  /* 계산 기준일 표기 (사이트 전 페이지 배지·푸터에 표시) */
  기준일: "2026년 12월",

  /* ----------------------------------------------------------------------
     [1] Google AdSense
     ADSENSE_CLIENT_ID: 비어 있으면 광고 코드가 전혀 삽입되지 않습니다.
       예) "ca-pub-1234567890123456"
     ADSENSE_SLOTS: 광고 단위(슬롯) ID. Auto ads만 쓸 경우 비워 두세요.
       top    → 페이지 상단(data-slot="top")
       bottom → 해설 아래(data-slot="bottom")
     ---------------------------------------------------------------------- */
  ADSENSE_CLIENT_ID: "",
  ADSENSE_SLOTS: {
    top: "",
    bottom: ""
  },

  /* ----------------------------------------------------------------------
     [1-2] Google 애널리틱스(GA4)
     GA4_ID: 비어 있으면 측정 스크립트가 전혀 삽입되지 않습니다.
       예) "G-XXXXXXXXXX" (웹 스트림 측정 ID)
     넣는 즉시 전 페이지에서 페이지뷰가 수집됩니다.
     ---------------------------------------------------------------------- */
  GA4_ID: "G-LH62DKFTZ5",

  /* ----------------------------------------------------------------------
     [2] 블로그 · 제휴 배너
     계산기 결과 아래에 노출됩니다. enabled: false 로 끌 수 있습니다.
     bySlug: 계산기 슬러그별 맞춤 배너. 매핑이 없으면 아래 기본 배너를 씁니다.
       heating  → /heating/     ai-cost → /ai-cost/      sme-tax   → /sme-tax/
       housing  → /housing/     rent-tax → /rent-tax/     unemployment → /unemployment/
       loan     → /loan/
     ---------------------------------------------------------------------- */
  BLOG_BANNER: {
    enabled: false,
    label: "도토리사원 블로그",
    title: "계산만으로는 부족할 때 — 실제 사용기와 절약 기록.",
    text: "자취·소형가전·연말정산, 숫자로 검증한 글만 모아 두었습니다.",
    href: "https://blog.naver.com/dotorisawon",
    cta: "블로그 보기",
    bySlug: {
      heating: {
        label: "도토리노트",
        title: "겨울 난방비 절약, 보일러 외출모드 대신 2도 낮추면?",
        href: "https://blog.naver.com/dotorisawon/224482027883",
        cta: "도토리노트 글 보기"
      },
      "ai-cost": {
        label: "도토리노트",
        title: "무료 AI 4대장 한도·조합, 유료 결제 전 비교 정리",
        href: "https://blog.naver.com/dotorisawon/224480453599",
        cta: "도토리노트 글 보기"
      },
      "sme-tax": {
        label: "도토리사원 티스토리",
        title: "중소기업 취업자 소득세 90% 감면, 5년 경정청구 가이드",
        href: "https://news67.tistory.com/19",
        cta: "티스토리 글 보기"
      },
      housing: {
        label: "도토리사원 티스토리",
        title: "전세 vs 월세 손익분기점, 전월세전환율 5% 실전 비교",
        href: "https://news67.tistory.com/20",
        cta: "티스토리 글 보기"
      },
      "rent-tax": {
        label: "도토리사원 티스토리",
        title: "집주인 동의 없이 월세 세액공제·5년 경정청구 받는 법",
        href: "https://news67.tistory.com/18",
        cta: "티스토리 글 보기"
      },
      unemployment: {
        label: "도토리사원 티스토리",
        title: "2026 실업급여 조건·지급액·자진퇴사 예외 총정리",
        href: "https://news67.tistory.com/16",
        cta: "티스토리 글 보기"
      },
      loan: {
        label: "도토리사원 티스토리",
        title: "2026년 11월 보금자리론·주담대 조건 한눈에 보기",
        href: "https://news67.tistory.com/13",
        cta: "티스토리 글 보기"
      },
      "prepayment-fee": {
        label: "도토리사원 티스토리",
        title: "2026년 11월 보금자리론·주담대 조건 — 갈아타기 전에 볼 것",
        href: "https://news67.tistory.com/13",
        cta: "티스토리 글 보기"
      },
      "subscription-audit": {
        label: "도토리노트",
        title: "유튜브 프리미엄 라이트 가격 vs 프리미엄, 구독료 정리 기준",
        href: "https://blog.naver.com/dotorisawon/224484731723",
        cta: "도토리노트 글 보기"
      },
      cheongyak: {
        label: "도토리사원 티스토리",
        title: "청약 가점 84점, 혼자 사는 무주택자는 54점이 한계입니다",
        href: "https://news67.tistory.com/44",
        cta: "티스토리 글 보기"
      },
      "health-insurance": {
        label: "도토리사원 티스토리",
        title: "금융소득 2,000만원 넘으면 건보료 연 163만원부터 나옵니다",
        href: "https://news67.tistory.com/48",
        cta: "티스토리 글 보기"
      },
      "deposit-interest": {
        label: "도토리사원 티스토리",
        title: "정기예금 금리 4%대, 1억 세후 351만원은 우대조건에서 갈립니다",
        href: "https://news67.tistory.com/45",
        cta: "티스토리 글 보기"
      },
      "freelance-tax": {
        label: "도토리사원 티스토리",
        title: "3.3% 원천징수 내년 2.2%, 환급 40만원이 14만원 됩니다",
        href: "https://news67.tistory.com/46",
        cta: "티스토리 글 보기"
      },
      electricity: {
        label: "도토리노트",
        title: "가열식 가습기 전기세, 초음파보다 한 달 1만 3,600원 더 냅니다",
        href: "https://blog.naver.com/dotorisawon/224510718965",
        cta: "도토리노트 글 보기"
      },
      salary: {
        label: "도토리사원 티스토리",
        title: "연말정산·세금·청약 글 모아보기",
        href: "https://news67.tistory.com",
        cta: "티스토리 글 보기"
      },
      "year-end-check": {
        label: "도토리사원 티스토리",
        title: "연말정산·세금·청약 글 모아보기",
        href: "https://news67.tistory.com",
        cta: "티스토리 글 보기"
      },
      "overseas-stock-tax": {
        label: "도토리사원 티스토리",
        title: "해외주식 세금, 양도세 250만원 공제는 12월 31일에 사라집니다",
        href: "https://news67.tistory.com/49",
        cta: "티스토리 글 보기"
      },
      "year-end-refund": {
        label: "도토리사원 티스토리",
        title: "연말정산·세금·청약 글 모아보기",
        href: "https://news67.tistory.com",
        cta: "티스토리 글 보기"
      },
      isa: {
        label: "도토리사원 티스토리",
        title: "2026 ISA 계좌 비과세 한도와 만기 연금 전환 세액공제 정리",
        href: "https://news67.tistory.com/6",
        cta: "티스토리 글 보기"
      },
      "car-tax": {
        label: "도토리노트",
        title: "스마트 자취·소형가전·전기세 절약 글 모아보기",
        href: "https://blog.naver.com/dotorisawon",
        cta: "도토리노트 글 보기"
      },
      "parental-leave": {
        label: "도토리사원 티스토리",
        title: "연말정산·세금·청약 글 모아보기",
        href: "https://news67.tistory.com",
        cta: "티스토리 글 보기"
      }
    }
  },

  /* ----------------------------------------------------------------------
     [3] 임베드(iframe) 모드
     티스토리 본문에 넣을 때 ?embed=1 로 접속하면 자동 적용됩니다.
     ---------------------------------------------------------------------- */
  EMBED: {
    queryKey: "embed",
    sourceLabel: "도토리랩 전체 보기 ↗",
    minHeight: 420
  }
};
